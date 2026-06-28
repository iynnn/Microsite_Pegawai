import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Admin from './components/Admin';
import Manajerial from './components/Manajerial';
import MicrositeSidebar from './components/MicrositeSidebar';
import VersionPopup from './components/VersionPopup';
import { getApiUrl } from './config';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [petugasData, setPetugasData] = useState([]);
  const [slsData, setSlsData] = useState([]);
  const [timestamp, setTimestamp] = useState('Memuat data...');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sidebarVisible, setSidebarVisible] = useState(window.innerWidth > 1024);
  const [toast, setToast] = useState(null);
  const [showChangelog, setShowChangelog] = useState(false);

  // Set default sidebar visibility based on screen width
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth <= 1024) {
        setSidebarVisible(false);
      } else {
        setSidebarVisible(true);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Track page views in Google Analytics on tab changes (SPA tracking)
  useEffect(() => {
    if (window.gtag) {
      window.gtag('event', 'page_view', {
        page_title: `SE Barru - ${activeTab.toUpperCase()}`,
        page_path: `/${activeTab}`,
        page_location: window.location.href
      });
    }
  }, [activeTab]);

  // Auto close toast after 10 seconds
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 10000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl('dashboard.php'));
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      const data = await res.json();
      if (data.status === 'success') {
        setPetugasData(data.petugas || []);
        setSlsData(data.sls || []);
        setTimestamp(data.timestamp || 'Belum ada data');
      } else {
        throw new Error(data.message || 'Gagal memuat data dari API.');
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Gagal memuat data dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleUploadComplete = async (toastInfo) => {
    // Refresh dashboard data
    await fetchDashboardData();
    // Show toast notification
    setToast(toastInfo);
  };

  return (
    <>
      {/* Version Popup (v1.2.1) */}
      <VersionPopup
        manualShow={showChangelog}
        onManualClose={() => setShowChangelog(false)}
      />

      {/* Background Ambient Glowing Blobs */}
      <div className="ambient-glow-1"></div>
      <div className="ambient-glow-2"></div>
      <div className="ambient-glow-3"></div>

      {/* Backdrop overlay for mobile drawer */}
      {sidebarVisible && (
        <div 
          className="sidebar-backdrop" 
          onClick={() => setSidebarVisible(false)}
        ></div>
      )}

      <div className={`app-layout ${sidebarVisible ? '' : 'sidebar-hidden'}`}>
        {/* Left Side: Sidebar Navigation */}
        <Sidebar 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          timestamp={timestamp}
          onClose={() => setSidebarVisible(false)}
          onOpenChangelog={() => setShowChangelog(true)}
        />

        {/* Right Side: Main Content Area */}
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0, gap: '1.5rem' }}>
          
          {/* Header Branding */}
          <header className="glass-card content-header">
            <div className="brand-section">
              <button 
                onClick={() => setSidebarVisible(!sidebarVisible)} 
                className="sidebar-toggle-btn"
                title={sidebarVisible ? "Sembunyikan Sidebar" : "Tampilkan Sidebar"}
              >
                <i className={`fa-solid ${sidebarVisible ? 'fa-bars-staggered' : 'fa-bars'}`}></i>
              </button>
              
              <div className="brand-icon" style={{ width: '40px', height: '40px', fontSize: '1.25rem' }}>
                <i className="fa-solid fa-square-poll-vertical"></i>
              </div>
              <div className="content-header-title">
                <h1>Monitoring Lapangan SE 2026 BPS Kabupaten Barru</h1>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center', marginTop: '0.15rem' }}>
                  <span>Dashboard Pemantauan Sensus Ekonomi</span>
                  <span style={{ color: 'var(--text-muted)' }}>•</span>
                  <span style={{ background: 'rgba(255, 102, 0, 0.08)', color: 'var(--orange-dark)', padding: '0.15rem 0.4rem', borderRadius: '6px', fontWeight: 600, fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center' }}>
                    <i className="fa-regular fa-clock" style={{ marginRight: '0.25rem' }}></i>
                    Terakhir Diperbarui: {timestamp}
                  </span>
                </p>
              </div>
            </div>
          </header>

          {/* Dynamic Main Body Content */}
          {loading ? (
            <div className="glass-card loading-spinner-container">
              <div className="loading-spinner"></div>
              <span>Mengambil data terbaru dari MySQL...</span>
            </div>
          ) : error ? (
            <div className="glass-card" style={{ padding: '3rem 2rem', textAlign: 'center' }}>
              <i className="fa-solid fa-circle-exclamation" style={{ fontSize: '3rem', color: '#dc2626', marginBottom: '1rem' }}></i>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', fontWeight: 700 }}>Gagal Memuat Dashboard</h3>
              <p style={{ color: 'var(--text-secondary)', maxWidth: '500px', margin: '0 auto 1.5rem', fontSize: '0.9rem', lineHeight: 1.5 }}>
                {error}
              </p>
              <button 
                onClick={fetchDashboardData} 
                className="upload-btn" 
                style={{ margin: '0 auto' }}
              >
                <i className="fa-solid fa-arrows-rotate"></i> Coba Hubungkan Kembali
              </button>
            </div>
          ) : activeTab === 'dashboard' ? (
            <Dashboard petugasData={petugasData} slsData={slsData} />
          ) : activeTab === 'admin' ? (
            <Admin onUploadSuccess={handleUploadComplete} />
          ) : activeTab === 'manajerial' ? (
            <Manajerial />
          ) : activeTab === 'microsite' ? (
            <MicrositeSidebar />
          ) : (
            <div className="glass-card" style={{ padding: '3rem 2rem', textAlign: 'center' }}>
              <i className="fa-solid fa-circle-question" style={{ fontSize: '3rem', color: 'var(--orange-primary)', marginBottom: '1rem' }}></i>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', fontWeight: 700 }}>Halaman Tidak Ditemukan</h3>
              <p style={{ color: 'var(--text-secondary)', maxWidth: '500px', margin: '0 auto 1.5rem', fontSize: '0.9rem', lineHeight: 1.5 }}>
                Halaman yang Anda minta tidak tersedia atau sedang dalam pemeliharaan.
              </p>
            </div>
          )}

          {/* Footer */}
          <footer className="glass-card" style={{ padding: '2rem', marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="footer-grid">
              {/* Column 1: Branding */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ background: 'linear-gradient(135deg, var(--orange-light), var(--orange-primary))', width: '36px', height: '36px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(255, 102, 0, 0.2)', color: '#fff', fontSize: '1.1rem' }}>
                    <i className="fa-solid fa-chart-line"></i>
                  </div>
                  <span style={{ fontWeight: 700, fontSize: '1.1rem', background: 'linear-gradient(to right, #0f172a, var(--orange-primary))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                    SE2026 BPS Kabupaten Barru
                  </span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: '450px' }}>
                  Mengawal pendaftaran lapangan Sensus Ekonomi 2026 secara akurat, transparan, dan terpercaya. Data berkualitas, bangsa berdaulat.
                </p>
              </div>

              {/* Column 2: Contact Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <span style={{ fontWeight: 700, fontSize: '0.85rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.5px' }}>Hubungi Kami</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <i className="fa-solid fa-map-pin" style={{ color: 'var(--orange-primary)', width: '14px' }}></i>
                    <span>Jl. Sultan Hasanuddin No.93, Tuwung, Kec. Barru, Kabupaten Barru, Sulawesi Selatan 90712
</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <i className="fa-solid fa-envelope" style={{ color: 'var(--orange-primary)', width: '14px' }}></i>
                    <a href="mailto:bpsbarru7310@gmail.com" style={{ color: 'inherit', textDecoration: 'none', transition: 'var(--transition)' }} onMouseOver={(e) => e.target.style.color = 'var(--orange-primary)'} onMouseOut={(e) => e.target.style.color = 'inherit'}>bpsbarru7310@gmail.com</a>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <i className="fa-solid fa-globe" style={{ color: 'var(--orange-primary)', width: '14px' }}></i>
                    <a href="https://barrukab.bps.go.id" target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'none', transition: 'var(--transition)' }} onMouseOver={(e) => e.target.style.color = 'var(--orange-primary)'} onMouseOut={(e) => e.target.style.color = 'inherit'}>barrukab.bps.go.id</a>
                  </div>
                </div>
              </div>

              {/* Column 3: Social Media Links */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <span style={{ fontWeight: 700, fontSize: '0.85rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.5px' }}>Media Sosial</span>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <a href="https://www.instagram.com/bps_barru" target="_blank" rel="noreferrer" className="social-link" style={{ background: 'rgba(255, 102, 0, 0.05)', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', fontSize: '1.1rem', border: '1px solid rgba(255, 102, 0, 0.1)', transition: 'var(--transition)', textDecoration: 'none' }} onMouseOver={(e) => { e.currentTarget.style.background = 'var(--orange-primary)'; e.currentTarget.style.color = '#fff'; e.currentTarget.style.transform = 'translateY(-3px) scale(1.05)'; }} onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(255, 102, 0, 0.05)'; e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.transform = 'none'; }}>
                    <i className="fa-brands fa-instagram"></i>
                  </a>
                  {/* <a href="https://facebook.com/bpskabbarru" target="_blank" rel="noreferrer" className="social-link" style={{ background: 'rgba(255, 102, 0, 0.05)', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', fontSize: '1.1rem', border: '1px solid rgba(255, 102, 0, 0.1)', transition: 'var(--transition)', textDecoration: 'none' }} onMouseOver={(e) => { e.currentTarget.style.background = 'var(--orange-primary)'; e.currentTarget.style.color = '#fff'; e.currentTarget.style.transform = 'translateY(-3px) scale(1.05)'; }} onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(255, 102, 0, 0.05)'; e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.transform = 'none'; }}>
                    <i className="fa-brands fa-facebook-f"></i>
                  </a>
                  <a href="https://youtube.com/@bpskabupatenbarru" target="_blank" rel="noreferrer" className="social-link" style={{ background: 'rgba(255, 102, 0, 0.05)', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', fontSize: '1.1rem', border: '1px solid rgba(255, 102, 0, 0.1)', transition: 'var(--transition)', textDecoration: 'none' }} onMouseOver={(e) => { e.currentTarget.style.background = 'var(--orange-primary)'; e.currentTarget.style.color = '#fff'; e.currentTarget.style.transform = 'translateY(-3px) scale(1.05)'; }} onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(255, 102, 0, 0.05)'; e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.transform = 'none'; }}>
                    <i className="fa-brands fa-youtube"></i>
                  </a> */}
                </div>
              </div>
            </div>

            {/* Bottom Copyright */}
            <div style={{ borderTop: '1px solid rgba(15, 23, 42, 0.05)', paddingTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              <span>&copy; 2026 - Tim IT 🧑🏻‍🦱 -  BPS Barru</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                Made with <i className="fa-solid fa-heart" style={{ color: 'var(--orange-primary)' }}></i> for Sensus Ekonomi 2026
              </span>
            </div>
          </footer>
        </div>
      </div>

      {/* Floating Toast Notification */}
      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>
            <div className="toast-icon">
              {toast.type === 'success' ? (
                <i className="fa-solid fa-circle-check"></i>
              ) : (
                <i className="fa-solid fa-circle-exclamation"></i>
              )}
            </div>
            <div className="toast-content">
              <div className="toast-title">{toast.title}</div>
              <div className="toast-desc">{toast.message}</div>
              
              {/* Detailed Summary Block on Success */}
              {toast.type === 'success' && toast.title.includes('CSV') && (
                <div className="toast-summary" style={{
                  marginTop: '0.75rem',
                  padding: '0.65rem 0.85rem',
                  background: 'rgba(15, 23, 42, 0.04)',
                  borderLeft: `3px solid ${toast.title.includes('Petugas') ? 'var(--orange-primary)' : '#16a34a'}`,
                  borderRadius: '8px',
                  fontSize: '0.75rem',
                  color: 'var(--text-secondary)'
                }}>
                  <div style={{ fontWeight: 700, marginBottom: '0.35rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <i className="fa-solid fa-square-poll-horizontal"></i>
                    <span>Rangkuman Data Terkini:</span>
                  </div>
                  {toast.title.includes('Petugas') ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div>Total Petugas terdaftar: <strong>{petugasData.length} orang</strong></div>
                      <div>PPL (Pencacah): <strong>{petugasData.filter(p => p.role?.toLowerCase() === 'pencacah' || p.role?.toLowerCase() === 'ppl').length} orang</strong></div>
                      <div>PML (Pengawas): <strong>{petugasData.filter(p => p.role?.toLowerCase() === 'pengawas' || p.role?.toLowerCase() === 'pml').length} orang</strong></div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div>Total SLS terdaftar: <strong>{slsData.length} wilayah</strong></div>
                      <div>Total Target Dokumen: <strong>{slsData.reduce((acc, s) => acc + (s.totalRegion || 0), 0).toLocaleString('id-ID')} dokumen</strong></div>
                      <div>Sebaran Kecamatan: <strong>{[...new Set(slsData.map(s => s.nmkec))].filter(Boolean).length} Kecamatan</strong></div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <button className="toast-close-btn" onClick={() => setToast(null)}>
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
