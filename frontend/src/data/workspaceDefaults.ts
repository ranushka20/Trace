import type {
  ApiRequest,
  AuthConfig,
  Collection,
  HttpMethod,
  KeyValueRow,
  RequestTemplate,
} from '../types/trace';

export const HTTP_METHODS: HttpMethod[] = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
];

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultAuth(): AuthConfig {
  return {
    type: 'none',
    token: '',
    keyName: 'X-API-Key',
    keyValue: '',
    keyIn: 'header',
    username: '',
    password: '',
  };
}

export function createKeyValueRow(
  key = '',
  value = '',
  enabled = true,
  description = ''
): KeyValueRow {
  return {
    id: createId('kv'),
    key,
    value,
    enabled,
    description,
  };
}

export const REQUEST_TEMPLATES: RequestTemplate[] = [
  {
    id: 'tpl_blank',
    label: 'Blank HTTP Request',
    summary: 'Empty GET request with clean headers and query table.',
    method: 'GET',
    defaultName: 'Untitled request',
    defaultUrl: '',
    headers: [{ key: 'Accept', value: 'application/json', enabled: true }],
    bodyMode: 'none',
    bodyText: '',
    authType: 'none',
  },
  {
    id: 'tpl_json_post',
    label: 'JSON Payload Mutation',
    summary: 'POST request preconfigured with Content-Type and JSON body.',
    method: 'POST',
    defaultName: 'Create resource',
    defaultUrl: '',
    headers: [
      { key: 'Content-Type', value: 'application/json', enabled: true },
      { key: 'Accept', value: 'application/json', enabled: true },
    ],
    bodyMode: 'json',
    bodyText: '{\n  "event": "trace.ping",\n  "source": "workspace"\n}',
    authType: 'none',
  },
  {
    id: 'tpl_bearer',
    label: 'Authenticated Endpoint',
    summary: 'Bearer token auth scaffold for protected REST routes.',
    method: 'GET',
    defaultName: 'Authenticated check',
    defaultUrl: '',
    headers: [{ key: 'Accept', value: 'application/json', enabled: true }],
    bodyMode: 'none',
    bodyText: '',
    authType: 'bearer',
  },
  {
    id: 'tpl_health',
    label: 'Service Health Probe',
    summary: 'HEAD/GET probe intended for latency baseline tracking.',
    method: 'GET',
    defaultName: 'Health check',
    defaultUrl: 'http://localhost:4000/health',
    headers: [{ key: 'Accept', value: 'application/json', enabled: true }],
    bodyMode: 'none',
    bodyText: '',
    authType: 'none',
  },
];

export function createRequestFromTemplate(
  template: RequestTemplate,
  overrides?: Partial<Pick<ApiRequest, 'name' | 'url' | 'method' | 'collectionId'>>
): ApiRequest {
  const auth = createDefaultAuth();
  auth.type = template.authType;

  return {
    id: createId('req'),
    name: overrides?.name?.trim() || template.defaultName,
    method: overrides?.method ?? template.method,
    url: overrides?.url !== undefined ? overrides.url : template.defaultUrl,
    collectionId: overrides?.collectionId ?? null,
    params: [createKeyValueRow('', '', true)],
    headers: [
      ...template.headers.map((h) => createKeyValueRow(h.key, h.value, h.enabled)),
      createKeyValueRow('', '', true),
    ],
    bodyMode: template.bodyMode,
    bodyText: template.bodyText,
    auth,
    timeoutMs: 15000,
    followRedirects: true,
    trackSchemaBaseline: true,
    updatedAt: new Date().toISOString(),
  };
}

export const INITIAL_COLLECTIONS: Collection[] = [
  {
    id: 'col_core',
    name: 'Local Services',
    description: 'Editable request definitions for local development endpoints.',
    baseUrl: 'http://localhost:4000',
    createdAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'col_public',
    name: 'Public Probes',
    description: 'Reference endpoints ready for proxy execution once connected.',
    baseUrl: 'https://httpbin.org',
    createdAt: '2026-12-06T00:00:00.000Z',
  },
];

export const INITIAL_REQUESTS: ApiRequest[] = [
  {
    id: 'req_health',
    name: 'Trace API Health',
    method: 'GET',
    url: 'http://localhost:4000/health',
    collectionId: 'col_core',
    params: [createKeyValueRow('', '', true)],
    headers: [
      createKeyValueRow('Accept', 'application/json', true),
      createKeyValueRow('', '', true),
    ],
    bodyMode: 'none',
    bodyText: '',
    auth: createDefaultAuth(),
    timeoutMs: 10000,
    followRedirects: true,
    trackSchemaBaseline: true,
    updatedAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'req_users_list',
    name: 'List Workspace Users',
    method: 'GET',
    url: 'https://jsonplaceholder.typicode.com/users',
    collectionId: 'col_public',
    params: [
      createKeyValueRow('_limit', '10', true, 'Page size'),
      createKeyValueRow('', '', true),
    ],
    headers: [
      createKeyValueRow('Accept', 'application/json', true),
      createKeyValueRow('', '', true),
    ],
    bodyMode: 'none',
    bodyText: '',
    auth: createDefaultAuth(),
    timeoutMs: 15000,
    followRedirects: true,
    trackSchemaBaseline: true,
    updatedAt: '2026-12-06T00:00:00.000Z',
  },
  {
    id: 'req_post_echo',
    name: 'Inspect JSON Payload',
    method: 'POST',
    url: 'https://httpbin.org/post',
    collectionId: 'col_public',
    params: [createKeyValueRow('', '', true)],
    headers: [
      createKeyValueRow('Content-Type', 'application/json', true),
      createKeyValueRow('Accept', 'application/json', true),
      createKeyValueRow('', '', true),
    ],
    bodyMode: 'json',
    bodyText: '{\n  "service": "trace",\n  "check": "schema-drift",\n  "version": 1\n}',
    auth: createDefaultAuth(),
    timeoutMs: 15000,
    followRedirects: true,
    trackSchemaBaseline: true,
    updatedAt: '2026-12-06T00:00:00.000Z',
  },
];

