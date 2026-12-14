import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Columns2,
  Copy,
  Play,
  Plus,
  Rows2,
  Terminal,
  Trash2,
} from 'lucide-react';
import type {
  ApiRequest,
  AuthType,
  BodyMode,
  Collection,
  ExecuteApiResponse,
  ExecutionStatus,
  HttpMethod,
  NavSection,
  RequestEditorTab,
  ResponseInspectorTab,
} from '../types/trace';
import { HTTP_METHODS } from '../data/workspaceDefaults';
import { CodeEditor } from '../components/ui/CodeEditor';
import { EmptyState } from '../components/ui/EmptyState';
import { JsonInspector } from '../components/ui/JsonInspector';
import { KeyValueTable } from '../components/ui/KeyValueTable';

interface RequestWorkbenchViewProps {
  request: ApiRequest | null;
  collections: Collection[];
  executionStatus: ExecutionStatus;
  executionError: string | null;
  executionResult: ExecuteApiResponse | null;
  onUpdateRequest: (requestId: string, patch: Partial<ApiRequest>) => void;
  onExecute: () => void;
  onDuplicate: (requestId: string) => void;
  onDelete: (requestId: string) => void;
  onNewRequest: () => void;
  onNavigate: (section: NavSection) => void;
}

function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return '— B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function RequestWorkbenchView({
  request,
  collections,
  executionStatus,
  executionError,
  executionResult,
  onUpdateRequest,
  onExecute,
  onDuplicate,
  onDelete,
  onNewRequest,
  onNavigate,
}: RequestWorkbenchViewProps) {
  const [reqTab, setReqTab] = useState<RequestEditorTab>('params');
  const [resTab, setResTab] = useState<ResponseInspectorTab>('body');
  const [sideBySide, setSideBySide] = useState(false);

  if (!request) {
    return (
      <div className="home-view" style={{ alignItems: 'center' }}>
        <div style={{ width: '100%', maxWidth: 460 }}>
          <EmptyState
            icon={<Terminal size={16} strokeWidth={1.6} />}
            title="No request open"
            description="Create a new HTTP request or pick a saved endpoint from the explorer drawer."
            action={
              <button type="button" className="btn btn-primary" onClick={onNewRequest}>
                <Plus size={14} strokeWidth={1.7} />
                New API request
              </button>
            }
          />
        </div>
      </div>
    );
  }

  const activeParamsCount = request.params.filter((r) => r.enabled && r.key.trim()).length;
  const activeHeadersCount = request.headers.filter((r) => r.enabled && r.key.trim()).length;

  const execution = executionResult?.execution ?? null;
  const ml = executionResult?.ml ?? null;
  const schemaDiff = executionResult?.schemaDiff ?? null;
  const responseHeaderEntries = Object.entries(execution?.responseHeaders ?? {});

  const statusTone =
    execution?.statusCode === null || execution?.statusCode === undefined
      ? 'var(--text-secondary)'
      : execution.statusCode >= 200 && execution.statusCode < 300
      ? 'var(--tone-success)'
      : execution.statusCode >= 400
      ? 'var(--tone-danger)'
      : 'var(--tone-warn)';

  const formatJsonBody = () => {
    if (!request.bodyText.trim()) return;
    try {
      const parsed = JSON.parse(request.bodyText);
      onUpdateRequest(request.id, { bodyText: JSON.stringify(parsed, null, 2) });
    } catch {
      // Keep raw text untouched if invalid JSON
    }
  };

  return (
    <div className="workbench">
      {/* Request Metadata Bar */}
      <div className="request-header-bar">
        <div className="request-title-group">
          <input
            className="request-name-input"
            type="text"
            value={request.name}
            onChange={(e) => onUpdateRequest(request.id, { name: e.target.value })}
            aria-label="Request name"
            placeholder="Untitled request"
          />

          <select
            className="request-collection-select"
            value={request.collectionId ?? ''}
            onChange={(e) =>
              onUpdateRequest(request.id, {
                collectionId: e.target.value || null,
              })
            }
            aria-label="Collection"
          >
            <option value="">Scratchpad</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="request-header-actions">
          <button
            type="button"
            className="btn btn-subtle btn-sm"
            onClick={() => setSideBySide((v) => !v)}
            title={sideBySide ? 'Stack editor and inspector' : 'Side-by-side split'}
          >
            {sideBySide ? (
              <Rows2 size={13} strokeWidth={1.6} />
            ) : (
              <Columns2 size={13} strokeWidth={1.6} />
            )}
            <span>{sideBySide ? 'Stacked' : 'Split'}</span>
          </button>

          <button
            type="button"
            className="btn btn-subtle btn-sm"
            onClick={() => onDuplicate(request.id)}
            title="Duplicate request"
          >
            <Copy size={13} strokeWidth={1.6} />
          </button>

          <button
            type="button"
            className="btn btn-subtle btn-sm"
            onClick={() => onDelete(request.id)}
            title="Delete request"
          >
            <Trash2 size={13} strokeWidth={1.6} />
          </button>
        </div>
      </div>

      {/* URL & Execute Bar */}
      <div className="url-bar-wrap">
        <form
          className="url-bar"
          onSubmit={(e) => {
            e.preventDefault();
            onExecute();
          }}
        >
          <select
            className={`url-method-select method-${request.method}`}
            value={request.method}
            onChange={(e) =>
              onUpdateRequest(request.id, { method: e.target.value as HttpMethod })
            }
            aria-label="HTTP method"
          >
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <input
            className="url-input"
            type="text"
            value={request.url}
            onChange={(e) => onUpdateRequest(request.id, { url: e.target.value })}
            placeholder="https://api.example.com/v1/endpoint"
            aria-label="Request URL"
            spellCheck={false}
          />

          <button
            type="submit"
            className="url-send-btn"
            disabled={executionStatus === 'executing'}
          >
            <Play size={12} strokeWidth={2} />
            <span>{executionStatus === 'executing' ? 'Sending…' : 'Send'}</span>
            <kbd>⌘↵</kbd>
          </button>
        </form>
      </div>

      {/* Split Workspace: Request Editor + Response Inspector */}
      <div className={`workbench-split ${sideBySide ? 'is-side-by-side' : ''}`}>
        {/* Request Editor */}
        <section className="pane pane-request" aria-label="Request editor">
          <div className="pane-tabs">
            <div className="pane-tab-list" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={reqTab === 'params'}
                className={`pane-tab ${reqTab === 'params' ? 'is-active' : ''}`}
                onClick={() => setReqTab('params')}
              >
                <span>Params</span>
                {activeParamsCount > 0 ? (
                  <span className="pane-tab-count">{activeParamsCount}</span>
                ) : null}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={reqTab === 'headers'}
                className={`pane-tab ${reqTab === 'headers' ? 'is-active' : ''}`}
                onClick={() => setReqTab('headers')}
              >
                <span>Headers</span>
                {activeHeadersCount > 0 ? (
                  <span className="pane-tab-count">{activeHeadersCount}</span>
                ) : null}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={reqTab === 'body'}
                className={`pane-tab ${reqTab === 'body' ? 'is-active' : ''}`}
                onClick={() => setReqTab('body')}
              >
                <span>Body</span>
                {request.bodyMode !== 'none' ? (
                  <span className="pane-tab-count">{request.bodyMode}</span>
                ) : null}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={reqTab === 'auth'}
                className={`pane-tab ${reqTab === 'auth' ? 'is-active' : ''}`}
                onClick={() => setReqTab('auth')}
              >
                <span>Auth</span>
                {request.auth.type !== 'none' ? (
                  <span className="pane-tab-count">{request.auth.type}</span>
                ) : null}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={reqTab === 'settings'}
                className={`pane-tab ${reqTab === 'settings' ? 'is-active' : ''}`}
                onClick={() => setReqTab('settings')}
              >
                <span>Settings</span>
              </button>
            </div>
          </div>

          <div className="pane-content">
            {reqTab === 'params' && (
              <KeyValueTable
                rows={request.params}
                keyPlaceholder="query param"
                valuePlaceholder="value"
                onChange={(next) => onUpdateRequest(request.id, { params: next })}
              />
            )}

            {reqTab === 'headers' && (
              <KeyValueTable
                rows={request.headers}
                keyPlaceholder="Header-Name"
                valuePlaceholder="Header value"
                onChange={(next) => onUpdateRequest(request.id, { headers: next })}
              />
            )}

            {reqTab === 'body' && (
              <div>
                <div className="body-toolbar">
                  <div className="segmented" role="group" aria-label="Body mode">
                    {(['none', 'json', 'raw', 'form'] as BodyMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`segmented-item ${
                          request.bodyMode === mode ? 'is-active' : ''
                        }`}
                        onClick={() => onUpdateRequest(request.id, { bodyMode: mode })}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>

                  {request.bodyMode === 'json' && (
                    <button
                      type="button"
                      className="btn btn-subtle btn-sm"
                      onClick={formatJsonBody}
                    >
                      Format JSON
                    </button>
                  )}
                </div>

                {request.bodyMode === 'none' ? (
                  <EmptyState
                    icon={<Terminal size={15} strokeWidth={1.6} />}
                    title="No request body"
                    description="Select json, raw, or form above to attach a payload to this HTTP request."
                  />
                ) : (
                  <CodeEditor
                    value={request.bodyText}
                    onChange={(next) => onUpdateRequest(request.id, { bodyText: next })}
                    placeholder={
                      request.bodyMode === 'json'
                        ? '{\n  "key": "value"\n}'
                        : 'Enter raw request payload…'
                    }
                  />
                )}
              </div>
            )}

            {reqTab === 'auth' && (
              <div className="form-stack">
                <div className="field-group">
                  <label className="field-label" htmlFor="auth-type">
                    Authentication scheme
                  </label>
                  <select
                    id="auth-type"
                    className="field-select"
                    value={request.auth.type}
                    onChange={(e) =>
                      onUpdateRequest(request.id, {
                        auth: { ...request.auth, type: e.target.value as AuthType },
                      })
                    }
                  >
                    <option value="none">None</option>
                    <option value="bearer">Bearer Token</option>
                    <option value="apikey">API Key</option>
                    <option value="basic">Basic Auth</option>
                  </select>
                </div>

                {request.auth.type === 'bearer' && (
                  <div className="field-group">
                    <label className="field-label" htmlFor="auth-bearer">
                      Bearer token
                    </label>
                    <input
                      id="auth-bearer"
                      className="field-input mono"
                      type="password"
                      value={request.auth.token}
                      onChange={(e) =>
                        onUpdateRequest(request.id, {
                          auth: { ...request.auth, token: e.target.value },
                        })
                      }
                      placeholder="eyJhbGciOi..."
                    />
                  </div>
                )}

                {request.auth.type === 'apikey' && (
                  <>
                    <div className="field-group">
                      <label className="field-label" htmlFor="auth-key-name">
                        Key name
                      </label>
                      <input
                        id="auth-key-name"
                        className="field-input mono"
                        type="text"
                        value={request.auth.keyName}
                        onChange={(e) =>
                          onUpdateRequest(request.id, {
                            auth: { ...request.auth, keyName: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor="auth-key-val">
                        Key value
                      </label>
                      <input
                        id="auth-key-val"
                        className="field-input mono"
                        type="password"
                        value={request.auth.keyValue}
                        onChange={(e) =>
                          onUpdateRequest(request.id, {
                            auth: { ...request.auth, keyValue: e.target.value },
                          })
                        }
                      />
                    </div>
                  </>
                )}

                {request.auth.type === 'basic' && (
                  <>
                    <div className="field-group">
                      <label className="field-label" htmlFor="auth-basic-user">
                        Username
                      </label>
                      <input
                        id="auth-basic-user"
                        className="field-input mono"
                        type="text"
                        value={request.auth.username}
                        onChange={(e) =>
                          onUpdateRequest(request.id, {
                            auth: { ...request.auth, username: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor="auth-basic-pass">
                        Password
                      </label>
                      <input
                        id="auth-basic-pass"
                        className="field-input mono"
                        type="password"
                        value={request.auth.password}
                        onChange={(e) =>
                          onUpdateRequest(request.id, {
                            auth: { ...request.auth, password: e.target.value },
                          })
                        }
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {reqTab === 'settings' && (
              <div className="form-stack">
                <div className="field-group">
                  <label className="field-label" htmlFor="req-timeout">
                    Request timeout (ms)
                  </label>
                  <input
                    id="req-timeout"
                    className="field-input mono"
                    type="number"
                    min={500}
                    max={60000}
                    step={500}
                    value={request.timeoutMs}
                    onChange={(e) =>
                      onUpdateRequest(request.id, {
                        timeoutMs: Number(e.target.value) || 15000,
                      })
                    }
                  />
                </div>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-row-title">Follow HTTP redirects</div>
                    <div className="toggle-row-desc">
                      Automatically follow 3xx responses when executed by the backend proxy.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={request.followRedirects}
                    onChange={(e) =>
                      onUpdateRequest(request.id, { followRedirects: e.target.checked })
                    }
                  />
                </label>

                <label className="toggle-row">
                  <div>
                    <div className="toggle-row-title">Track JSON schema baseline</div>
                    <div className="toggle-row-desc">
                      Capture response shapes and detect added, removed, or changed fields.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={request.trackSchemaBaseline}
                    onChange={(e) =>
                      onUpdateRequest(request.id, {
                        trackSchemaBaseline: e.target.checked,
                      })
                    }
                  />
                </label>
              </div>
            )}
          </div>
        </section>

        {/* Response Inspector */}
        <section className="pane" aria-label="Response inspector">
          <div className="pane-tabs">
            <div className="pane-tab-list" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={resTab === 'body'}
                className={`pane-tab ${resTab === 'body' ? 'is-active' : ''}`}
                onClick={() => setResTab('body')}
              >
                Body
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={resTab === 'headers'}
                className={`pane-tab ${resTab === 'headers' ? 'is-active' : ''}`}
                onClick={() => setResTab('headers')}
              >
                <span>Headers</span>
                {responseHeaderEntries.length > 0 ? (
                  <span className="pane-tab-count">{responseHeaderEntries.length}</span>
                ) : null}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={resTab === 'timeline'}
                className={`pane-tab ${resTab === 'timeline' ? 'is-active' : ''}`}
                onClick={() => setResTab('timeline')}
              >
                Timeline
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={resTab === 'schema'}
                className={`pane-tab ${resTab === 'schema' ? 'is-active' : ''}`}
                onClick={() => setResTab('schema')}
              >
                <span>Schema</span>
                {schemaDiff && schemaDiff.changes.length > 0 ? (
                  <span className="pane-tab-count" style={{ color: 'var(--tone-warn)' }}>
                    {schemaDiff.changes.length}
                  </span>
                ) : null}
              </button>
            </div>

            <div className="response-meta-bar">
              <span className="response-metric">
                Status{' '}
                <strong style={{ color: statusTone }}>
                  {execution?.statusCode
                    ? `${execution.statusCode} ${execution.statusText ?? ''}`.trim()
                    : '—'}
                </strong>
              </span>
              <span className="response-metric">
                Time <strong>{execution ? `${execution.durationMs} ms` : '— ms'}</strong>
              </span>
              <span className="response-metric">
                Size <strong>{execution ? formatBytes(execution.sizeBytes) : '— B'}</strong>
              </span>

              {ml && ml.status === 'ok' && (
                <span
                  className={`diff-tag ${ml.is_anomaly ? 'missing' : 'added'}`}
                  title={ml.reason}
                >
                  {ml.is_anomaly ? 'ANOMALY' : 'NORMAL'}
                </span>
              )}

              <button
                type="button"
                className="btn btn-subtle btn-sm"
                onClick={() => onNavigate('intelligence')}
                title="Open Trace Intelligence"
              >
                <Activity size={12} strokeWidth={1.6} />
                Intelligence
              </button>
            </div>
          </div>

          <div className="pane-content">
            {executionError && (
              <div className="notice-banner is-warn" role="alert">
                <div>
                  <p className="notice-title">
                    <AlertTriangle
                      size={13}
                      style={{ verticalAlign: -2, marginRight: 6, color: 'var(--tone-danger)' }}
                    />
                    Request error
                  </p>
                  <p className="notice-desc">{executionError}</p>
                </div>
              </div>
            )}

            {executionStatus === 'executing' ? (
              <EmptyState
                icon={<Terminal size={16} strokeWidth={1.6} />}
                title="Executing HTTP request…"
                description="Dispatching through Trace backend proxy and evaluating response telemetry."
              />
            ) : !execution ? (
              <EmptyState
                icon={<Terminal size={16} strokeWidth={1.6} />}
                title="No response captured yet"
                description="Press Send or Ctrl+Enter to execute this request through the Express backend."
              />
            ) : (
              <>
                {resTab === 'body' && (
                  <JsonInspector
                    body={execution.responseBody}
                    contentType={execution.responseContentType}
                  />
                )}

                {resTab === 'headers' && (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Header</th>
                        <th>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {responseHeaderEntries.length === 0 ? (
                        <tr>
                          <td colSpan={2} style={{ color: 'var(--text-muted)' }}>
                            No response headers returned.
                          </td>
                        </tr>
                      ) : (
                        responseHeaderEntries.map(([k, v]) => (
                          <tr key={k}>
                            <td className="mono" style={{ color: 'var(--text-primary)' }}>
                              {k}
                            </td>
                            <td className="mono" style={{ wordBreak: 'break-all' }}>
                              {v}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}

                {resTab === 'timeline' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Metric</th>
                          <th>Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td style={{ color: 'var(--text-primary)' }}>Time to First Byte (TTFB)</td>
                          <td className="mono">
                            {execution.ttfbMs !== null ? `${execution.ttfbMs} ms` : '— ms'}
                          </td>
                        </tr>
                        <tr>
                          <td style={{ color: 'var(--text-primary)' }}>Total Response Time</td>
                          <td className="mono">{execution.durationMs} ms</td>
                        </tr>
                        <tr>
                          <td style={{ color: 'var(--text-primary)' }}>Payload Size</td>
                          <td className="mono">{formatBytes(execution.sizeBytes)}</td>
                        </tr>
                        <tr>
                          <td style={{ color: 'var(--text-primary)' }}>Isolation Forest Verdict</td>
                          <td className="mono">
                            {ml?.prediction ?? execution.anomalyLabel}
                            {ml?.anomaly_score !== null && ml?.anomaly_score !== undefined
                              ? ` (score ${ml.anomaly_score})`
                              : ''}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    {ml?.reason && (
                      <div className="surface-panel">
                        <p className="surface-panel-title">ML Evaluation Note</p>
                        <p className="surface-panel-desc">{ml.reason}</p>
                      </div>
                    )}
                  </div>
                )}

                {resTab === 'schema' && (
                  <>
                    {!schemaDiff ? (
                      <EmptyState
                        icon={<Activity size={16} strokeWidth={1.6} />}
                        title="Baseline schema captured or non-JSON response"
                        description="If this was the first JSON response for this request, it has been stored as the baseline schema. Execute again later to detect added, removed, or changed fields."
                      />
                    ) : schemaDiff.changes.length === 0 ? (
                      <EmptyState
                        icon={<Activity size={16} strokeWidth={1.6} />}
                        title="Schema matches baseline"
                        description="No added, removed, or changed fields were detected compared to the stored baseline."
                      />
                    ) : (
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>JSON Path</th>
                            <th>Change</th>
                            <th>Previous</th>
                            <th>Current</th>
                            <th>Impact</th>
                          </tr>
                        </thead>
                        <tbody>
                          {schemaDiff.changes.map((c, idx) => (
                            <tr key={`${c.path}-${idx}`}>
                              <td className="mono" style={{ color: 'var(--text-primary)' }}>
                                {c.path}
                              </td>
                              <td>
                                <span
                                  className={`diff-tag ${
                                    c.changeType === 'removed'
                                      ? 'missing'
                                      : c.changeType === 'added'
                                      ? 'added'
                                      : 'changed'
                                  }`}
                                >
                                  {c.changeType}
                                </span>
                              </td>
                              <td className="mono">{c.previousType ?? '—'}</td>
                              <td className="mono">{c.currentType ?? '—'}</td>
                              <td className="mono">
                                {c.breaking ? (
                                  <span style={{ color: 'var(--tone-danger)' }}>Breaking</span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>Non-breaking</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
