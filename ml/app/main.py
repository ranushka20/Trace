from fastapi import FastAPI

from .detector import (
    MIN_TRAINING_SAMPLES,
    AnalyzeSeriesRequest,
    AnalyzeSeriesResponse,
    DetectRequest,
    DetectResponse,
    analyze_latency_series,
    detect_latency_anomaly,
)

app = FastAPI(
    title="Trace ML Service",
    description="Isolation Forest API latency anomaly detection for Trace",
    version="1.0.0",
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": "IsolationForest",
        "min_samples": MIN_TRAINING_SAMPLES,
    }


@app.post("/anomaly/detect", response_model=DetectResponse)
def detect(payload: DetectRequest) -> DetectResponse:
    return detect_latency_anomaly(payload)


@app.post("/anomaly/analyze-series", response_model=AnalyzeSeriesResponse)
def analyze_series(payload: AnalyzeSeriesRequest) -> AnalyzeSeriesResponse:
    return analyze_latency_series(payload)

