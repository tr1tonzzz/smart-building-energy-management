import React, { useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header';
import { MetricCard } from './components/MetricCard';
import { FloorplanMap, RoomData } from './components/FloorplanMap';
import { TelemetryGauges, LatestTelemetry, EwrData } from './components/TelemetryGauges';
import { HistoryChart, HistoryPoint } from './components/HistoryChart';
import { SavingsSimulator } from './components/SavingsSimulator';
import { RelayControls } from './components/RelayControls';
import { OverviewSummary } from './components/OverviewSummary';
import { ExportReports } from './components/ExportReports';
import { RoomSwitcher } from './components/RoomSwitcher';
import { DeviceManagement } from './components/DeviceManagement';

const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

async function api<T>(path: string, token: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      ...options?.headers,
    },
  });
  const body = (await response.json()) as { data?: T; message?: string };
  if (!response.ok) throw new Error(body.message ?? 'Yêu cầu API thất bại.');
  return body.data as T;
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('sbems_token') ?? '');
  const [email, setEmail] = useState('admin@sbems.local');
  const [password, setPassword] = useState('change-me-now');
  const [rooms, setRooms] = useState<RoomData[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'floorplan' | 'telemetry' | 'analytics' | 'devices'>('overview');

  const [latest, setLatest] = useState<LatestTelemetry | null>(null);
  const [ewr, setEwr] = useState<EwrData | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [chartRange, setChartRange] = useState<'1h' | '24h' | '7d' | '30d'>('24h');
  const [chartLoading, setChartLoading] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadRooms = useCallback(async () => {
    const result = await api<RoomData[]>('/api/v1/rooms', token);
    setRooms(result);
    setSelectedRoomId((current) => current ?? result[0]?.id ?? null);
  }, [token]);

  const loadSelectedRoom = useCallback(async () => {
    if (!selectedRoomId) return;
    const [currentLatest, currentEwr] = await Promise.all([
      api<LatestTelemetry>(`/api/v1/rooms/${selectedRoomId}/telemetry/latest`, token),
      api<EwrData>(`/api/v1/analytics/ewr/rooms/${selectedRoomId}/current`, token),
    ]);
    setLatest(currentLatest);
    setEwr(currentEwr);
  }, [selectedRoomId, token]);

  const loadHistory = useCallback(async () => {
    if (!selectedRoomId) return;
    setChartLoading(true);
    try {
      const data = await api<HistoryPoint[]>(`/api/v1/rooms/${selectedRoomId}/telemetry/history?range=${chartRange}`, token);
      setHistory(data);
    } catch {
      setHistory([]);
    } finally {
      setChartLoading(false);
    }
  }, [selectedRoomId, token, chartRange]);

  useEffect(() => {
    if (token) void loadRooms().catch((reason: Error) => setError(reason.message));
  }, [token, loadRooms]);

  useEffect(() => {
    if (!token || !selectedRoomId) return;
    void loadSelectedRoom().catch((reason: Error) => setError(reason.message));
    void loadHistory();

    const timer = window.setInterval(() => void loadSelectedRoom().catch(() => undefined), 5_000);
    return () => window.clearInterval(timer);
  }, [token, selectedRoomId, loadSelectedRoom, loadHistory]);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${apiBaseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = (await response.json()) as { data?: { access_token: string }; message?: string };
      if (!response.ok || !body.data) throw new Error(body.message ?? 'Không thể đăng nhập.');
      localStorage.setItem('sbems_token', body.data.access_token);
      setToken(body.data.access_token);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể đăng nhập.');
    } finally {
      setLoading(false);
    }
  }

  async function control(deviceType: 'HVAC' | 'LIGHT', action: 'ON' | 'OFF') {
    if (!selectedRoomId) return;
    setLoading(true);
    setError('');
    try {
      await api(`/api/v1/rooms/${selectedRoomId}/control`, token, {
        method: 'POST',
        body: JSON.stringify({ device_type: deviceType, action }),
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không gửi được lệnh.');
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <main className="login-screen">
        <div className="login-card">
          <div className="login-header">
            <span className="logo-badge">SBEMS v1.0</span>
            <h1>Đăng nhập Quản trị</h1>
          </div>
          <form className="login-form" onSubmit={login}>
            <div className="form-field">
              <label>Email Quản trị</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="form-field">
              <label>Mật khẩu</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <div className="error-banner">{error}</div>}
            <button className="btn-login" disabled={loading}>
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập Dashboard'}
            </button>
            <p className="login-hint">Tài khoản seed mặc định: admin@sbems.local / change-me-now</p>
          </form>
        </div>
      </main>
    );
  }

  const selectedRoom = rooms.find((room) => room.id === selectedRoomId);
  const totalPowerWatts = rooms.reduce((sum, room) => sum + (room.powerWatts ?? 0), 0);
  const totalWastingRooms = rooms.filter((r) => r.isWasting).length;

  const estimatedCo2Kg = ((totalPowerWatts * 24 * 30) / 1000) * 0.7212;

  return (
    <main className="app-container">
      <Header userEmail={email} onLogout={() => { localStorage.removeItem('sbems_token'); setToken(''); }} />

      {error && <div className="error-banner" style={{ marginBottom: '20px' }}>{error}</div>}

      {/* Navigation Tab Bar */}
      <nav className="tab-navigation-bar">
        <button className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
          </svg>
          <span>Tổng quan (Overview)</span>
        </button>
        <button className={`tab-btn ${activeTab === 'floorplan' ? 'active' : ''}`} onClick={() => setActiveTab('floorplan')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="4" y="2" width="16" height="20" rx="2" />
            <path d="M9 22v-4h6v4" />
            <path d="M8 6h.01M16 6h.01M8 10h.01M16 10h.01M8 14h.01M16 14h.01" />
          </svg>
          <span>Sơ đồ Mặt bằng 2D</span>
        </button>
        <button className={`tab-btn ${activeTab === 'telemetry' ? 'active' : ''}`} onClick={() => setActiveTab('telemetry')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
          <span>Telemetry & Điều khiển</span>
        </button>
        <button className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => setActiveTab('analytics')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
          </svg>
          <span>Lịch sử & Mô phỏng Ngân sách</span>
        </button>
        <button className={`tab-btn ${activeTab === 'devices' ? 'active' : ''}`} onClick={() => setActiveTab('devices')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
          </svg>
          <span>Quản lý Thiết bị & Phòng</span>
        </button>
      </nav>

      {/* Top Metrics Banner */}
      <section className="metrics-grid">
        <MetricCard
          title="Tổng Công suất Tải"
          value={`${(totalPowerWatts / 1000).toFixed(2)} kW`}
          subtext={`${totalPowerWatts.toFixed(0)} Watts`}
          icon="power"
          status="normal"
        />
        <MetricCard
          title="Phòng Giám sát"
          value={`${rooms.length} Phòng`}
          subtext="IoT Mesh Sensor Nodes Active"
          icon="building"
          status="normal"
        />
        <MetricCard
          title="Sự cố Lãng phí (EWR)"
          value={totalWastingRooms > 0 ? `${totalWastingRooms} Phòng lãng phí` : 'Bình thường'}
          subtext={ewr?.is_wasting_now ? `Phòng ${selectedRoom?.roomCode} đang lãng phí` : 'Không có cảnh báo'}
          icon="alert"
          status={totalWastingRooms > 0 ? 'danger' : 'normal'}
        />
        <MetricCard
          title="Chi phí Lãng phí Dự kiến"
          value={`${Math.round(ewr?.estimated_cost_lost_vnd ?? 0).toLocaleString('vi-VN')} đ`}
          subtext="Tổn thất trực tiếp thời gian qua"
          icon="cost"
          status={ewr?.is_wasting_now ? 'warning' : 'normal'}
        />
        <MetricCard
          title="Phát thải CO₂ Mô phỏng"
          value={`${Math.round(estimatedCo2Kg).toLocaleString('vi-VN')} kg`}
          subtext="Quy đổi năng lượng tiêu thụ"
          icon="co2"
          status="normal"
        />
      </section>

      {/* Universal Quick Room Switcher (Active on non-overview & non-devices tabs) */}
      {activeTab !== 'overview' && activeTab !== 'devices' && (
        <RoomSwitcher rooms={rooms} selectedRoomId={selectedRoomId} onSelectRoom={setSelectedRoomId} />
      )}

      {/* Clean Tab Separated Views */}
      {activeTab === 'overview' && (
        <OverviewSummary
          rooms={rooms}
          selectedRoom={selectedRoom}
          ewr={ewr}
          totalPowerWatts={totalPowerWatts}
          onNavigateTab={setActiveTab}
        />
      )}

      {activeTab === 'floorplan' && (
        <FloorplanMap rooms={rooms} selectedRoomId={selectedRoomId} onSelectRoom={setSelectedRoomId} />
      )}

      {activeTab === 'telemetry' && (
        <section className="section-grid">
          <TelemetryGauges roomCode={selectedRoom?.roomCode ?? '--'} telemetry={latest} ewr={ewr} />
          <RelayControls roomCode={selectedRoom?.roomCode ?? '--'} loading={loading} onControl={control} />
        </section>
      )}

      {activeTab === 'analytics' && (
        <>
          <ExportReports roomCode={selectedRoom?.roomCode ?? '101'} historyData={history} ewr={ewr} />
          <HistoryChart data={history} range={chartRange} onRangeChange={setChartRange} loading={chartLoading} />
          <SavingsSimulator />
        </>
      )}

      {activeTab === 'devices' && (
        <DeviceManagement rooms={rooms} token={token} apiBaseUrl={apiBaseUrl} onRefreshRooms={loadRooms} />
      )}
    </main>
  );
}
