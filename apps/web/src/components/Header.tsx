import React, { useEffect, useState } from 'react';

interface HeaderProps {
  userEmail: string;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({ userEmail, onLogout }) => {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // EVN Tariff hour logic
  const hours = now.getHours();
  let tariffLabel = 'Bình Thường';
  let tariffClass = 'tariff-normal';
  if (hours >= 17 && hours < 20) {
    tariffLabel = 'Giờ Cao Điểm EVN';
    tariffClass = 'tariff-peak';
  } else if (hours >= 22 || hours < 4) {
    tariffLabel = 'Giờ Thấp Điểm EVN';
    tariffClass = 'tariff-offpeak';
  }

  return (
    <header className="app-header">
      <div className="header-branding">
        <div className="logo-badge">
          <span className="pulse-dot"></span>
          <span>SBEMS v1.0</span>
        </div>
        <div>
          <span className="sub-title">SMART BUILDING ENERGY MANAGEMENT & ANALYTICS</span>
          <h1 className="main-title">Energy Command Center</h1>
        </div>
      </div>

      <div className="header-status-group">
        <div className={`tariff-badge ${tariffClass}`}>
          <span className="tariff-dot"></span>
          <span>{tariffLabel}</span>
          <small>{now.toLocaleTimeString('vi-VN')}</small>
        </div>

        <div className="user-profile">
          <div className="user-avatar">{userEmail.charAt(0).toUpperCase()}</div>
          <div className="user-info">
            <span className="user-email">{userEmail}</span>
            <span className="user-role">Quản trị viên</span>
          </div>
          <button className="btn-logout" onClick={onLogout} title="Đăng xuất">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
};
