import React from 'react';
import { RoomData } from './FloorplanMap';
import { EwrData } from './TelemetryGauges';

interface OverviewSummaryProps {
  rooms: RoomData[];
  selectedRoom: RoomData | undefined;
  ewr: EwrData | null;
  totalPowerWatts: number;
  onNavigateTab: (tab: 'overview' | 'floorplan' | 'telemetry' | 'analytics' | 'devices') => void;
}

export const OverviewSummary: React.FC<OverviewSummaryProps> = ({
  rooms,
  selectedRoom,
  ewr,
  totalPowerWatts,
  onNavigateTab,
}) => {
  const optimalCount = rooms.filter((r) => r.occupancy && !r.isWasting).length;
  const idleCount = rooms.filter((r) => !r.occupancy && !r.isWasting).length;
  const wasteCount = rooms.filter((r) => r.isWasting).length;
  const totalCount = Math.max(1, rooms.length);

  const optimalPct = Math.round((optimalCount / totalCount) * 100);
  const idlePct = Math.round((idleCount / totalCount) * 100);
  const wastePct = Math.round((wasteCount / totalCount) * 100);

  // Load distribution estimation (HVAC ~65%, Lighting ~25%, Sockets ~10%)
  const hvacWatts = totalPowerWatts * 0.65;
  const lightingWatts = totalPowerWatts * 0.25;
  const socketsWatts = totalPowerWatts * 0.1;

  return (
    <div className="overview-summary-grid">
      {/* Widget A: System Status & Primary Alert */}
      <div className="overview-card highlight-card">
        <div className="card-header-compact">
          <span className="eyebrow">SYSTEM STATUS</span>
          <h3>Trạng thái Vận hành Tòa nhà</h3>
        </div>
        {wasteCount > 0 ? (
          <div className="status-alert-box waste">
            <div className="alert-badge-dot"></div>
            <div>
              <strong>Cảnh báo: Có {wasteCount} phòng đang lãng phí điện (EWR Alert)</strong>
              <p>
                Phòng {selectedRoom?.roomCode ?? 'được chọn'} lãng phí kéo dài ~{ewr?.ongoing_wasted_time_minutes ?? 0} phút.
              </p>
            </div>
            <button className="btn-action-link" onClick={() => onNavigateTab('telemetry')}>
              Xử lý ngay &rarr;
            </button>
          </div>
        ) : (
          <div className="status-alert-box optimal">
            <div className="alert-badge-dot green"></div>
            <div>
              <strong>Hệ thống Vận hành Tối ưu</strong>
              <p>Tất cả {rooms.length} phòng đều ở trạng thái an toàn, không có sự cố lãng phí điện năng.</p>
            </div>
          </div>
        )}
      </div>

      {/* Widget B: Room Status Breakdown */}
      <div className="overview-card">
        <div className="card-header-compact">
          <span className="eyebrow">ROOM DISTRIBUTION</span>
          <h3>Phân bổ Trạng thái Phòng ({rooms.length} Phòng)</h3>
        </div>
        <div className="progress-stacked-bar">
          <div className="bar-seg optimal" style={{ width: `${optimalPct}%` }} title={`Có người: ${optimalCount}`}></div>
          <div className="bar-seg idle" style={{ width: `${idlePct}%` }} title={`Trống: ${idleCount}`}></div>
          <div className="bar-seg waste" style={{ width: `${wastePct}%` }} title={`Lãng phí: ${wasteCount}`}></div>
        </div>
        <div className="stat-legend-list">
          <div className="legend-row">
            <div className="legend-label-group">
              <span className="dot-icon optimal"></span>
              <span>Tối ưu (Có người)</span>
            </div>
            <strong>{optimalCount} phòng ({optimalPct}%)</strong>
          </div>
          <div className="legend-row">
            <div className="legend-label-group">
              <span className="dot-icon idle"></span>
              <span>Trống / An toàn</span>
            </div>
            <strong>{idleCount} phòng ({idlePct}%)</strong>
          </div>
          <div className="legend-row">
            <div className="legend-label-group">
              <span className="dot-icon waste"></span>
              <span>Cảnh báo Lãng phí</span>
            </div>
            <strong>{wasteCount} phòng ({wastePct}%)</strong>
          </div>
        </div>
        <button className="btn-link-full" onClick={() => onNavigateTab('floorplan')}>
          Xem chi tiết Mặt bằng 2D &rarr;
        </button>
      </div>

      {/* Widget C: Load Breakdown Estimation */}
      <div className="overview-card">
        <div className="card-header-compact">
          <span className="eyebrow">LOAD SEGMENTATION</span>
          <h3>Phân bổ Công suất Phụ tải</h3>
        </div>
        <div className="load-rows-list">
          <div className="load-item">
            <div className="load-info">
              <div className="legend-label-group">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M4.93 19.07l14.14-14.14" />
                </svg>
                <span>Máy lạnh & Thông gió (HVAC)</span>
              </div>
              <strong>{(hvacWatts / 1000).toFixed(2)} kW (65%)</strong>
            </div>
            <div className="mini-bar-bg">
              <div className="mini-bar-fill" style={{ width: '65%' }}></div>
            </div>
          </div>

          <div className="load-item">
            <div className="load-info">
              <div className="legend-label-group">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 18h6M10 22h4M15.09 14A6 6 0 0 0 18 9 6 6 0 0 0 6 9a6 6 0 0 0 2.91 5" />
                </svg>
                <span>Chiếu sáng (Lighting)</span>
              </div>
              <strong>{(lightingWatts / 1000).toFixed(2)} kW (25%)</strong>
            </div>
            <div className="mini-bar-bg">
              <div className="mini-bar-fill" style={{ width: '25%' }}></div>
            </div>
          </div>

          <div className="load-item">
            <div className="load-info">
              <div className="legend-label-group">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v10m-6 0a6 6 0 0 0 12 0" />
                </svg>
                <span>Ổ cắm & Thiết bị văn phòng</span>
              </div>
              <strong>{(socketsWatts / 1000).toFixed(2)} kW (10%)</strong>
            </div>
            <div className="mini-bar-bg">
              <div className="mini-bar-fill" style={{ width: '10%' }}></div>
            </div>
          </div>
        </div>
        <button className="btn-link-full" onClick={() => onNavigateTab('analytics')}>
          Xem Phân tích & Mô phỏng Tiết kiệm &rarr;
        </button>
      </div>
    </div>
  );
};
