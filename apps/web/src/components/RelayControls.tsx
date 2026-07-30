import React from 'react';

interface RelayControlsProps {
  roomCode: string;
  loading: boolean;
  onControl: (deviceType: 'HVAC' | 'LIGHT', action: 'ON' | 'OFF') => void;
}

export const RelayControls: React.FC<RelayControlsProps> = ({ roomCode, loading, onControl }) => {
  return (
    <div className="controls-card">
      <div className="card-header">
        <div>
          <span className="eyebrow">CLOSED-LOOP ACTUATORS</span>
          <h2 className="card-title">Điều khiển Relay (Phòng {roomCode})</h2>
        </div>
      </div>

      <div className="actuators-grid">
        <div className="actuator-item">
          <div className="actuator-info">
            <div className="actuator-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M4.93 19.07l14.14-14.14" />
              </svg>
            </div>
            <div>
              <strong>Rơ-le 1: Máy lạnh (HVAC)</strong>
              <small>Chân GPIO 25 (ESP32)</small>
            </div>
          </div>
          <div className="btn-group">
            <button className="btn-control btn-off" disabled={loading} onClick={() => onControl('HVAC', 'OFF')}>
              Tắt HVAC
            </button>
            <button className="btn-control btn-on" disabled={loading} onClick={() => onControl('HVAC', 'ON')}>
              Bật HVAC
            </button>
          </div>
        </div>

        <div className="actuator-item">
          <div className="actuator-info">
            <div className="actuator-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 18h6M10 22h4M15.09 14A6 6 0 0 0 18 9 6 6 0 0 0 6 9a6 6 0 0 0 2.91 5" />
              </svg>
            </div>
            <div>
              <strong>Rơ-le 2: Hệ thống Đèn (LIGHT)</strong>
              <small>Chân GPIO 33 (ESP32)</small>
            </div>
          </div>
          <div className="btn-group">
            <button className="btn-control btn-off" disabled={loading} onClick={() => onControl('LIGHT', 'OFF')}>
              Tắt Đèn
            </button>
            <button className="btn-control btn-on" disabled={loading} onClick={() => onControl('LIGHT', 'ON')}>
              Bật Đèn
            </button>
          </div>
        </div>
      </div>

      <div className="control-notice">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>Lệnh truyền qua MQTT Downlink QoS 1. Chỉ hoàn tất khi ESP32 hồi đáp ACK có command_id.</span>
      </div>
    </div>
  );
};
