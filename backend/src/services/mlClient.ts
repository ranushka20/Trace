import { env } from '../config/env.js';

export interface MlObservationInput {
  id?: string;
  duration_ms: number;
  ttfb_ms?: number | null;
  size_bytes: number;
  status_code?: number | null;
}

export interface MlDetectResult {
  status: 'ok' | 'insufficient_data' | 'ml_unavailable';
  prediction: 'normal' | 'anomalous' | 'insufficient_data' | 'ml_unavailable';
  is_anomaly: boolean;
  anomaly_score: number | null;
  decision_function: number | null;
  sample_count: number;
  min_samples_required: number;
  baseline_median_ms: number | null;
  baseline_p95_ms: number | null;
  reason: string;
}

export interface MlSeriesAnalysisResult {
  status: 'ok' | 'insufficient_data' | 'ml_unavailable';
  sample_count: number;
  min_samples_required: number;
  anomaly_count: number;
  baseline_median_ms: number | null;
  baseline_p95_ms: number | null;
  results: Array<{
    id?: string;
    duration_ms: number;
    prediction: 'normal' | 'anomalous' | 'insufficient_data';
    is_anomaly: boolean;
    anomaly_score: number | null;
    decision_function: number | null;
  }>;
  reason: string;
}

export async function checkMlHealth(): Promise<{ online: boolean; model?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(`${env.mlServiceUrl}/health`, { signal: controller.signal });
    if (!res.ok) return { online: false };
    const data = (await res.json()) as { status?: string; model?: string };
    return { online: data.status === 'ok', model: data.model };
  } catch {
    return { online: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function detectLatencyAnomaly(
  observations: MlObservationInput[],
  target: MlObservationInput,
  contamination = 0.05
): Promise<MlDetectResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${env.mlServiceUrl}/anomaly/detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ observations, target, contamination }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        status: 'ml_unavailable',
        prediction: 'ml_unavailable',
        is_anomaly: false,
        anomaly_score: null,
        decision_function: null,
        sample_count: observations.length,
        min_samples_required: 8,
        baseline_median_ms: null,
        baseline_p95_ms: null,
        reason: `ML service returned status ${res.status}`,
      };
    }

    return (await res.json()) as MlDetectResult;
  } catch {
    return {
      status: 'ml_unavailable',
      prediction: 'ml_unavailable',
      is_anomaly: false,
      anomaly_score: null,
      decision_function: null,
      sample_count: observations.length,
      min_samples_required: 8,
      baseline_median_ms: null,
      baseline_p95_ms: null,
      reason: 'FastAPI ML service is unreachable.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function analyzeLatencySeries(
  observations: MlObservationInput[],
  contamination = 0.05
): Promise<MlSeriesAnalysisResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${env.mlServiceUrl}/anomaly/analyze-series`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ observations, contamination }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`ML status ${res.status}`);
    }
    return (await res.json()) as MlSeriesAnalysisResult;
  } catch {
    return {
      status: 'ml_unavailable',
      sample_count: observations.length,
      min_samples_required: 8,
      anomaly_count: 0,
      baseline_median_ms: null,
      baseline_p95_ms: null,
      results: [],
      reason: 'FastAPI ML service is unreachable.',
    };
  } finally {
    clearTimeout(timer);
  }
}

