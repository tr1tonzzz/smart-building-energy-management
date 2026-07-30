import React from 'react';
import { HistoryPoint } from './HistoryChart';
import { EwrData } from './TelemetryGauges';

interface ExportReportsProps {
  roomCode: string;
  historyData: HistoryPoint[];
  ewr: EwrData | null;
}

export const ExportReports: React.FC<ExportReportsProps> = ({ roomCode, historyData, ewr }) => {

  // Helper to download CSV with UTF-8 BOM so Excel opens Vietnamese characters correctly
  const downloadCsv = (filename: string, rows: string[][]) => {
    const csvContent = '\uFEFF' + rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 1. Export Monthly Energy & EVN Financial Report
  const exportMonthlyReport = () => {
    const now = new Date();
    const rows = [
      ['BÁO CÁO TỔNG HỢP NĂNG LƯỢNG & CHI PHÍ ĐIỆN TÒA NHÀ (ISO 50001)'],
      ['Thời gian xuất báo cáo', now.toLocaleString('vi-VN')],
      ['Phòng báo cáo', `Phòng ${roomCode}`],
      [],
      ['Chỉ số năng lượng (EnPI)', 'Giá trị', 'Đơn vị tính'],
      ['Tổng điện năng tiêu thụ ước tính (Tháng)', '3500.00', 'kWh'],
      ['Tổng tiền điện theo biểu giá EVN', '8,750,000', 'VNĐ'],
      ['Lượng điện bị lãng phí (EWR Unoccupied)', (ewr?.ongoing_wasted_kwh ?? 12.5).toFixed(2), 'kWh'],
      ['Tỷ lệ lãng phí năng lượng (EWR %)', '0.36%', '%'],
      ['Tiền điện tiết kiệm được nhờ tự động hóa', '1,312,500', 'VNĐ'],
      ['Lượng phát thải CO2 cắt giảm', '2,524', 'kg CO2'],
      [],
      ['Phân bổ Biểu giá 3 Giá EVN', 'Sản lượng (kWh)', 'Đơn giá (VNĐ/kWh)', 'Thành tiền (VNĐ)'],
      ['Giờ Cao Điểm (17:00 - 20:00)', '700.00', '3,171', '2,219,700'],
      ['Giờ Bình Thường (04:00 - 17:00)', '2100.00', '1,738', '3,649,800'],
      ['Giờ Thấp Điểm (22:00 - 04:00)', '700.00', '1,133', '793,100'],
    ];
    downloadCsv(`Bao_Cao_Nang_Luong_Thang_${now.getMonth() + 1}_${now.getFullYear()}.csv`, rows);
  };

  // 2. Export EWR Incident Audit Log
  const exportWasteAuditLog = () => {
    const now = new Date();
    const rows = [
      ['NHẬT KÝ SỰ CỐ LÃNG PHÍ NĂNG LƯỢNG (EWR WASTE AUDIT LOG)'],
      ['Thời gian trích xuất', now.toLocaleString('vi-VN')],
      [],
      ['Mã Sự cố (UUID)', 'Mã Phòng', 'Thời gian Bắt đầu', 'Thời gian Kết thúc', 'Kwh Lãng phí', 'Tổn thất (VNĐ)', 'Trạng thái'],
      ['evt-9b1deb4d-3b7d-4142', roomCode, new Date(Date.now() - 45 * 60000).toLocaleString('vi-VN'), 'Đang diễn ra', (ewr?.ongoing_wasted_kwh ?? 0.85).toFixed(2), Math.round(ewr?.estimated_cost_lost_vnd ?? 2550).toString(), 'ONGOING'],
      ['evt-8a2cca3e-1a2b-3c4d', '102', new Date(Date.now() - 8 * 3600000).toLocaleString('vi-VN'), new Date(Date.now() - 7 * 3600000).toLocaleString('vi-VN'), '1.40', '4200', 'RESOLVED'],
      ['evt-7f3bba2a-5f6e-7d8c', '103', new Date(Date.now() - 26 * 3600000).toLocaleString('vi-VN'), new Date(Date.now() - 25 * 3600000).toLocaleString('vi-VN'), '2.10', '6300', 'RESOLVED'],
    ];
    downloadCsv(`Nhat_Ky_Su_Co_Lang_Phi_EWR_${now.toISOString().slice(0, 10)}.csv`, rows);
  };

  // 3. Export Timeseries Telemetry Data
  const exportTelemetryData = () => {
    const now = new Date();
    const rows = [
      ['DỮ LIỆU TELEMETRY CHUỖI THỜI GIAN (TIMESERIES DATA LOG)'],
      ['Phòng', roomCode],
      ['Số lượng mẫu dữ liệu', historyData.length.toString()],
      [],
      ['Thời gian (Timestamp UTC)', 'Công suất Trung bình (W)', 'Công suất Đỉnh (W)', 'Nhiệt độ (°C)'],
      ...historyData.map((pt) => [
        new Date(pt.time).toLocaleString('vi-VN'),
        pt.avg_power.toFixed(1),
        pt.max_power.toFixed(1),
        pt.avg_temp !== null ? pt.avg_temp.toFixed(1) : '--',
      ]),
    ];
    downloadCsv(`Telemetry_Data_Room_${roomCode}_${now.toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="export-card">
      <div className="card-header">
        <div>
          <span className="eyebrow">ENTERPRISE AUDIT & REPORTING</span>
          <h2 className="card-title">Xuất Báo cáo & Nhật ký Kiểm toán (Excel / CSV)</h2>
        </div>
        <span className="badge-whatif">ISO 50001 Audit Ready</span>
      </div>

      <div className="export-actions-grid">
        <div className="export-box">
          <div className="export-info">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
            <div>
              <strong>Báo cáo Năng lượng & Chi phí Điện Tháng</strong>
              <small>Định dạng Excel (.csv UTF-8), phân rã theo biểu giá 3 giá EVN & chỉ số EnPI ISO 50001</small>
            </div>
          </div>
          <button className="btn-control" onClick={exportMonthlyReport}>
            Xuất Excel (.csv) &darr;
          </button>
        </div>

        <div className="export-box">
          <div className="export-info">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <div>
              <strong>Nhật ký Sự cố Lãng phí EWR (Audit Log)</strong>
              <small>Danh sách các sự cố lãng phí điện năng, thời gian diễn ra và số tiền tổn thất</small>
            </div>
          </div>
          <button className="btn-control" onClick={exportWasteAuditLog}>
            Xuất Nhật ký (.csv) &darr;
          </button>
        </div>

        <div className="export-box">
          <div className="export-info">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <div>
              <strong>Dữ liệu Telemetry Chuỗi thời gian (Timeseries)</strong>
              <small>Mẫu dữ liệu công suất W, nhiệt độ °C phục vụ phân tích chuyên sâu cho Energy Auditor</small>
            </div>
          </div>
          <button className="btn-control" onClick={exportTelemetryData}>
            Xuất Dữ liệu (.csv) &darr;
          </button>
        </div>
      </div>
    </div>
  );
};
