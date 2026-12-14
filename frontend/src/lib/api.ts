import type {
  AnomalyAnalysisData,
  ApiRequest,
  Collection,
  DashboardData,
  ExecuteApiResponse,
  ExecutionRecord,
  PerformanceData,
  SchemaIntelligenceData,
  ServiceHealth,
} from '../types/trace';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }

  return data as T;
}

export const traceApi = {
  getHealth: () => requestJson<ServiceHealth>('/api/health'),

  getCollections: () =>
    requestJson<{ collections: Collection[] }>('/api/collections').then(
      (d) => d.collections
    ),
  createCollection: (payload: { name: string; baseUrl: string; description: string }) =>
    requestJson<{ collection: Collection }>('/api/collections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }).then((d) => d.collection),
  deleteCollection: (id: string) =>
    requestJson<void>(`/api/collections/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getRequests: () =>
    requestJson<{ requests: ApiRequest[] }>('/api/requests').then((d) => d.requests),
  createRequest: (payload: Partial<ApiRequest>) =>
    requestJson<{ request: ApiRequest }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }).then((d) => d.request),
  updateRequest: (id: string, patch: Partial<ApiRequest>) =>
    requestJson<{ request: ApiRequest }>(`/api/requests/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }).then((d) => d.request),
  deleteRequest: (id: string) =>
    requestJson<void>(`/api/requests/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  executeRequest: (payload: {
    requestId: string | null;
    name: string;
    method: ApiRequest['method'];
    url: string;
    params: ApiRequest['params'];
    headers: ApiRequest['headers'];
    bodyMode: ApiRequest['bodyMode'];
    bodyText: string;
    auth: ApiRequest['auth'];
    timeoutMs: number;
    followRedirects: boolean;
    trackSchemaBaseline: boolean;
    contamination?: number;
  }) =>
    requestJson<ExecuteApiResponse>('/api/execute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getHistory: (params?: { method?: string; q?: string; requestId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.method && params.method !== 'ALL') qs.set('method', params.method);
    if (params?.q) qs.set('q', params.q);
    if (params?.requestId) qs.set('requestId', params.requestId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{ history: ExecutionRecord[] }>(`/api/history${suffix}`).then(
      (d) => d.history
    );
  },
  getHistoryDetail: (id: string) =>
    requestJson<{ record: ExecutionRecord }>(`/api/history/${encodeURIComponent(id)}`).then(
      (d) => d.record
    ),
  deleteHistoryRecord: (id: string) =>
    requestJson<void>(`/api/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  clearHistory: () =>
    requestJson<void>('/api/history', {
      method: 'DELETE',
    }),

  getDashboard: () => requestJson<DashboardData>('/api/intelligence/dashboard'),
  getPerformance: (requestId = 'ALL') =>
    requestJson<PerformanceData>(
      `/api/intelligence/performance?requestId=${encodeURIComponent(requestId)}`
    ),
  getAnomalies: (requestId = 'ALL', contamination = 0.05) =>
    requestJson<AnomalyAnalysisData>(
      `/api/intelligence/anomalies?requestId=${encodeURIComponent(
        requestId
      )}&contamination=${contamination}`
    ),
  getSchemas: (requestId: string) =>
    requestJson<SchemaIntelligenceData>(
      `/api/intelligence/schemas?requestId=${encodeURIComponent(requestId)}`
    ),
  setSchemaBaseline: (snapshotId: string) =>
    requestJson<{ ok: boolean; baselineId: string }>(
      `/api/intelligence/schemas/${encodeURIComponent(snapshotId)}/baseline`,
      { method: 'POST' }
    ),
};

