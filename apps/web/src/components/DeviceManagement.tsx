import React, { useState, useEffect } from 'react';
import { RoomData } from './FloorplanMap';

export type DeviceInfo = {
  mac_address: string;
  room_id: number;
  room_code: string;
  floor_number: number;
  device_type: string;
  current_status: string;
  last_seen: string | null;
};

interface DeviceManagementProps {
  rooms: RoomData[];
  token: string;
  apiBaseUrl: string;
  onRefreshRooms: () => void;
}

export const DeviceManagement: React.FC<DeviceManagementProps> = ({ rooms, token, apiBaseUrl, onRefreshRooms }) => {
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Form states for Room creation
  const [newRoomCode, setNewRoomCode] = useState('');
  const [newFloorNum, setNewFloorNum] = useState(1);
  const [newAreaM2, setNewAreaM2] = useState(35);

  // Form states for Device Binding
  const [newMacAddress, setNewMacAddress] = useState('');
  const [targetRoomId, setTargetRoomId] = useState<number>(rooms[0]?.id ?? 1);
  const [deviceType, setDeviceType] = useState('ESP32_NODE_GATEWAY');

  const fetchDevices = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/devices`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.status === 'success') {
        setDevices(data.data);
      }
    } catch {
      setMessage('Không thể tải danh sách thiết bị.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDevices();
  }, []);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomCode) return;
    setMessage('');
    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/rooms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          room_code: newRoomCode,
          floor_number: newFloorNum,
          area_m2: newAreaM2,
        }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setMessage(`Đã tạo thành công Phòng ${newRoomCode} (Tầng ${newFloorNum})!`);
        setNewRoomCode('');
        onRefreshRooms();
      } else {
        setMessage(data.message ?? 'Lỗi khi tạo phòng mới.');
      }
    } catch {
      setMessage('Lỗi kết nối máy chủ.');
    }
  };

  const handleBindDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMacAddress || !targetRoomId) return;
    setMessage('');
    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/devices`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mac_address: newMacAddress.toUpperCase(),
          room_id: targetRoomId,
          device_type: deviceType,
        }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setMessage(`Đã ánh xạ thành công thiết bị ${newMacAddress.toUpperCase()} vào Phòng!`);
        setNewMacAddress('');
        void fetchDevices();
      } else {
        setMessage(data.message ?? 'Lỗi khi gán thiết bị.');
      }
    } catch {
      setMessage('Lỗi kết nối máy chủ.');
    }
  };

  return (
    <div className="device-mgmt-grid">
      {message && <div className="info-message-banner">{message}</div>}

      {/* Box 1: Create New Room */}
      <div className="overview-card">
        <div className="card-header-compact">
          <span className="eyebrow">FACILITY CREATION</span>
          <h3>Thêm Phòng & Tầng Mới</h3>
        </div>
        <form className="admin-form" onSubmit={handleCreateRoom}>
          <div className="form-field">
            <label>Mã Phòng (ví dụ: 104, 202)</label>
            <input
              type="text"
              placeholder="VD: 301"
              value={newRoomCode}
              onChange={(e) => setNewRoomCode(e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <div className="form-field">
              <label>Số Tầng</label>
              <input
                type="number"
                min="1"
                max="20"
                value={newFloorNum}
                onChange={(e) => setNewFloorNum(Number(e.target.value))}
                required
              />
            </div>
            <div className="form-field">
              <label>Diện tích ($m^2$)</label>
              <input
                type="number"
                min="10"
                value={newAreaM2}
                onChange={(e) => setNewAreaM2(Number(e.target.value))}
              />
            </div>
          </div>
          <button className="btn-control" type="submit">
            + Khởi tạo Phòng Mới
          </button>
        </form>
      </div>

      {/* Box 2: Bind Device MAC Address to Room */}
      <div className="overview-card">
        <div className="card-header-compact">
          <span className="eyebrow">IOT MESH BINDING</span>
          <h3>Gán Địa chỉ MAC ESP32 vào Phòng</h3>
        </div>
        <form className="admin-form" onSubmit={handleBindDevice}>
          <div className="form-field">
            <label>Địa chỉ MAC Vật lý (ESP32 NodeMCU)</label>
            <input
              type="text"
              placeholder="VD: AA:BB:CC:DD:EE:02"
              value={newMacAddress}
              onChange={(e) => setNewMacAddress(e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <div className="form-field">
              <label>Phòng Ánh Xạ</label>
              <select value={targetRoomId} onChange={(e) => setTargetRoomId(Number(e.target.value))}>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Phòng {r.roomCode} (Tầng {r.floorNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Loại Thiết bị</label>
              <select value={deviceType} onChange={(e) => setDeviceType(e.target.value)}>
                <option value="ESP32_NODE_GATEWAY">ESP32 Gateway Node</option>
                <option value="SENSOR_HUB">Sensor Hub Node</option>
                <option value="RELAY_ACTUATOR">Relay Actuator Node</option>
              </select>
            </div>
          </div>
          <button className="btn-control" type="submit">
            🔗 Gán Thiết bị vào Phòng
          </button>
        </form>
      </div>

      {/* Box 3: Device Inventory Table */}
      <div className="overview-card full-width">
        <div className="card-header-compact">
          <span className="eyebrow">ACTIVE IOT DEVISE REGISTRY</span>
          <h3>Danh mục Thiết bị IoT Mesh đang Quản lý ({devices.length} Nodes)</h3>
        </div>
        <div className="device-table-wrapper">
          <table className="device-table">
            <thead>
              <tr>
                <th>Địa chỉ MAC</th>
                <th>Phòng Gán</th>
                <th>Tầng</th>
                <th>Loại Thiết bị</th>
                <th>Trạng thái</th>
                <th>Lần xuất hiện cuối</th>
              </tr>
            </thead>
            <tbody>
              {devices.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '20px' }}>
                    {loading ? 'Đang tải danh sách thiết bị...' : 'Chưa có thiết bị nào được gán.'}
                  </td>
                </tr>
              ) : (
                devices.map((dev) => (
                  <tr key={dev.mac_address}>
                    <td>
                      <code>{dev.mac_address}</code>
                    </td>
                    <td>
                      <strong>Phòng {dev.room_code}</strong>
                    </td>
                    <td>Tầng {dev.floor_number}</td>
                    <td>{dev.device_type}</td>
                    <td>
                      <span className={`status-tag ${dev.current_status === 'ONLINE' ? 'online' : 'offline'}`}>
                        <span className={`dot-icon ${dev.current_status === 'ONLINE' ? 'optimal' : 'idle'}`}></span>
                        {dev.current_status}
                      </span>
                    </td>
                    <td>{dev.last_seen ? new Date(dev.last_seen).toLocaleString('vi-VN') : 'Chưa ghi nhận'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
