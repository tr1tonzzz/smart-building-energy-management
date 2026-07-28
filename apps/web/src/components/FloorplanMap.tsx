import React from 'react';

export type RoomData = {
  id: number;
  roomCode: string;
  floorNumber: number;
  powerWatts: number | null;
  occupancy: boolean | null;
  isWasting: boolean;
};

interface FloorplanMapProps {
  rooms: RoomData[];
  selectedRoomId: number | null;
  onSelectRoom: (id: number) => void;
}

export const FloorplanMap: React.FC<FloorplanMapProps> = ({ rooms, selectedRoomId, onSelectRoom }) => {
  // Group rooms by floor number
  const floors = rooms.reduce<Record<number, RoomData[]>>((acc, room) => {
    if (!acc[room.floorNumber]) acc[room.floorNumber] = [];
    acc[room.floorNumber].push(room);
    return acc;
  }, {});

  const floorNumbers = Object.keys(floors).map(Number).sort((a, b) => b - a);

  return (
    <div className="floorplan-card">
      <div className="card-header">
        <div>
          <span className="eyebrow">BUILDING VISUALIZER</span>
          <h2 className="card-title">Sơ đồ Tầng & Mặt bằng Real-time</h2>
        </div>
        <div className="legend-group">
          <div className="legend-item">
            <span className="legend-dot optimal"></span>
            <span>Tối ưu (Có người)</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot idle"></span>
            <span>Trống / An toàn</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot waste"></span>
            <span>Lãng phí (EWR Alert)</span>
          </div>
        </div>
      </div>

      <div className="building-floorplan-grid">
        {floorNumbers.length === 0 ? (
          <div className="empty-state">Đang tải danh sách tầng và phòng...</div>
        ) : (
          floorNumbers.map((floorNum) => (
            <div key={floorNum} className="floor-row">
              <div className="floor-badge">
                <span>Tầng {floorNum}</span>
              </div>
              <div className="floor-rooms">
                {floors[floorNum].map((room) => {
                  const isSelected = room.id === selectedRoomId;
                  const statusClass = room.isWasting ? 'status-waste' : room.occupancy ? 'status-optimal' : 'status-idle';
                  const statusText = room.isWasting ? 'Cần xử lý' : room.occupancy ? 'Có người' : 'Trống';

                  return (
                    <button
                      key={room.id}
                      className={`room-node ${statusClass} ${isSelected ? 'selected' : ''}`}
                      onClick={() => onSelectRoom(room.id)}
                    >
                      <div className="room-header">
                        <span className="room-code">Phòng {room.roomCode}</span>
                        {room.isWasting && <span className="alert-ping"></span>}
                      </div>
                      <div className="room-status-badge">{statusText}</div>
                      <div className="room-power">
                        <span>{room.powerWatts !== null ? `${room.powerWatts.toFixed(1)} W` : '-- W'}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
