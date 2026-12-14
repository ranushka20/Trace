from __future__ import annotations

import math
from typing import Literal, Optional

import numpy as np
from pydantic import BaseModel, Field, field_validator
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

MIN_TRAINING_SAMPLES = 8


class LatencyObservation(BaseModel):
    id: Optional[str] = None
    duration_ms: float = Field(..., ge=0, le=600_000)
    ttfb_ms: Optional[float] = Field(default=None, ge=0, le=600_000)
    size_bytes: int = Field(default=0, ge=0)
    status_code: Optional[int] = Field(default=None, ge=100, le=599)

    @field_validator("duration_ms", "ttfb_ms")
    @classmethod
    def check_finite(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and not math.isfinite(v):
            raise ValueError("Latency value must be finite")
        return v


class DetectRequest(BaseModel):
    observations: list[LatencyObservation] = Field(default_factory=list)
    target: LatencyObservation
    contamination: float = Field(default=0.05, ge=0.01, le=0.25)


class DetectResponse(BaseModel):
    status: Literal["ok", "insufficient_data"]
    prediction: Literal["normal", "anomalous", "insufficient_data"]
    is_anomaly: bool
    anomaly_score: Optional[float] = None
    decision_function: Optional[float] = None
    sample_count: int
    min_samples_required: int = MIN_TRAINING_SAMPLES
    baseline_median_ms: Optional[float] = None
    baseline_p95_ms: Optional[float] = None
    reason: str


class AnalyzeSeriesRequest(BaseModel):
    observations: list[LatencyObservation] = Field(default_factory=list)
    contamination: float = Field(default=0.05, ge=0.01, le=0.25)


class AnalyzedPoint(BaseModel):
    id: Optional[str] = None
    duration_ms: float
    prediction: Literal["normal", "anomalous", "insufficient_data"]
    is_anomaly: bool
    anomaly_score: Optional[float] = None
    decision_function: Optional[float] = None


class AnalyzeSeriesResponse(BaseModel):
    status: Literal["ok", "insufficient_data"]
    sample_count: int
    min_samples_required: int = MIN_TRAINING_SAMPLES
    anomaly_count: int = 0
    baseline_median_ms: Optional[float] = None
    baseline_p95_ms: Optional[float] = None
    results: list[AnalyzedPoint]
    reason: str


def _extract_features(obs: LatencyObservation) -> list[float]:
    ttfb = obs.ttfb_ms if obs.ttfb_ms is not None else obs.duration_ms
    status_class = float(obs.status_code // 100) if obs.status_code is not None else 0.0
    return [
        float(obs.duration_ms),
        float(ttfb),
        math.log1p(float(obs.size_bytes)),
        status_class,
    ]


def _normalize_anomaly_score(decision_value: float) -> float:
    """
    Scikit-learn IsolationForest.decision_function returns positive values for inliers
    and negative values for outliers (roughly [-0.5, 0.5]).
    Convert to a 0..1 severity score where higher means more anomalous (>0.5 => outlier).
    """
    clamped = max(-0.5, min(0.5, decision_value))
    return round(0.5 - clamped, 4)


def _fit_model(observations: list[LatencyObservation], contamination: float):
    matrix = np.array([_extract_features(o) for o in observations], dtype=np.float64)
    scaler = StandardScaler()
    scaled = scaler.fit_transform(matrix)

    model = IsolationForest(
        n_estimators=100,
        contamination=contamination,
        random_state=42,
    )
    model.fit(scaled)
    return scaler, model, scaled


def detect_latency_anomaly(payload: DetectRequest) -> DetectResponse:
    n = len(payload.observations)
    if n < MIN_TRAINING_SAMPLES:
        return DetectResponse(
            status="insufficient_data",
            prediction="insufficient_data",
            is_anomaly=False,
            anomaly_score=None,
            decision_function=None,
            sample_count=n,
            baseline_median_ms=None,
            baseline_p95_ms=None,
            reason=(
                f"At least {MIN_TRAINING_SAMPLES} historical executions are required "
                f"to train Isolation Forest (currently {n})."
            ),
        )

    durations = np.array([o.duration_ms for o in payload.observations], dtype=np.float64)
    median_ms = round(float(np.median(durations)), 2)
    p95_ms = round(float(np.percentile(durations, 95)), 2)

    obs_matrix = np.array([_extract_features(o) for o in payload.observations], dtype=np.float64)
    target_matrix = np.array([_extract_features(payload.target)], dtype=np.float64)

    # Fit scaler strictly on historical baseline observations so outliers don't skew scale,
    # then fit IsolationForest over the combined baseline + target window so split boundaries
    # span out-of-range spikes accurately.
    scaler = StandardScaler()
    scaled_obs = scaler.fit_transform(obs_matrix)
    scaled_target = scaler.transform(target_matrix)
    combined = np.vstack([scaled_obs, scaled_target])

    model = IsolationForest(
        n_estimators=150,
        contamination=payload.contamination,
        random_state=42,
    )
    preds = model.fit_predict(combined)
    decisions = model.decision_function(combined)

    raw_pred = int(preds[-1])
    decision_val = float(decisions[-1])
    is_anomaly = raw_pred == -1
    score = _normalize_anomaly_score(decision_val)

    return DetectResponse(
        status="ok",
        prediction="anomalous" if is_anomaly else "normal",
        is_anomaly=is_anomaly,
        anomaly_score=score,
        decision_function=round(decision_val, 4),
        sample_count=n,
        baseline_median_ms=median_ms,
        baseline_p95_ms=p95_ms,
        reason=(
            f"Observed {payload.target.duration_ms:.0f} ms against historical "
            f"median {median_ms:.0f} ms / p95 {p95_ms:.0f} ms."
        ),
    )


def analyze_latency_series(payload: AnalyzeSeriesRequest) -> AnalyzeSeriesResponse:
    n = len(payload.observations)
    if n < MIN_TRAINING_SAMPLES:
        return AnalyzeSeriesResponse(
            status="insufficient_data",
            sample_count=n,
            anomaly_count=0,
            results=[
                AnalyzedPoint(
                    id=o.id,
                    duration_ms=o.duration_ms,
                    prediction="insufficient_data",
                    is_anomaly=False,
                    anomaly_score=None,
                    decision_function=None,
                )
                for o in payload.observations
            ],
            reason=(
                f"At least {MIN_TRAINING_SAMPLES} historical executions are required "
                f"to fit Isolation Forest (currently {n})."
            ),
        )

    durations = np.array([o.duration_ms for o in payload.observations], dtype=np.float64)
    median_ms = round(float(np.median(durations)), 2)
    p95_ms = round(float(np.percentile(durations, 95)), 2)

    _, model, scaled = _fit_model(payload.observations, payload.contamination)
    preds = model.predict(scaled)
    decisions = model.decision_function(scaled)

    points: list[AnalyzedPoint] = []
    anomaly_count = 0
    for obs, pred, dec in zip(payload.observations, preds, decisions):
        is_anom = int(pred) == -1
        if is_anom:
            anomaly_count += 1
        points.append(
            AnalyzedPoint(
                id=obs.id,
                duration_ms=obs.duration_ms,
                prediction="anomalous" if is_anom else "normal",
                is_anomaly=is_anom,
                anomaly_score=_normalize_anomaly_score(float(dec)),
                decision_function=round(float(dec), 4),
            )
        )

    return AnalyzeSeriesResponse(
        status="ok",
        sample_count=n,
        anomaly_count=anomaly_count,
        baseline_median_ms=median_ms,
        baseline_p95_ms=p95_ms,
        results=points,
        reason=f"Evaluated {n} historical observations; detected {anomaly_count} anomalous run(s).",
    )

