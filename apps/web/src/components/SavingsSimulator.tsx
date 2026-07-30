import React, { useState } from 'react';

export const SavingsSimulator: React.FC = () => {
  const [hvacOffset, setHvacOffset] = useState<number>(2); // +1°C to +3°C
  const [standbyDelay, setStandbyDelay] = useState<number>(10); // 5m to 15m

  // Base monthly building metrics
  const baseMonthlyKwh = 3500; // estimated base kWh for building
  const evnAveragePrice = 2500; // VNĐ / kWh

  // Formulas per SRS FR-05
  // HVAC setpoint offset: +1°C reduces HVAC energy by 4.5%
  const hvacSavingsPct = hvacOffset * 4.5;
  // Delay timer optimization: reducing standby waste (approx 1.2% per 2 min reduction)
  const delaySavingsPct = Math.max(0, (15 - standbyDelay) * 0.6);

  const totalSavingsPct = hvacSavingsPct + delaySavingsPct;
  const savedKwhMonthly = Math.round(baseMonthlyKwh * (totalSavingsPct / 100));
  const savedVndMonthly = Math.round(savedKwhMonthly * evnAveragePrice);
  const co2SavedKg = Math.round(savedKwhMonthly * 0.7212); // standard CO2 factor for VN grid

  return (
    <div className="simulator-card">
      <div className="card-header">
        <div>
          <span className="eyebrow">BUDGET OPTIMIZER (FR-05)</span>
          <h2 className="card-title">Mô phỏng Tiết kiệm & Tối ưu Ngân sách</h2>
        </div>
        <span className="badge-whatif">What-If Analytics</span>
      </div>

      <div className="simulator-body">
        <div className="controls-column">
          <div className="slider-group">
            <div className="slider-label">
              <span>Điều chỉnh Nhiệt độ Setpoint Điều hòa (HVAC):</span>
              <strong className="accent-val">+{hvacOffset} °C</strong>
            </div>
            <input
              type="range"
              min="1"
              max="3"
              step="1"
              value={hvacOffset}
              onChange={(e) => setHvacOffset(Number(e.target.value))}
              className="styled-slider"
            />
            <small className="slider-hint">
              Mỗi +1°C setpoint ước tính giảm 4.5% công suất máy lạnh không làm ảnh hưởng đến độ thoải mái.
            </small>
          </div>

          <div className="slider-group">
            <div className="slider-label">
              <span>Thời gian trễ Tự động Ngắt khi Phòng trống:</span>
              <strong className="accent-val">{standbyDelay} phút</strong>
            </div>
            <input
              type="range"
              min="5"
              max="15"
              step="1"
              value={standbyDelay}
              onChange={(e) => setStandbyDelay(Number(e.target.value))}
              className="styled-slider"
            />
            <small className="slider-hint">Tự động ngắt Rơ-le đèn và HVAC khi phòng không có người sau thời gian đặt.</small>
          </div>
        </div>

        <div className="results-column">
          <div className="sim-result-box highlight">
            <span className="sim-label">Tiết kiệm Ước tính Tháng</span>
            <div className="sim-value">{savedVndMonthly.toLocaleString('vi-VN')} đ</div>
            <span className="sim-sub">Giảm ~{totalSavingsPct.toFixed(1)}% tổng chi phí điện</span>
          </div>

          <div className="sim-stats-grid">
            <div className="sim-mini-stat">
              <span className="mini-label">Điện năng Cắt giảm</span>
              <span className="mini-val">{savedKwhMonthly.toLocaleString('vi-VN')} kWh</span>
            </div>
            <div className="sim-mini-stat">
              <span className="mini-label">Cắt giảm Phát thải</span>
              <span className="mini-val">{co2SavedKg.toLocaleString('vi-VN')} kg CO₂</span>
            </div>
          </div>
        </div>
      </div>

      <div className="evn-tariff-breakdown">
        <span className="breakdown-title">Bảng Quy đổi Biểu giá Điện EVN 3 Giá</span>
        <div className="tariff-grid">
          <div className="tariff-box peak">
            <span className="t-name">Giờ Cao Điểm (17:00 - 20:00)</span>
            <span className="t-price">3,171 đ / kWh</span>
            <small>Ưu tiên cắt giảm thiết bị không thiết yếu</small>
          </div>
          <div className="tariff-box normal">
            <span className="t-name">Giờ Bình Thường (04:00 - 17:00)</span>
            <span className="t-price">1,738 đ / kWh</span>
            <small>Tối ưu hóa setpoint & hiện diện</small>
          </div>
          <div className="tariff-box offpeak">
            <span className="t-name">Giờ Thấp Điểm (22:00 - 04:00)</span>
            <span className="t-price">1,133 đ / kWh</span>
            <small>Khung giờ vận hành tải phụ</small>
          </div>
        </div>
      </div>
    </div>
  );
};
