import React from 'react';
import { RoomData } from './FloorplanMap';

interface RoomSwitcherProps {
  rooms: RoomData[];
  selectedRoomId: number | null;
  onSelectRoom: (id: number) => void;
}

export const RoomSwitcher: React.FC<RoomSwitcherProps> = ({ rooms, selectedRoomId, onSelectRoom }) => {
  if (rooms.length === 0) return null;

  const currentIndex = rooms.findIndex((r) => r.id === selectedRoomId);
  const selectedRoom = rooms[currentIndex] || rooms[0];

  const handlePrev = () => {
    const prevIndex = (currentIndex - 1 + rooms.length) % rooms.length;
    onSelectRoom(rooms[prevIndex].id);
  };

  const handleNext = () => {
    const nextIndex = (currentIndex + 1) % rooms.length;
    onSelectRoom(rooms[nextIndex].id);
  };

  return (
    <div className="room-switcher-bar">
      <div className="room-switcher-label">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
        <span>Chọn phòng theo dõi:</span>
      </div>

      <div className="room-switcher-controls">
        <button className="btn-room-nav" onClick={handlePrev} title="Phòng trước">
          ‹
        </button>

        <div className="room-dropdown-wrapper">
          <select
            className="room-select-input"
            value={selectedRoom?.id ?? ''}
            onChange={(e) => onSelectRoom(Number(e.target.value))}
          >
            {rooms.map((room) => {
              const statusTag = room.isWasting ? ' [⚠️ Cần xử lý]' : room.occupancy ? ' [Có người]' : ' [Trống]';
              return (
                <option key={room.id} value={room.id}>
                  Phòng {room.roomCode} (Tầng {room.floorNumber}) {statusTag}
                </option>
              );
            })}
          </select>
        </div>

        <button className="btn-room-nav" onClick={handleNext} title="Phòng sau">
          ›
        </button>
      </div>

      <div className="room-quick-pills">
        {rooms.map((room) => {
          const isSelected = room.id === selectedRoomId;
          const statusDot = room.isWasting ? 'waste' : room.occupancy ? 'optimal' : 'idle';

          return (
            <button
              key={room.id}
              className={`room-pill-btn ${isSelected ? 'active' : ''}`}
              onClick={() => onSelectRoom(room.id)}
            >
              <span className={`dot-icon ${statusDot}`}></span>
              <span>P.{room.roomCode}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
