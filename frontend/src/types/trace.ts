export type HttpMethod =
  | 'GET'
  | 'POST'
  | 'PUT'
  | 'PATCH'
  | 'DELETE'
  | 'HEAD'
  | 'OPTIONS';

export type NavSection =
  | 'home'
  | 'request'
  | 'intelligence'
  | 'history'
  | 'collections';

export type RequestEditorTab = 'params' | 'headers' | 'body' | 'auth' | 'settings';
export type ResponseInspectorTab = 'body' | 'headers' | 'timeline' | 'schema';
export type IntelligenceTab = 'performance' | 'anomaly' | 'schema';
export type BodyMode = 'none' | 'json' | 'raw' | 'form';
export type AuthType = 'none' | 'bearer' | 'apikey' | 'basic';

export interface KeyValueRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  description?: string;
}

export interface AuthConfig {
  type: AuthType;
  token: string;
  keyName: string;
  keyValue: string;
  keyIn: 'header' | 'query';
  username: string;
  password: string;
}

export interface ApiRequest {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  collectionId: string | null;
  params: KeyValueRow[];
  headers: KeyValueRow[];
  bodyMode: BodyMode;
  bodyText: string;
  auth: AuthConfig;
  timeoutMs: number;
  followRedirects: boolean;
  trackSchemaBaseline: boolean;
  updatedAt: string;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  baseUrl: string;
  createdAt: string;
}

export type ExecutionStatus = 'idle' | 'executing' | 'completed' | 'error';

export interface ExecutionRecord {
  id: string;
  requestId: string | null;
  requestName: string;
  method: HttpMethod;
  url: string;
  statusCode: number | null;
  statusText: string | null;
  success: boolean;
  errorMessage: string | null;
  durationMs: number;
  ttfbMs: number | null;
  sizeBytes: number;
  responseHeaders?: Record<string, string>;
  responseBody?: string | null;
  responseContentType: string | null;
  anomalyLabel: 'normal' | 'anomalous' | 'insufficient_data' | 'ml_unavailable';
  anomalyScore: number | null;
  executedAt: string;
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

export interface SchemaChangeItem {
  path: string;
  changeType: 'added' | 'removed' | 'changed';
  previousType: string | null;
  currentType: string | null;
  breaking: boolean;
  reason: string;
}

export interface SchemaDiffSummary {
  id?: string;
  baselineSnapshotId?: string;
  candidateSnapshotId?: string;
  addedCount: number;
  removedCount: number;
  changedCount: number;
  breakingCount: number;
  changes: SchemaChangeItem[];
  detectedAt?: string;
}

export interface SchemaSnapshotRecord {
  id: string;
  requestId: string;
  executionId: string | null;
  isBaseline: boolean;
  schemaTree: unknown;
  fieldCount: number;
  capturedAt: string;
}

export interface ExecuteApiResponse {
  execution: ExecutionRecord;
  ml: MlDetectResult;
  schemaSnapshot: SchemaSnapshotRecord | null;
  schemaDiff: SchemaDiffSummary | null;
}

export interface ServiceHealth {
  status: string;
  services: {
    backend: 'online' | 'offline';
    database: 'online' | 'offline';
    ml: 'online' | 'offline';
  };
  mlModel: string | null;
}

export interface DashboardData {
  summary: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    avgLatencyMs: number | null;
    minLatencyMs: number | null;
    maxLatencyMs: number | null;
    anomalyCount: number;
    schemaChangeCount: number;
  };
  recentActivity: ExecutionRecord[];
  latencyTrend: Array<{
    id: string;
    requestName: string;
    method: HttpMethod;
    durationMs: number;
    success: boolean;
    anomalyLabel: string;
    executedAt: string;
  }>;
  recentAnomalies: ExecutionRecord[];
  recentSchemaDiffs: Array<
    SchemaDiffSummary & {
      id: string;
      requestId: string;
      detectedAt: string;
      request?: { name: string; method: HttpMethod; url: string };
    }
  >;
}

export interface PerformanceData {
  metrics: {
    totalRuns: number;
    successCount: number;
    failureCount: number;
    successRate: number | null;
    avgMs: number | null;
    minMs: number | null;
    maxMs: number | null;
    p95Ms: number | null;
  };
  series: ExecutionRecord[];
}

export interface AnomalyAnalysisData {
  mlStatus: 'ok' | 'insufficient_data' | 'ml_unavailable';
  sampleCount: number;
  minSamplesRequired: number;
  anomalyCount: number;
  baselineMedianMs: number | null;
  baselineP95Ms: number | null;
  reason: string;
  rows: Array<{
    id: string;
    requestId: string | null;
    requestName: string;
    method: HttpMethod;
    url: string;
    durationMs: number;
    ttfbMs: number | null;
    sizeBytes: number;
    statusCode: number | null;
    executedAt: string;
    prediction: 'normal' | 'anomalous' | 'insufficient_data' | 'ml_unavailable';
    isAnomaly: boolean;
    anomalyScore: number | null;
    decisionFunction: number | null;
  }>;
}

export interface SchemaIntelligenceData {
  baseline: SchemaSnapshotRecord | null;
  latest: SchemaSnapshotRecord | null;
  liveDiff: SchemaDiffSummary | null;
  snapshots: SchemaSnapshotRecord[];
  diffs: Array<SchemaDiffSummary & { id: string; detectedAt: string }>;
}

export interface RequestTemplate {
  id: string;
  label: string;
  summary: string;
  method: HttpMethod;
  defaultName: string;
  defaultUrl: string;
  headers: Omit<KeyValueRow, 'id'>[];
  bodyMode: BodyMode;
  bodyText: string;
  authType: AuthType;
}
