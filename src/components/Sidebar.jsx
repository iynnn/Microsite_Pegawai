import React from 'react';

export default function Sidebar({ activeTab, setActiveTab, timestamp, onClose, onOpenChangelog }) {
  // Split timestamp by ' | ' if it contains it, to render Petugas and SLS times in separate rows
  const timestampParts = timestamp 
    ? (timestamp.includes(' | ') ? timestamp.split(' | ') : [timestamp]) 
    : ['Memuat data...'];

  return (
    <aside className="glass-card sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">
          <i className="fa-solid fa-square-poll-vertical"></i>
        </div>
        <div className="brand-text">
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.5px' }}>BPS Barru</h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>Sensus Ekonomi 2026</p>
        </div>
        <button 
          className="sidebar-close-btn"
          onClick={() => onClose && onClose()}
        >
          <i className="fa-solid fa-xmark"></i>
        </button>
      </div>
      
      <div className="sidebar-divider"></div>
      
      <nav className="sidebar-menu">
        <button 
          className={`sidebar-item ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          <i className="fa-solid fa-chart-line"></i>
          <span>Dashboard</span>
        </button>
        
        <button 
          className={`sidebar-item ${activeTab === 'admin' ? 'active' : ''}`}
          onClick={() => setActiveTab('admin')}
        >
          <i className="fa-solid fa-user-shield"></i>
          <span>Halaman Admin</span>
        </button>

        <button 
          className={`sidebar-item ${activeTab === 'manajerial' ? 'active' : ''}`}
          onClick={() => setActiveTab('manajerial')}
        >
          <i className="fa-solid fa-briefcase"></i>
          <span>Manajerial</span>
        </button>

        <button 
          className={`sidebar-item ${activeTab === 'microsite' ? 'active' : ''}`}
          onClick={() => setActiveTab('microsite')}
        >
          <i className="fa-solid fa-mobile-screen-button"></i>
          <span>Microsite Petugas</span>
        </button>

        <a 
          href="https://s.bps.go.id/maps_se" 
          target="_blank" 
          rel="noreferrer" 
          className="sidebar-item"
          style={{ textDecoration: 'none', display: 'flex', alignItems: 'flex-start' }}
        >
          <i className="fa-solid fa-map-location-dot" style={{ marginTop: '0.2rem' }}></i>
          <span style={{ lineHeight: '1.3' }}>
            Input PSLS & Monitoring by Peta
            <i className="fa-solid fa-arrow-up-right-from-square" style={{ fontSize: '0.65rem', marginLeft: '0.35rem', opacity: 0.6, display: 'inline-block', verticalAlign: 'middle' }}></i>
          </span>
        </a>
      </nav>

      <div className="sidebar-footer">
        <button
          className="sidebar-changelog-btn"
          onClick={() => onOpenChangelog && onOpenChangelog()}
          title="Lihat perubahan versi"
        >
          <i className="fa-solid fa-code-branch"></i>
          <span>Changelog v1.2.1</span>
        </button>
        <div className="timestamp-badge-sidebar">
          <div><i className="fa-regular fa-clock"></i> <span style={{ fontWeight: 600 }}>Pembaruan:</span></div>
          <div className="timestamp-time" style={{ fontSize: '0.78rem', marginTop: '0.25rem', lineHeight: 1.4 }}>
            {timestampParts.map((part, idx) => (
              <div key={idx} style={{ marginBottom: idx < timestampParts.length - 1 ? '0.25rem' : '0', whiteSpace: 'normal' }}>
                {part}
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
