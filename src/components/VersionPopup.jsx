import React, { useState, useEffect } from 'react';

const VERSION = '1.2.2';
const STORAGE_KEY = 'se_dashboard_version_seen';

export default function VersionPopup({ manualShow = false, onManualClose }) {
  const [visible, setVisible] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [showV121, setShowV121] = useState(false);
  const [showV120, setShowV120] = useState(false);

  // Auto-show on every page load/visit
  useEffect(() => {
    const t = setTimeout(() => {
      setVisible(true);
      setAnimating(true);
    }, 600);
    return () => clearTimeout(t);
  }, []);

  // Manual trigger from outside
  useEffect(() => {
    if (manualShow) {
      setVisible(true);
      setAnimating(true);
    }
  }, [manualShow]);

  const handleClose = () => {
    setAnimating(false);
    setTimeout(() => {
      setVisible(false);
      if (onManualClose) onManualClose();
    }, 280);
  };

  if (!visible) return null;

  return (
    <div
      className="version-popup-overlay"
      style={{ opacity: animating ? 1 : 0, transition: 'opacity 0.28s ease' }}
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div
        className="version-popup-box"
        style={{
          transform: animating ? 'scale(1) translateY(0)' : 'scale(0.93) translateY(16px)',
          opacity: animating ? 1 : 0,
          transition: 'transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.28s ease'
        }}
      >
        {/* Header */}
        <div className="version-popup-header">
          <div className="version-popup-badge">
            <i className="fa-solid fa-code-branch"></i>
            Changelog
          </div>
          <button className="version-popup-close" onClick={handleClose} title="Tutup">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* Title */}
        <div className="version-popup-title">
          <div className="version-popup-tag">v{VERSION}</div>
          <h2>Dashboard SE — Pembaruan</h2>
          <p>Sensus Ekonomi 2026 · BPS Kabupaten Barru · 12 Juli 2026</p>
        </div>

        {/* Changelog body */}
        <div className="version-popup-body">

          <div className="version-popup-section">
            <div className="version-popup-section-label" style={{ color: 'var(--orange-primary)' }}>
              <i className="fa-solid fa-star"></i>
              Sorotan Utama v1.2.2
            </div>
            <ul className="version-popup-list">
              <li>
                <i className="fa-solid fa-circle-check" style={{ color: 'var(--orange-primary)', marginTop: '0.25rem' }}></i>
                <span><strong>Perhitungan Statis vs Dinamis:</strong> Menu baru di dashboard untuk memilih perhitungan persentase berbasis dinamis (target harian) atau statis (target tetap baseline).</span>
              </li>
              <li>
                <i className="fa-solid fa-circle-check" style={{ color: 'var(--orange-primary)', marginTop: '0.25rem' }}></i>
                <span><strong>Konfigurasi Target Statis Admin:</strong> Area khusus di Admin Panel untuk mengunggah CSV target statis bagi petugas (PPL) dan wilayah (SLS).</span>
              </li>
              <li>
                <i className="fa-solid fa-circle-check" style={{ color: 'var(--orange-primary)', marginTop: '0.25rem' }}></i>
                <span><strong>Perubahan Tema Biru Profesional:</strong> Transisi warna visual otomatis (ke tema biru premium) saat mode Statis aktif untuk memperjelas visualisasi baseline.</span>
              </li>
              <li>
                <i className="fa-solid fa-circle-check" style={{ color: 'var(--orange-primary)', marginTop: '0.25rem' }}></i>
                <span><strong>Transparansi Database &amp; Cleanup:</strong> Sinkronisasi database yang akurat langsung dari berkas CSV unggahan tanpa redirect, skip, dan penghapusan total kelompok "Tanpa PML".</span>
              </li>
            </ul>
          </div>

          {/* Accordion for v1.2.1 */}
          <div className="version-popup-accordion" style={{ marginTop: '1.25rem', borderTop: '1.5px dashed var(--glass-border)', paddingTop: '1rem' }}>
            <button 
              onClick={() => setShowV121(!showV121)}
              style={{
                width: '100%',
                background: 'rgba(15, 23, 42, 0.02)',
                border: '1px solid var(--glass-border)',
                borderRadius: '8px',
                padding: '0.6rem 0.85rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.8rem',
                fontWeight: 700,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                outline: 'none',
                marginBottom: '0.5rem'
              }}
            >
              <span><i className="fa-solid fa-clock-rotate-left" style={{ marginRight: '0.4rem', color: 'var(--orange-primary)' }}></i> Lihat Riwayat Pembaruan v1.2.1</span>
              <i className={`fa-solid ${showV121 ? 'fa-chevron-up' : 'fa-chevron-down'}`} style={{ fontSize: '0.75rem', opacity: 0.8 }}></i>
            </button>
            
            {showV121 && (
              <div style={{ padding: '0.5rem 0.75rem', background: 'rgba(15, 23, 42, 0.01)', borderRadius: '8px', border: '1px solid rgba(15, 23, 42, 0.04)', display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '0.5rem' }}>
                <div className="version-popup-section" style={{ margin: 0 }}>
                  <ul className="version-popup-list" style={{ fontSize: '0.75rem', paddingLeft: '0.5rem', margin: 0 }}>
                    <li>
                      <i className="fa-regular fa-circle-dot" style={{ fontSize: '0.55rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}></i>
                      <span>Dashboard PML baru untuk tim pengawas lapangan.</span>
                    </li>
                    <li>
                      <i className="fa-regular fa-circle-dot" style={{ fontSize: '0.55rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}></i>
                      <span>Tag area tugas di list petugas yang kini rapi dan scrollable horizontal.</span>
                    </li>
                    <li>
                      <i className="fa-regular fa-circle-dot" style={{ fontSize: '0.55rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}></i>
                      <span>Notifikasi banner tim yang dapat disembunyikan.</span>
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {/* Accordion for v1.2.0 */}
            <button 
              onClick={() => setShowV120(!showV120)}
              style={{
                width: '100%',
                background: 'rgba(15, 23, 42, 0.02)',
                border: '1px solid var(--glass-border)',
                borderRadius: '8px',
                padding: '0.6rem 0.85rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.8rem',
                fontWeight: 700,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                outline: 'none'
              }}
            >
              <span><i className="fa-solid fa-clock-rotate-left" style={{ marginRight: '0.4rem', color: 'var(--orange-primary)' }}></i> Lihat Riwayat Pembaruan v1.2.0</span>
              <i className={`fa-solid ${showV120 ? 'fa-chevron-up' : 'fa-chevron-down'}`} style={{ fontSize: '0.75rem', opacity: 0.8 }}></i>
            </button>
            
            {showV120 && (
              <div style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', background: 'rgba(15, 23, 42, 0.01)', borderRadius: '8px', border: '1px solid rgba(15, 23, 42, 0.04)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="version-popup-section" style={{ margin: 0 }}>
                  <div className="version-popup-section-label" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                    <i className="fa-solid fa-chart-bar"></i> Metrik Analisis Baru
                  </div>
                  <ul className="version-popup-list" style={{ fontSize: '0.72rem', paddingLeft: '0.5rem', margin: '0.2rem 0 0' }}>
                    <li style={{ fontSize: '0.75rem' }}>
                      <i className="fa-regular fa-circle-dot" style={{ fontSize: '0.55rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}></i>
                      <span>Pilihan metrik ranking: Persentase (%) atau Jumlah Dokumen Selesai.</span>
                    </li>
                  </ul>
                </div>
                <div className="version-popup-section" style={{ margin: 0 }}>
                  <div className="version-popup-section-label" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                    <i className="fa-solid fa-download"></i> Unduh Grafik PNG
                  </div>
                  <ul className="version-popup-list" style={{ fontSize: '0.72rem', paddingLeft: '0.5rem', margin: '0.2rem 0 0' }}>
                    <li style={{ fontSize: '0.75rem' }}>
                      <i className="fa-regular fa-circle-dot" style={{ fontSize: '0.55rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}></i>
                      <span>Unduh langsung file PNG beserta label nilainya.</span>
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="version-popup-footer">
          <span className="version-popup-date">
            <i className="fa-regular fa-calendar"></i>
            12 Juli 2026
          </span>
          <button className="version-popup-btn" onClick={handleClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
