import React, { useState } from 'react';

export type HistoryPoint = {
  time: string;
  avg_temp: number | null;
  avg_power: number;
  max_power: number;
};

interface HistoryChartProps {
  data: HistoryPoint[];
  range: string;
  onRangeChange: (newRange: '1h' | '24h' | '7d' | '30d') => void;
  loading: boolean;
}

export const HistoryChart: React.FC<HistoryChartProps> = ({ data, range, onRangeChange, loading }) => {
  const [hoverPoint, setHoverPoint] = useState<HistoryPoint | null>(null);

  // SVG dimensions
  const width = 640;
  const height = 220;
  const padding = { top: 20, right: 20, bottom: 35, left: 45 };

  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxPower = Math.max(10, ...data.map((d) => d.max_power || d.avg_power || 0)) * 1.1;

  const points = data.map((d, index) => {
    const x = padding.left + (index / Math.max(1, data.length - 1)) * chartWidth;
    const y = padding.top + chartHeight - ((d.avg_power || 0) / maxPower) * chartHeight;
    return { x, y, data: d };
  });

  const pathD =
    points.length > 0
      ? `M ${points[0].x} ${points[0].y} ` + points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ')
      : '';

  const areaD =
    points.length > 0
      ? `${pathD} L ${points[points.length - 1].x} ${height - padding.bottom} L ${points[0].x} ${height - padding.bottom} Z`
      : '';

  return (
    <div className="chart-card">
      <div className="card-header">
        <div>
          <span className="eyebrow">TIMESERIES ANALYTICS</span>
          <h2 className="card-title">Biểu đồ Lịch sử Tiêu thụ Điện</h2>
        </div>
        <div className="range-picker">
          {(['1h', '24h', '7d', '30d'] as const).map((r) => (
            <button key={r} className={`btn-range ${range === r ? 'active' : ''}`} onClick={() => onRangeChange(r)}>
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-container">
        {loading ? (
          <div className="chart-loading">Đang tải dữ liệu biểu đồ...</div>
        ) : points.length === 0 ? (
          <div className="empty-state">Chưa có dữ liệu lịch sử trong khoảng thời gian này.</div>
        ) : (
          <div className="svg-wrapper">
            <svg viewBox={`0 0 ${width} ${height}`} className="history-svg">
              <defs>
                <linearGradient id="powerGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#09090b" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="#09090b" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padding.top + chartHeight * (1 - ratio);
                const val = (maxPower * ratio).toFixed(0);
                return (
                  <g key={ratio}>
                    <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#e4e4e7" strokeDasharray="3 3" />
                    <text x={padding.left - 8} y={y + 4} fill="#71717a" fontSize="10" textAnchor="end">
                      {val}W
                    </text>
                  </g>
                );
              })}

              {/* Area & Line */}
              <path d={areaD} fill="url(#powerGradient)" />
              <path d={pathD} fill="none" stroke="#09090b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />

              {/* Data points */}
              {points.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r="3"
                  fill="#ffffff"
                  stroke="#09090b"
                  strokeWidth="1.5"
                  className="chart-point"
                  onMouseEnter={() => setHoverPoint(p.data)}
                />
              ))}
            </svg>

            {hoverPoint && (
              <div className="chart-tooltip">
                <strong>{new Date(hoverPoint.time).toLocaleString('vi-VN')}</strong>
                <div>Công suất TB: {hoverPoint.avg_power.toFixed(1)} W</div>
                <div>Đỉnh: {hoverPoint.max_power.toFixed(1)} W</div>
                {hoverPoint.avg_temp !== null && <div>Nhiệt độ: {hoverPoint.avg_temp.toFixed(1)} °C</div>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
