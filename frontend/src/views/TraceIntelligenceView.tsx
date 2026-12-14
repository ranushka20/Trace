import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  GitCompare,
  RefreshCw,
  TerminalSquare,
} from 'lucide-react';
import type {
  AnomalyAnalysisData,
  ApiRequest,
  IntelligenceTab,
  NavSection,
  PerformanceData,
  SchemaIntelligenceData,
} from '../types/trace';
import { traceApi } from '../lib/api';
import { EmptyState } from '../components/ui/EmptyState';
import { LatencyChart } from '../components/ui/LatencyChart';

interface TraceIntelligenceViewProps {
  requests: ApiRequest[];
  activeRequestId: string | null;
  onNavigate: (section: NavSection) => void;
  onOpenRequest: (requestId: string) => void;
}

export function TraceIntelligenceView({
  requests,
  activeRequestId,
  onNavigate,
  onOpenRequest,
}: TraceIntelligenceViewProps) {
  const [tab, setTab] = useState<IntelligenceTab>('performance');
  const [selectedRequestId, setSelectedRequestId] = useState<string>(
    activeRequestId ?? 'ALL'
  );
  const [contamination, setContamination] = useState<string>('0.05');
  const [diffFilter, setDiffFilter] = useState<'all' | 'added' | 'removed' | 'changed'>('all');

  const [perfData, setPerfData] = useState<PerformanceData | null>(null);
  const [anomalyData, setAnomalyData] = useState<AnomalyAnalysisData | null>(null);
  const [schemaData, setSchemaData] = useState<SchemaIntelligenceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const schemaRequestId =
    selectedRequestId !== 'ALL' ? selectedRequestId : requests[0]?.id ?? '';

  const loadTab = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'performance') {
        const res = await traceApi.getPerformance(selectedRequestId);
        setPerfData(res);
      } else if (tab === 'anomaly') {
        const res = await traceApi.getAnomalies(
          selectedRequestId,
          Number(contamination)
        );
        setAnomalyData(res);
      } else if (tab === 'schema') {
        if (!schemaRequestId) {
          setSchemaData(null);
        } else {
          const res = await traceApi.getSchemas(schemaRequestId);
          setSchemaData(res);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load intelligence data.');
    } finally {
      setLoading(false);
    }
  }, [tab, selectedRequestId, contamination, schemaRequestId]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const handleSetBaseline = async (snapshotId: string) => {
    try {
      await traceApi.setSchemaBaseline(snapshotId);
      await loadTab();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update schema baseline.');
    }
  };

  const selectedRequestObj =
    requests.find((r) => r.id === selectedRequestId) ?? null;

  const filteredChanges = (schemaData?.liveDiff?.changes ?? []).filter((c) =>
    diffFilter === 'all' ? true : c.changeType === diffFilter
  );

  return (
    <div className="page-view">
      <header className="page-header">
        <div>
          <h1 className="page-title">Trace Intelligence</h1>
          <p className="page-subtitle">
            Performance monitoring, Scikit-learn Isolation Forest anomaly detection, and
            JSON schema comparison.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            className="field-select mono"
            style={{ height: 30, fontSize: 12 }}
            value={selectedRequestId}
            onChange={(e) => setSelectedRequestId(e.target.value)}
            aria-label="Target endpoint"
          >
            {tab !== 'schema' && <option value="ALL">All endpoints</option>}
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.method} · {r.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={loadTab}
            title="Refresh analysis"
          >
            <RefreshCw size={13} strokeWidth={1.6} />
          </button>

          {selectedRequestObj && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onOpenRequest(selectedRequestObj.id)}
            >
              <TerminalSquare size={13} strokeWidth={1.6} />
              Open in editor
            </button>
          )}
        </div>
      </header>

      <div className="pane-tabs" style={{ padding: '0 24px' }}>
        <div className="pane-tab-list" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'performance'}
            className={`pane-tab ${tab === 'performance' ? 'is-active' : ''}`}
            onClick={() => setTab('performance')}
          >
            <BarChart3 size={13} strokeWidth={1.6} />
            <span>Performance Monitoring</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'anomaly'}
            className={`pane-tab ${tab === 'anomaly' ? 'is-active' : ''}`}
            onClick={() => setTab('anomaly')}
          >
            <Activity size={13} strokeWidth={1.6} />
            <span>Anomaly Detection (Isolation Forest)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'schema'}
            className={`pane-tab ${tab === 'schema' ? 'is-active' : ''}`}
            onClick={() => {
              if (selectedRequestId === 'ALL' && requests[0]) {
                setSelectedRequestId(requests[0].id);
              }
              setTab('schema');
            }}
          >
            <GitCompare size={13} strokeWidth={1.6} />
            <span>JSON Schema Intelligence</span>
          </button>
        </div>

        <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          {loading ? 'Analyzing…' : 'Live DB + ML'}
        </span>
      </div>

      <div className="page-scroll">
        <div className="page-max">
          {error && (
            <div className="notice-banner is-warn">
              <div>
                <p className="notice-title">Intelligence error</p>
                <p className="notice-desc">{error}</p>
              </div>
            </div>
          )}

          {/* TAB 1: PERFORMANCE MONITORING */}
          {tab === 'performance' && (
            <>
              <div className="metric-strip">
                <div className="metric-cell">
                  <span className="metric-label">Runs</span>
                  <span className="metric-value mono">
                    {perfData?.metrics.totalRuns ?? 0}
                  </span>
                </div>
                <div className="metric-cell">
                  <span className="metric-label">Success Rate</span>
                  <span className="metric-value mono" style={{ color: 'var(--tone-success)' }}>
                    {perfData?.metrics.successRate !== null &&
                    perfData?.metrics.successRate !== undefined
                      ? `${perfData.metrics.successRate}%`
                      : '—'}
                  </span>
                </div>
                <div className="metric-cell">
                  <span className="metric-label">Avg Latency</span>
                  <span className="metric-value mono">
                    {perfData?.metrics.avgMs !== null &&
                    perfData?.metrics.avgMs !== undefined
                      ? `${perfData.metrics.avgMs} ms`
                      : '— ms'}
                  </span>
                </div>
                <div className="metric-cell">
                  <span className="metric-label">Min / Max</span>
                  <span className="metric-value mono">
                    {perfData?.metrics.minMs !== null &&
                    perfData?.metrics.minMs !== undefined
                      ? `${perfData.metrics.minMs} / ${perfData.metrics.maxMs} ms`
                      : '—'}
                  </span>
                </div>
                <div className="metric-cell">
                  <span className="metric-label">P95 Latency</span>
                  <span className="metric-value mono">
                    {perfData?.metrics.p95Ms !== null &&
                    perfData?.metrics.p95Ms !== undefined
                      ? `${perfData.metrics.p95Ms} ms`
                      : '— ms'}
                  </span>
                </div>
              </div>

              <div className="surface-panel">
                <LatencyChart
                  points={(perfData?.series ?? []).map((item) => ({
                    id: item.id,
                    label: `${item.method} ${item.requestName}`,
                    durationMs: item.durationMs,
                    success: item.success,
                    isAnomaly: item.anomalyLabel === 'anomalous',
                    timestamp: item.executedAt,
                  }))}
                />
              </div>

              <table className="data-table">
                <thead>
                  <tr>
                    <th>Executed</th>
                    <th>Endpoint</th>
                    <th>Status</th>
                    <th>Duration</th>
                    <th>TTFB</th>
                    <th>Size</th>
                  </tr>
                </thead>
                <tbody>
                  {(perfData?.series.length ?? 0) === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: 28 }}>
                        <EmptyState
                          icon={<BarChart3 size={16} strokeWidth={1.6} />}
                          title="No performance records yet"
                          description="Execute HTTP requests in the Request Editor to build real latency percentiles and trends."
                          action={
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onNavigate('request')}
                            >
                              Open Request Editor
                            </button>
                          }
                        />
                      </td>
                    </tr>
                  ) : (
                    [...(perfData?.series ?? [])].reverse().slice(0, 25).map((run) => (
                      <tr key={run.id}>
                        <td className="mono">{new Date(run.executedAt).toLocaleString()}</td>
                        <td className="mono" style={{ color: 'var(--text-primary)' }}>
                          {run.method} {run.requestName}
                        </td>
                        <td
                          className="mono"
                          style={{
                            color: run.success
                              ? 'var(--tone-success)'
                              : 'var(--tone-danger)',
                          }}
                        >
                          {run.statusCode ?? 'ERR'}
                        </td>
                        <td className="mono">{run.durationMs} ms</td>
                        <td className="mono">
                          {run.ttfbMs !== null ? `${run.ttfbMs} ms` : '—'}
                        </td>
                        <td className="mono">{run.sizeBytes} B</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </>
          )}

          {/* TAB 2: ISOLATION FOREST ANOMALY DETECTION */}
          {tab === 'anomaly' && (
            <>
              <div
                className="surface-panel"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                }}
              >
                <div>
                  <h2 className="surface-panel-title">
                    Isolation Forest ({anomalyData?.mlStatus ?? 'checking'})
                  </h2>
                  <p className="surface-panel-desc">
                    {anomalyData?.reason ??
                      'Evaluating historical latency, TTFB, payload size, and status class.'}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <label className="field-label" htmlFor="if-contamination">
                    Contamination
                  </label>
                  <select
                    id="if-contamination"
                    className="field-select mono"
                    style={{ height: 28, fontSize: 12 }}
                    value={contamination}
                    onChange={(e) => setContamination(e.target.value)}
                  >
                    <option value="0.01">0.01 (strict)</option>
                    <option value="0.05">0.05 (balanced)</option>
                    <option value="0.10">0.10 (sensitive)</option>
                    <option value="0.15">0.15 (aggressive)</option>
                  </select>
                </div>
              </div>

              <div className="metric-strip">
                <div className="metric-cell">
                  <span className="metric-label">Samples</span>
                  <span className="metric-value mono">
                    {anomalyData?.sampleCount ?? 0} / {anomalyData?.minSamplesRequired ?? 8} min
                  </span>
                </div>
                <div className="metric-cell">
                  <span className="metric-label">Anomalies Detected</span>
                  <span
                    className="metric-value mono"
                    style={{
                      color:
                        (anomalyData?.anomalyCount ?? 0) > 0
                          ? 'var(--tone-danger)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {anomalyData?.anomalyCount ?? 0}
                  </span>
                </div>
                <div className="metric-cell">
                  <span className="metric-label">Baseline Median</span>
                  <span className="metric-value mono">
                    {anomalyData?.baselineMedianMs !== null &&
                    anomalyData?.baselineMedianMs !== undefined
                      ? `${anomalyData.baselineMedianMs} ms`
                      : '— ms'}
                  </span>
                </div>
                <div className="metric-cell">
                  <span className="metric-label">Baseline P95</span>
                  <span className="metric-value mono">
                    {anomalyData?.baselineP95Ms !== null &&
                    anomalyData?.baselineP95Ms !== undefined
                      ? `${anomalyData.baselineP95Ms} ms`
                      : '— ms'}
                  </span>
                </div>
              </div>

              {(anomalyData?.rows.length ?? 0) >= 2 && (
                <div className="surface-panel">
                  <LatencyChart
                    points={[...(anomalyData?.rows ?? [])].reverse().map((row) => ({
                      id: row.id,
                      label: `${row.method} ${row.requestName}`,
                      durationMs: row.durationMs,
                      success: (row.statusCode ?? 500) < 400,
                      isAnomaly: row.isAnomaly,
                      timestamp: row.executedAt,
                    }))}
                  />
                </div>
              )}

              <table className="data-table">
                <thead>
                  <tr>
                    <th>Observed At</th>
                    <th>Endpoint</th>
                    <th>Latency</th>
                    <th>TTFB</th>
                    <th>Size</th>
                    <th>Score</th>
                    <th>Prediction</th>
                  </tr>
                </thead>
                <tbody>
                  {(anomalyData?.rows.length ?? 0) === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: 28 }}>
                        <EmptyState
                          icon={<Activity size={16} strokeWidth={1.6} />}
                          title="No latency observations yet"
                          description="Run at least 8 HTTP requests to train the Scikit-learn Isolation Forest model on real execution telemetry."
                          action={
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onNavigate('request')}
                            >
                              Return to Request Editor
                            </button>
                          }
                        />
                      </td>
                    </tr>
                  ) : (
                    anomalyData!.rows.map((row) => (
                      <tr key={row.id}>
                        <td className="mono">{new Date(row.executedAt).toLocaleString()}</td>
                        <td className="mono" style={{ color: 'var(--text-primary)' }}>
                          {row.method} {row.requestName}
                        </td>
                        <td className="mono">{row.durationMs} ms</td>
                        <td className="mono">
                          {row.ttfbMs !== null ? `${row.ttfbMs} ms` : '—'}
                        </td>
                        <td className="mono">{row.sizeBytes} B</td>
                        <td className="mono">
                          {row.anomalyScore !== null ? row.anomalyScore.toFixed(3) : '—'}
                        </td>
                        <td>
                          <span
                            className={`diff-tag ${
                              row.prediction === 'anomalous'
                                ? 'missing'
                                : row.prediction === 'normal'
                                ? 'added'
                                : 'changed'
                            }`}
                          >
                            {row.prediction}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </>
          )}

          {/* TAB 3: SCHEMA INTELLIGENCE */}
          {tab === 'schema' && (
            <>
              <div
                className="surface-panel"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                }}
              >
                <div>
                  <h2 className="surface-panel-title">Schema baseline & comparison</h2>
                  <p className="surface-panel-desc">
                    {schemaData?.baseline
                      ? `Baseline captured ${new Date(
                          schemaData.baseline.capturedAt
                        ).toLocaleString()} (${schemaData.baseline.fieldCount} fields).`
                      : 'No baseline JSON schema captured yet for this endpoint.'}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {schemaData?.latest &&
                    schemaData.baseline &&
                    schemaData.latest.id !== schemaData.baseline.id && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleSetBaseline(schemaData.latest!.id)}
                      >
                        <CheckCircle2 size={13} strokeWidth={1.6} />
                        Promote latest as baseline
                      </button>
                    )}

                  <div className="segmented" role="group" aria-label="Schema diff filter">
                    {(['all', 'removed', 'added', 'changed'] as const).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        className={`segmented-item ${
                          diffFilter === kind ? 'is-active' : ''
                        }`}
                        onClick={() => setDiffFilter(kind)}
                      >
                        {kind}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <table className="data-table">
                <thead>
                  <tr>
                    <th>JSON Path</th>
                    <th>Change</th>
                    <th>Baseline Type</th>
                    <th>Latest Type</th>
                    <th>Breaking</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {!schemaData?.baseline || !schemaData?.latest ? (
                    <tr>
                      <td colSpan={6} style={{ padding: 28 }}>
                        <EmptyState
                          icon={<GitCompare size={16} strokeWidth={1.6} />}
                          title="Awaiting JSON response captures"
                          description="Execute this endpoint with a JSON response to store its baseline schema and compare subsequent captures."
                        />
                      </td>
                    </tr>
                  ) : filteredChanges.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: 28 }}>
                        <EmptyState
                          icon={<CheckCircle2 size={16} strokeWidth={1.6} />}
                          title="No structural differences"
                          description="Latest captured JSON response matches the baseline schema for the selected filter."
                        />
                      </td>
                    </tr>
                  ) : (
                    filteredChanges.map((c, idx) => (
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
                            <span style={{ color: 'var(--tone-danger)' }}>Yes</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>No</span>
                          )}
                        </td>
                        <td>{c.reason}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
