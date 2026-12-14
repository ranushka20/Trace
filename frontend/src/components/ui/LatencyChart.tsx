import { useState } from 'react';

export interface LatencyPoint {
  id: string;
  label: string;
  durationMs: number;
  success: boolean;
  isAnomaly?: boolean;
  timestamp: string;
}

interface LatencyChartProps {
  points: LatencyPoint[];
  height?: number;
  emptyMessage?: string;
}

export function LatencyChart({
  points,
  height = 170,
  emptyMessage = 'Execute at least 2 requests to plot latency trends.',
}: LatencyChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (points.length < 2) {
    return (
      <div className="chart-empty">
        <span>{emptyMessage}</span>
      </div>
    );
  }

  const width = 680;
  const padLeft = 44;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 22;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const values = points.map((p) => p.durationMs);
  const maxVal = Math.max(...values, 10);
  const minVal = Math.min(...values, 0);
  const span = Math.max(maxVal - minVal, 1);

  const coords = points.map((pt, index) => {
    const x =
      padLeft +
      (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW);
    const y = padTop + innerH - ((pt.durationMs - minVal) / span) * innerH;
    return { ...pt, x, y };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath = `M ${coords[0].x.toFixed(1)},${(padTop + innerH).toFixed(1)} L ${coords
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' L ')} L ${coords[coords.length - 1].x.toFixed(1)},${(
    padTop + innerH
  ).toFixed(1)} Z`;

  const midVal = Math.round(minVal + span / 2);
  const hovered = coords.find((c) => c.id === hoveredId) ?? coords[coords.length - 1];

  return (
    <div className="latency-chart-wrap">
      <div className="latency-chart-meta">
        <span className="mono">
          {hovered.label} · <strong>{hovered.durationMs} ms</strong>
          {hovered.isAnomaly ? (
            <span style={{ color: 'var(--tone-danger)', marginLeft: 8 }}>ANOMALOUS</span>
          ) : !hovered.success ? (
            <span style={{ color: 'var(--tone-warn)', marginLeft: 8 }}>FAILED</span>
          ) : null}
        </span>
        <span className="mono" style={{ color: 'var(--text-muted)' }}>
          {new Date(hovered.timestamp).toLocaleTimeString()}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="latency-svg"
        role="img"
        aria-label="API latency trend chart"
      >
        {/* Horizontal Gridlines */}
        {[0, 0.5, 1].map((ratio) => {
          const y = padTop + innerH * ratio;
          const labelVal =
            ratio === 0 ? maxVal : ratio === 0.5 ? midVal : Math.round(minVal);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="2 3"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="chart-axis-text"
              >
                {labelVal}ms
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="rgba(236, 238, 242, 0.05)" />
        <polyline
          fill="none"
          stroke="rgba(236, 238, 242, 0.72)"
          strokeWidth="1.5"
          points={polyline}
        />

        {coords.map((pt) => {
          const fill = pt.isAnomaly
            ? 'var(--tone-danger)'
            : !pt.success
            ? 'var(--tone-warn)'
            : 'var(--text-primary)';
          const radius = pt.isAnomaly || hoveredId === pt.id ? 4 : 2.6;
          return (
            <circle
              key={pt.id}
              cx={pt.x}
              cy={pt.y}
              r={radius}
              fill={fill}
              stroke="var(--bg-surface)"
              strokeWidth="1.2"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredId(pt.id)}
            />
          );
        })}
      </svg>
    </div>
  );
}

