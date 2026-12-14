import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  FolderClosed,
  GitCompare,
  Plus,
  RefreshCw,
  TerminalSquare,
} from 'lucide-react';
import type {
  ApiRequest,
  Collection,
  DashboardData,
  NavSection,
} from '../types/trace';
import { traceApi } from '../lib/api';
import { LatencyChart } from '../components/ui/LatencyChart';
import { MethodBadge } from '../components/ui/MethodBadge';
import { EmptyState } from '../components/ui/EmptyState';

interface WorkspaceHomeViewProps {
  requests: ApiRequest[];
  collections: Collection[];
  onNewRequest: () => void;
  onOpenRequest: (requestId: string) => void;
  onNavigate: (section: NavSection) => void;
}

export function WorkspaceHomeView({
  requests,
  collections,
  onNewRequest,
  onOpenRequest,
  onNavigate,
}: WorkspaceHomeViewProps) {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await traceApi.getDashboard();
      setDashboard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const summary = dashboard?.summary;
  const recentDefinitions = requests.slice(0, 5);

  return (
    <div className="home-view">
      <div className="home-container" style={{ maxWidth: 960 }}>
        <header className="home-header">
          <div>
            <div className="home-kicker">TRACE · API INTELLIGENCE WORKSPACE</div>
            <h1 className="home-title">Workspace Dashboard</h1>
            <p className="home-subtitle">
              Real-time execution telemetry, schema drift detection, and Isolation Forest
              anomaly monitoring backed by PostgreSQL.
            </p>
          </div>
          <div className="home-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={loadDashboard}
              title="Refresh metrics"
            >
              <RefreshCw size={13} strokeWidth={1.6} />
              Refresh
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onNavigate('collections')}
            >
              <FolderClosed size={14} strokeWidth={1.6} />
              Collections
            </button>
            <button type="button" className="btn btn-primary" onClick={onNewRequest}>
              <Plus size={14} strokeWidth={1.7} />
              New request
            </button>
          </div>
        </header>

        {error && (
          <div className="notice-banner is-warn">
            <div>
              <p className="notice-title">Backend metrics unavailable</p>
              <p className="notice-desc">{error}</p>
            </div>
          </div>
        )}

        {/* Compact Metric Strip */}
        <section className="metric-strip" aria-label="Workspace telemetry">
          <div className="metric-cell">
            <span className="metric-label">Total Requests</span>
            <span className="metric-value mono">
              {loading ? '—' : summary?.totalRequests ?? 0}
            </span>
          </div>
          <div className="metric-cell">
            <span className="metric-label">Successful</span>
            <span className="metric-value mono" style={{ color: 'var(--tone-success)' }}>
              {loading ? '—' : summary?.successfulRequests ?? 0}
            </span>
          </div>
          <div className="metric-cell">
            <span className="metric-label">Failed</span>
            <span
              className="metric-value mono"
              style={{
                color:
                  (summary?.failedRequests ?? 0) > 0
                    ? 'var(--tone-danger)'
                    : 'var(--text-primary)',
              }}
            >
              {loading ? '—' : summary?.failedRequests ?? 0}
            </span>
          </div>
          <div className="metric-cell">
            <span className="metric-label">Avg Latency</span>
            <span className="metric-value mono">
              {loading
                ? '—'
                : summary?.avgLatencyMs !== null && summary?.avgLatencyMs !== undefined
                ? `${summary.avgLatencyMs} ms`
                : '— ms'}
            </span>
          </div>
          <div className="metric-cell">
            <span className="metric-label">Anomalies</span>
            <span
              className="metric-value mono"
              style={{
                color:
                  (summary?.anomalyCount ?? 0) > 0
                    ? 'var(--tone-danger)'
                    : 'var(--text-primary)',
              }}
            >
              {loading ? '—' : summary?.anomalyCount ?? 0}
            </span>
          </div>
          <div className="metric-cell">
            <span className="metric-label">Schema Changes</span>
            <span
              className="metric-value mono"
              style={{
                color:
                  (summary?.schemaChangeCount ?? 0) > 0
                    ? 'var(--tone-warn)'
                    : 'var(--text-primary)',
              }}
            >
              {loading ? '—' : summary?.schemaChangeCount ?? 0}
            </span>
          </div>
        </section>

        {/* Performance Trend Chart */}
        <section>
          <div className="home-section-head">
            <span className="home-section-title">Performance trend (recent executions)</span>
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => onNavigate('intelligence')}
            >
              <Activity size={13} strokeWidth={1.6} />
              Open Intelligence
            </button>
          </div>
          <div className="surface-panel">
            <LatencyChart
              points={(dashboard?.latencyTrend ?? []).map((item) => ({
                id: item.id,
                label: `${item.method} ${item.requestName}`,
                durationMs: item.durationMs,
                success: item.success,
                isAnomaly: item.anomalyLabel === 'anomalous',
                timestamp: item.executedAt,
              }))}
            />
          </div>
        </section>

        {/* Two-column Activity + Anomalies/Schema Changes */}
        <section className="home-grid-2">
          <div>
            <div className="home-section-head">
              <span className="home-section-title">Recent API activity</span>
              <button
                type="button"
                className="btn btn-subtle btn-sm"
                onClick={() => onNavigate('history')}
              >
                View history
              </button>
            </div>
            {(dashboard?.recentActivity.length ?? 0) === 0 ? (
              <EmptyState
                icon={<TerminalSquare size={15} strokeWidth={1.6} />}
                title="No executions yet"
                description="Run an HTTP request in the editor to record real response times and status codes."
              />
            ) : (
              <div className="quiet-list">
                {dashboard!.recentActivity.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="quiet-row"
                    onClick={() =>
                      item.requestId
                        ? onOpenRequest(item.requestId)
                        : onNavigate('history')
                    }
                  >
                    <div className="quiet-row-left">
                      <MethodBadge method={item.method} compact />
                      <span className="quiet-row-name">{item.requestName}</span>
                      <span
                        className="mono"
                        style={{
                          fontSize: 11,
                          color: item.success
                            ? 'var(--tone-success)'
                            : 'var(--tone-danger)',
                        }}
                      >
                        {item.statusCode ?? 'ERR'}
                      </span>
                    </div>
                    <span className="quiet-row-meta">{item.durationMs} ms</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="home-section-head">
              <span className="home-section-title">Anomalies & schema changes</span>
              <button
                type="button"
                className="btn btn-subtle btn-sm"
                onClick={() => onNavigate('intelligence')}
              >
                <GitCompare size={13} strokeWidth={1.6} />
                Inspect
              </button>
            </div>

            {(dashboard?.recentAnomalies.length ?? 0) === 0 &&
            (dashboard?.recentSchemaDiffs.length ?? 0) === 0 ? (
              <EmptyState
                icon={<Activity size={15} strokeWidth={1.6} />}
                title="No anomalies or drift detected"
                description="Isolation Forest anomalies and JSON schema diffs appear automatically as requests execute."
              />
            ) : (
              <div className="quiet-list">
                {(dashboard?.recentAnomalies ?? []).slice(0, 3).map((anom) => (
                  <button
                    key={anom.id}
                    type="button"
                    className="quiet-row"
                    onClick={() => onNavigate('intelligence')}
                  >
                    <div className="quiet-row-left">
                      <span className="diff-tag missing">ANOMALY</span>
                      <span className="quiet-row-name">{anom.requestName}</span>
                    </div>
                    <span className="quiet-row-meta">{anom.durationMs} ms</span>
                  </button>
                ))}
                {(dashboard?.recentSchemaDiffs ?? []).slice(0, 3).map((diff) => (
                  <button
                    key={diff.id}
                    type="button"
                    className="quiet-row"
                    onClick={() => onNavigate('intelligence')}
                  >
                    <div className="quiet-row-left">
                      <span
                        className={`diff-tag ${
                          diff.breakingCount > 0 ? 'missing' : 'changed'
                        }`}
                      >
                        {diff.breakingCount > 0 ? 'BREAKING' : 'SCHEMA'}
                      </span>
                      <span className="quiet-row-name">
                        {diff.request?.name ?? 'Endpoint'}
                      </span>
                    </div>
                    <span className="quiet-row-meta">
                      +{diff.addedCount} / -{diff.removedCount} / ~{diff.changedCount}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Saved Request Definitions */}
        <section>
          <div className="home-section-head">
            <span className="home-section-title">Saved request definitions</span>
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => onNavigate('request')}
            >
              <TerminalSquare size={13} strokeWidth={1.6} />
              Open editor
            </button>
          </div>

          <div className="quiet-list">
            {recentDefinitions.map((req) => {
              const colName =
                collections.find((c) => c.id === req.collectionId)?.name ?? 'Scratchpad';
              return (
                <button
                  key={req.id}
                  type="button"
                  className="quiet-row"
                  onClick={() => onOpenRequest(req.id)}
                >
                  <div className="quiet-row-left">
                    <MethodBadge method={req.method} />
                    <span className="quiet-row-name">{req.name}</span>
                    <span className="quiet-row-url">
                      {req.url || 'No URL configured'}
                    </span>
                  </div>
                  <span className="quiet-row-meta">
                    {colName} <ArrowUpRight size={12} style={{ verticalAlign: -2 }} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
