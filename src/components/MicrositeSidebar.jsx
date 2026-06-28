import React, { useState, useEffect, useCallback } from 'react';
import { getApiUrl } from '../config';

const ADMIN_PASSWORD_KEY = 'microsite_admin_authed';

export default function MicrositeSidebar() {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Admin mode
  const [adminMode, setAdminMode] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Add/Edit modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingLink, setEditingLink] = useState(null); // null = add, object = edit
  const [formData, setFormData] = useState({ section: '', section_emoji: '📌', icon_emoji: '🔗', title: '', description: '', url: '', sort_order: 0 });
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchLinks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl('microsite_links.php'));
      const data = await res.json();
      if (data.status === 'success') {
        setLinks(data.links || []);
      } else {
        throw new Error(data.message || 'Gagal memuat link microsite.');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLinks();
  }, [fetchLinks]);

  // Group links by section
  const groupedLinks = links.reduce((acc, link) => {
    const key = link.section || 'Lainnya';
    if (!acc[key]) acc[key] = { emoji: link.section_emoji || '📌', links: [] };
    acc[key].links.push(link);
    return acc;
  }, {});

  // Admin password check
  const handleAdminToggle = () => {
    if (adminMode) {
      setAdminMode(false);
      return;
    }
    setShowPasswordModal(true);
    setPasswordInput('');
    setPasswordError('');
  };

  const handlePasswordSubmit = () => {
    if (passwordInput === 'iyatawwa10') {
      setAdminMode(true);
      setShowPasswordModal(false);
      setPasswordInput('');
    } else {
      setPasswordError('Password salah. Coba lagi.');
    }
  };

  // Open add form
  const handleAddLink = (defaultSection = '') => {
    setEditingLink(null);
    setFormData({ section: defaultSection, section_emoji: '📌', icon_emoji: '🔗', title: '', description: '', url: '', sort_order: 0 });
    setFormError('');
    setShowFormModal(true);
  };

  // Open edit form
  const handleEditLink = (link) => {
    setEditingLink(link);
    setFormData({
      section: link.section,
      section_emoji: link.section_emoji || '📌',
      icon_emoji: link.icon_emoji || '🔗',
      title: link.title,
      description: link.description || '',
      url: link.url,
      sort_order: link.sort_order || 0,
    });
    setFormError('');
    setShowFormModal(true);
  };

  const handleFormSubmit = async () => {
    if (!formData.section.trim() || !formData.title.trim() || !formData.url.trim()) {
      setFormError('Section, Judul, dan URL wajib diisi.');
      return;
    }
    setFormLoading(true);
    setFormError('');
    try {
      const action = editingLink ? 'edit' : 'add';
      const payload = { action, password: 'iyatawwa10', ...formData };
      if (editingLink) payload.id = editingLink.id;

      const res = await fetch(getApiUrl('microsite_links.php'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.status === 'success') {
        setShowFormModal(false);
        await fetchLinks();
      } else {
        setFormError(data.message || 'Gagal menyimpan.');
      }
    } catch (e) {
      setFormError('Terjadi kesalahan jaringan.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(getApiUrl('microsite_links.php'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', password: 'iyatawwa10', id: deleteTarget.id }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        setDeleteTarget(null);
        await fetchLinks();
      }
    } catch (e) {}
    finally { setDeleteLoading(false); }
  };

  // Unique sections from data (for section select in form)
  const existingSections = [...new Set(links.map(l => l.section).filter(Boolean))];

  return (
    <div className="microsite-sidebar">
      {/* Header */}
      <div className="microsite-sidebar-header">
        <div className="microsite-sidebar-title">
          <div className="microsite-sidebar-icon">
            <i className="fa-solid fa-mobile-screen-button"></i>
          </div>
          <div>
            <h2>Microsite Petugas</h2>
            <p>Link resmi, sumber daya &amp; alat bantu</p>
          </div>
        </div>
        <button
          className={`microsite-admin-toggle-btn ${adminMode ? 'active' : ''}`}
          onClick={handleAdminToggle}
          title={adminMode ? 'Keluar Mode Admin' : 'Mode Admin'}
        >
          <i className={`fa-solid ${adminMode ? 'fa-shield-halved' : 'fa-lock'}`}></i>
          {adminMode ? 'Admin Aktif' : 'Admin'}
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="microsite-loading">
          <div className="loading-spinner" style={{ width: '32px', height: '32px' }}></div>
          <span>Memuat link...</span>
        </div>
      ) : error ? (
        <div className="microsite-error">
          <i className="fa-solid fa-triangle-exclamation"></i>
          <span>{error}</span>
          <button onClick={fetchLinks} className="reset-filter-btn" style={{ marginTop: '0.75rem' }}>
            <i className="fa-solid fa-arrows-rotate"></i> Coba Lagi
          </button>
        </div>
      ) : (
        <div className="microsite-content">
          {Object.keys(groupedLinks).length === 0 ? (
            <div className="microsite-empty">
              <i className="fa-solid fa-link-slash"></i>
              <span>Belum ada link tersedia.</span>
              {adminMode && (
                <button className="microsite-add-btn" onClick={() => handleAddLink()}>
                  <i className="fa-solid fa-plus"></i> Tambah Link Pertama
                </button>
              )}
            </div>
          ) : (
            Object.entries(groupedLinks).map(([sectionName, sectionData]) => (
              <div key={sectionName} className="microsite-section">
                <div className="microsite-section-header">
                  <div className="microsite-section-label">
                    <span>{sectionData.emoji}</span>
                    {sectionName.replace(/^[^\s]+\s/, '')}
                  </div>
                  {adminMode && (
                    <button
                      className="microsite-add-in-section-btn"
                      onClick={() => handleAddLink(sectionName)}
                      title="Tambah link di section ini"
                    >
                      <i className="fa-solid fa-plus"></i>
                    </button>
                  )}
                </div>

                <div className="microsite-links-list">
                  {sectionData.links.map(link => (
                    <div key={link.id} className="microsite-link-item">
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="microsite-link-card"
                      >
                        <div className="microsite-link-icon">{link.icon_emoji || '🔗'}</div>
                        <div className="microsite-link-text">
                          <div className="microsite-link-title">{link.title}</div>
                          {link.description && (
                            <div className="microsite-link-desc">{link.description}</div>
                          )}
                        </div>
                        <div className="microsite-link-arrow">
                          <i className="fa-solid fa-chevron-right"></i>
                        </div>
                      </a>

                      {adminMode && (
                        <div className="microsite-admin-actions">
                          <button
                            className="microsite-edit-btn"
                            onClick={() => handleEditLink(link)}
                            title="Edit link"
                          >
                            <i className="fa-solid fa-pen"></i>
                          </button>
                          <button
                            className="microsite-delete-btn"
                            onClick={() => setDeleteTarget(link)}
                            title="Hapus link"
                          >
                            <i className="fa-solid fa-trash"></i>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}

          {/* Add new section button in admin mode */}
          {adminMode && Object.keys(groupedLinks).length > 0 && (
            <button className="microsite-add-new-btn" onClick={() => handleAddLink()}>
              <i className="fa-solid fa-plus"></i>
              Tambah Link Baru
            </button>
          )}
        </div>
      )}

      {/* ── Password Modal ── */}
      {showPasswordModal && (
        <div className="ms-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowPasswordModal(false); }}>
          <div className="ms-modal-box">
            <div className="ms-modal-header">
              <i className="fa-solid fa-lock" style={{ color: 'var(--orange-primary)' }}></i>
              Verifikasi Admin
            </div>
            <div className="ms-modal-body">
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                Masukkan password admin untuk mengaktifkan mode pengelolaan link.
              </p>
              <div className="filter-group">
                <label htmlFor="ms-admin-pw"><i className="fa-solid fa-key"></i> Password Admin</label>
                <input
                  id="ms-admin-pw"
                  type="password"
                  className="filter-select"
                  style={{ appearance: 'none', WebkitAppearance: 'none', backgroundImage: 'none' }}
                  placeholder="Masukkan password..."
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handlePasswordSubmit()}
                  autoFocus
                />
                {passwordError && (
                  <span style={{ fontSize: '0.8rem', color: '#dc2626', marginTop: '0.25rem' }}>
                    <i className="fa-solid fa-circle-exclamation"></i> {passwordError}
                  </span>
                )}
              </div>
            </div>
            <div className="ms-modal-footer">
              <button className="ms-btn ms-btn-secondary" onClick={() => setShowPasswordModal(false)}>Batal</button>
              <button className="ms-btn ms-btn-primary" onClick={handlePasswordSubmit}>
                <i className="fa-solid fa-unlock"></i> Masuk
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add/Edit Form Modal ── */}
      {showFormModal && (
        <div className="ms-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget && !formLoading) setShowFormModal(false); }}>
          <div className="ms-modal-box ms-modal-large">
            <div className="ms-modal-header">
              <i className={`fa-solid ${editingLink ? 'fa-pen-to-square' : 'fa-plus-circle'}`} style={{ color: 'var(--orange-primary)' }}></i>
              {editingLink ? 'Edit Link' : 'Tambah Link Baru'}
            </div>
            <div className="ms-modal-body">
              {/* Section */}
              <div className="filter-group">
                <label><i className="fa-solid fa-folder"></i> Section / Kategori</label>
                <input
                  type="text"
                  className="filter-select"
                  style={{ appearance: 'none', WebkitAppearance: 'none', backgroundImage: 'none' }}
                  placeholder="Contoh: 📌 Materi Pembelajaran"
                  value={formData.section}
                  onChange={(e) => setFormData(p => ({ ...p, section: e.target.value }))}
                  list="ms-section-list"
                />
                <datalist id="ms-section-list">
                  {existingSections.map(s => <option key={s} value={s} />)}
                </datalist>
              </div>

              {/* Emojis row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="filter-group">
                  <label><i className="fa-solid fa-icons"></i> Emoji Section</label>
                  <input
                    type="text"
                    className="filter-select"
                    style={{ appearance: 'none', WebkitAppearance: 'none', backgroundImage: 'none' }}
                    placeholder="📌"
                    value={formData.section_emoji}
                    onChange={(e) => setFormData(p => ({ ...p, section_emoji: e.target.value }))}
                  />
                </div>
                <div className="filter-group">
                  <label><i className="fa-solid fa-image"></i> Emoji Icon Link</label>
                  <input
                    type="text"
                    className="filter-select"
                    style={{ appearance: 'none', WebkitAppearance: 'none', backgroundImage: 'none' }}
                    placeholder="🔗"
                    value={formData.icon_emoji}
                    onChange={(e) => setFormData(p => ({ ...p, icon_emoji: e.target.value }))}
                  />
                </div>
              </div>

              {/* Title */}
              <div className="filter-group">
                <label><i className="fa-solid fa-heading"></i> Judul Link</label>
                <input
                  type="text"
                  className="filter-select"
                  style={{ appearance: 'none', WebkitAppearance: 'none', backgroundImage: 'none' }}
                  placeholder="Contoh: Bahan Tayang"
                  value={formData.title}
                  onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))}
                />
              </div>

              {/* Description */}
              <div className="filter-group">
                <label><i className="fa-solid fa-align-left"></i> Deskripsi (opsional)</label>
                <input
                  type="text"
                  className="filter-select"
                  style={{ appearance: 'none', WebkitAppearance: 'none', backgroundImage: 'none' }}
                  placeholder="Keterangan singkat tentang link ini"
                  value={formData.description}
                  onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))}
                />
              </div>

              {/* URL */}
              <div className="filter-group">
                <label><i className="fa-solid fa-globe"></i> URL</label>
                <input
                  type="url"
                  className="filter-select"
                  style={{ appearance: 'none', WebkitAppearance: 'none', backgroundImage: 'none' }}
                  placeholder="https://..."
                  value={formData.url}
                  onChange={(e) => setFormData(p => ({ ...p, url: e.target.value }))}
                />
              </div>

              {/* Sort order */}
              <div className="filter-group">
                <label><i className="fa-solid fa-sort"></i> Urutan (angka, semakin kecil semakin atas)</label>
                <input
                  type="number"
                  className="filter-select"
                  style={{ appearance: 'none', WebkitAppearance: 'none', backgroundImage: 'none' }}
                  value={formData.sort_order}
                  onChange={(e) => setFormData(p => ({ ...p, sort_order: parseInt(e.target.value) || 0 }))}
                />
              </div>

              {formError && (
                <div style={{ fontSize: '0.85rem', color: '#dc2626', padding: '0.5rem 0.75rem', background: 'rgba(220,38,38,0.06)', borderRadius: '8px', border: '1px solid rgba(220,38,38,0.15)' }}>
                  <i className="fa-solid fa-circle-exclamation"></i> {formError}
                </div>
              )}
            </div>
            <div className="ms-modal-footer">
              <button className="ms-btn ms-btn-secondary" onClick={() => setShowFormModal(false)} disabled={formLoading}>Batal</button>
              <button className="ms-btn ms-btn-primary" onClick={handleFormSubmit} disabled={formLoading}>
                {formLoading ? <><i className="fa-solid fa-spinner fa-spin"></i> Menyimpan...</> : <><i className="fa-solid fa-floppy-disk"></i> Simpan</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal ── */}
      {deleteTarget && (
        <div className="ms-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget && !deleteLoading) setDeleteTarget(null); }}>
          <div className="ms-modal-box">
            <div className="ms-modal-header" style={{ color: '#dc2626' }}>
              <i className="fa-solid fa-triangle-exclamation"></i>
              Hapus Link
            </div>
            <div className="ms-modal-body">
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Apakah Anda yakin ingin menghapus link <strong style={{ color: 'var(--text-main)' }}>"{deleteTarget.title}"</strong>? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
            <div className="ms-modal-footer">
              <button className="ms-btn ms-btn-secondary" onClick={() => setDeleteTarget(null)} disabled={deleteLoading}>Batal</button>
              <button className="ms-btn ms-btn-danger" onClick={handleDeleteConfirm} disabled={deleteLoading}>
                {deleteLoading ? <><i className="fa-solid fa-spinner fa-spin"></i> Menghapus...</> : <><i className="fa-solid fa-trash"></i> Hapus</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
