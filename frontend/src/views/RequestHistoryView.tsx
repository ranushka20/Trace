import { useState } from 'react';
import { Clock3, Search, TerminalSquare, Trash2, X } from 'lucide-react';
import type { ExecutionRecord, HttpMethod, NavSection } from '../types/trace';
import { HTTP_METHODS } from '../data/workspaceDefaults';
import { traceApi } from '../lib/api';
import { EmptyState } from '../components/ui/EmptyState';
import { JsonInspector } from '../components/ui/JsonInspector';
import { MethodBadge } from '../components/ui/MethodBadge';

interface RequestHistoryViewProps {
  history: ExecutionRecord[];
  onOpenRequest: (requestId: string) => void;
  onDeleteRecord: (id: string) => void;
  onClearHistory: () => void;
  onNavigate: (section: NavSection) => void;
}

export function RequestHistoryView({
  history,
  onOpenRequest,
  onDeleteRecord,
  onClearHistory,
  onNavigate,
}: RequestHistoryViewProps) {
  const [query, setQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<HttpMethod | 'ALL'>('ALL');
  const [selectedDetail, setSelectedDetail] = useState<ExecutionRecord | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const filtered = history.filter((item) => {
    const matchesMethod = methodFilter === 'ALL' || item.method === methodFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.url.toLowerCase().includes(q) ||
      item.requestName.toLowerCase().includes(q);
    return matchesMethod && matchesQuery;
  });

  const handleInspect = async (item: ExecutionRecord) => {
    setLoadingDetail(true);
    try {
      const detail = await traceApi.getHistoryDetail(item.id);
      setSelectedDetail(detail);
    } catch {
      setSelectedDetail(item);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="page-view">
      <header className="page-header">
        <div>
          <h1 className="page-title">Request History</h1>
          <p className="page-subtitle">
            Chronological log of executed HTTP calls stored in PostgreSQL.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="trace-search-box" style={{ width: 220 }}>
            <Search size={13} strokeWidth={1.6} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter URL or name…"
              aria-label="Filter history"
            />
          </div>

          <select
            className="field-select mono"
            style={{ height: 28, fontSize: 12 }}
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as HttpMethod | 'ALL')}
            aria-label="Filter by method"
          >
            <option value="ALL">ALL</option>
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {history.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSelectedDetail(null);
                onClearHistory();
              }}
            >
              Clear all
            </button>
          )}
        </div>
      </header>

      <div className="page-scroll">
        <div className="page-max" style={{ maxWidth: 1180 }}>
          {selectedDetail && (
            <div className="surface-panel">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <MethodBadge method={selectedDetail.method} />
                  <span style={{ fontWeight: 500 }}>{selectedDetail.requestName}</span>
                  <span className="mono" style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    {selectedDetail.url}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {selectedDetail.requestId && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onOpenRequest(selectedDetail.requestId!)}
                    >
                      <TerminalSquare size={12} strokeWidth={1.6} />
                      Reopen in editor
                    </button>
                  )}
                  <button
                    type="button"
                    className="trace-icon-btn"
                    onClick={() => setSelectedDetail(null)}
                    aria-label="Close detail"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {loadingDetail ? (
                <div className="mono" style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                  Loading captured response…
                </div>
              ) : selectedDetail.errorMessage ? (
                <div className="notice-banner is-warn" style={{ marginBottom: 0 }}>
                  <p className="notice-desc">{selectedDetail.errorMessage}</p>
                </div>
              ) : (
                <JsonInspector
                  body={selectedDetail.responseBody}
                  contentType={selectedDetail.responseContentType}
                />
              )}
            </div>
          )}

          <table className="data-table">
            <thead>
              <tr>
                <th>Method</th>
                <th>Endpoint</th>
                <th>Status</th>
                <th>Latency</th>
                <th>Size</th>
                <th>Anomaly</th>
                <th>Executed</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: 28 }}>
                    <EmptyState
                      icon={<Clock3 size={16} strokeWidth={1.6} />}
                      title="No executed requests recorded"
                      description="Run a request in the Request Editor to store its status code, latency, and response payload in PostgreSQL."
                      action={
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onNavigate('request')}
                        >
                          <TerminalSquare size={13} strokeWidth={1.6} />
                          Go to Request Editor
                        </button>
                      }
                    />
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => handleInspect(item)}
                  >
                    <td>
                      <MethodBadge method={item.method} />
                    </td>
                    <td className="mono" style={{ color: 'var(--text-primary)' }}>
                      <div>{item.requestName}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {item.url}
                      </div>
                    </td>
                    <td
                      className="mono"
                      style={{
                        color: item.success
                          ? 'var(--tone-success)'
                          : 'var(--tone-danger)',
                      }}
                    >
                      {item.statusCode ?? 'ERR'}
                    </td>
                    <td className="mono">{item.durationMs} ms</td>
                    <td className="mono">{item.sizeBytes} B</td>
                    <td>
                      <span
                        className={`diff-tag ${
                          item.anomalyLabel === 'anomalous'
                            ? 'missing'
                            : item.anomalyLabel === 'normal'
                            ? 'added'
                            : 'changed'
                        }`}
                      >
                        {item.anomalyLabel}
                      </span>
                    </td>
                    <td className="mono">
                      {new Date(item.executedAt).toLocaleString()}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="trace-icon-btn"
                        onClick={() => {
                          if (selectedDetail?.id === item.id) setSelectedDetail(null);
                          onDeleteRecord(item.id);
                        }}
                        title="Delete record"
                        aria-label="Delete record"
                      >
                        <Trash2 size={13} strokeWidth={1.6} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
