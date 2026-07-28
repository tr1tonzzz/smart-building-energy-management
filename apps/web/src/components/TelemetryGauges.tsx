import React from 'react';

export type LatestTelemetry = {
  timestamp: string;
  temperature: number | null;
  humidity: number | null;
  lux: number | null;
  occupancy: boolean;
  power_w: number;
  is_wasting: boolean;
};

export type EwrData = {
  is_wasting_now: boolean;
  ongoing_wasted_time_minutes: number;
  ongoing_wasted_kwh: number;
  estimated_cost_lost_vnd: number;
};

interface TelemetryGaugesProps {
  roomCode: string;
  telemetry: LatestTelemetry | null;
  ewr: EwrData | null;
}

export const TelemetryGauges: React.FC<TelemetryGaugesProps> = ({ roomCode, telemetry, ewr }) => {
  if (!telemetry) {
    return (
      <div className="telemetry-card">
        <span className="eyebrow">REALTIME SENSORS</span>
        <h2 className="card-title">Phòng {roomCode}</h2>
        <div className="empty-state">Đang chờ thiết bị IoT đẩy dữ liệu telemetry...</div>
      </div>
    );
  }

  const isWasting = ewr?.is_wasting_now || telemetry.is_wasting;

  return (
    <div className="telemetry-card">
      <div className="card-header">
        <div>
          <span className="eyebrow">LIVE SENSORS & TELEMETRY</span>
          <h2 className="card-title">Phòng {roomCode}</h2>
        </div>
        <div className="live-clock-tag">
          <span className="pulse-dot green"></span>
          <span>{new Date(telemetry.timestamp).toLocaleTimeString('vi-VN')}</span>
        </div>
      </div>

      {isWasting && (
        <div className="ewr-alert-banner">
          <div className="alert-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#be123c" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="alert-content">
            <strong>CẢNH BÁO LÃNG PHÍ NĂNG LƯỢNG (EWR ALERT)</strong>
            <p>
              Phòng đang trống nhưng thiết bị tiêu thụ <strong>{telemetry.power_w.toFixed(1)} W</strong> kéo dài{' '}
              <strong>{ewr?.ongoing_wasted_time_minutes ?? 0} phút</strong>. Lượng điện lãng phí dự kiến:{' '}
              <strong>{(ewr?.ongoing_wasted_kwh ?? 0).toFixed(2)} kWh</strong> (Tổn thất ~
              {Math.round(ewr?.estimated_cost_lost_vnd ?? 0).toLocaleString('vi-VN')} đ).
            </p>
          </div>
        </div>
      )}

      <div className="gauges-grid">
        <div className="gauge-box">
          <span className="gauge-label">Công suất Tải</span>
          <div className="gauge-value highlight">
            {telemetry.power_w.toFixed(1)} <small>W</small>
          </div>
          <div className="gauge-bar">
            <div className="gauge-fill power" style={{ width: `${Math.min(100, (telemetry.power_w / 500) * 100)}%` }}></div>
          </div>
        </div>

        <div className="gauge-box">
          <span className="gauge-label">Nhiệt độ Môi trường</span>
          <div className="gauge-value">
            {telemetry.temperature !== null ? telemetry.temperature.toFixed(1) : '--'} <small>°C</small>
          </div>
          <div className="gauge-bar">
            <div
              className="gauge-fill temp"
              style={{ width: `${Math.min(100, Math.max(0, ((telemetry.temperature ?? 20) - 15) * 5))}%` }}
            ></div>
          </div>
        </div>

        <div className="gauge-box">
          <span className="gauge-label">Độ ẩm Không khí</span>
          <div className="gauge-value">
            {telemetry.humidity !== null ? telemetry.humidity.toFixed(1) : '--'} <small>%</small>
          </div>
          <div className="gauge-bar">
            <div className="gauge-fill hum" style={{ width: `${Math.min(100, telemetry.humidity ?? 0)}%` }}></div>
          </div>
        </div>

        <div className="gauge-box">
          <span className="gauge-label">Cường độ Ánh sáng</span>
          <div className="gauge-value">
            {telemetry.lux !== null ? telemetry.lux : '--'} <small>Lux</small>
          </div>
          <div className="gauge-bar">
            <div className="gauge-fill lux" style={{ width: `${Math.min(100, ((telemetry.lux ?? 0) / 1000) * 100)}%` }}></div>
          </div>
        </div>

        <div className="gauge-box full-width">
          <span className="gauge-label">Trạng thái Hiện diện (LD2410 Radar / PIR)</span>
          <div className="occupancy-state-indicator">
            <span className={`state-badge ${telemetry.occupancy ? 'active' : 'idle'}`}>
              {telemetry.occupancy ? 'Phát hiện Người trong phòng' : 'Không có Người (Phòng trống)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
