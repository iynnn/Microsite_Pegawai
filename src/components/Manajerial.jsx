import React, { useState, useEffect } from 'react';
import { getApiUrl } from '../config';

export default function Manajerial() {
  const [isAuthorized, setIsAuthorized] = useState(sessionStorage.getItem('managerial_logged_in') === 'true');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [links, setLinks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Accordion state: true or undefined means expanded, false means collapsed
  const [expandedCategories, setExpandedCategories] = useState({});

  const fetchLinks = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl('links.php'));
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      const data = await res.json();
      if (data.status === 'success') {
        setLinks(data.links || []);
        setCategories(data.categories || []);
      } else {
        throw new Error(data.message || 'Gagal memuat link.');
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Gagal memuat data tautan penting.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    if (passwordInput === 'iyatawwa10') {
      sessionStorage.setItem('managerial_logged_in', 'true');
      setIsAuthorized(true);
      setPasswordInput('');
    } else {
      setLoginError('Password salah!');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('managerial_logged_in');
    setIsAuthorized(false);
    setPasswordInput('');
    setLoginError('');
  };

  useEffect(() => {
    if (isAuthorized) {
      fetchLinks();
    }
  }, [isAuthorized]);

  const handleCopyLink = (url, id) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  const toggleCategory = (catId) => {
    setExpandedCategories(prev => ({
      ...prev,
      [catId]: prev[catId] === false ? true : false
    }));
  };

  const getTagsArray = (tagsString) => {
    if (!tagsString) return [];
    return tagsString.split(',').map(t => t.trim()).filter(Boolean);
  };

  // Filter links by search query
  const filteredLinks = links.filter(link => {
    if (!searchQuery) return true;
    return (
      link.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (link.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (link.tags || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  if (!isAuthorized) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', padding: '1rem' }}>
        <div className="glass-card" style={{ width: '100%', maxWidth: '400px', padding: '2.5rem 2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', boxShadow: 'var(--shadow-hover)' }}>
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ background: 'linear-gradient(135deg, var(--orange-light), var(--orange-primary))', width: '56px', height: '56px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto', boxShadow: '0 8px 24px rgba(255, 102, 0, 0.2)', color: '#fff', fontSize: '1.6rem' }}>
              <i className="fa-solid fa-lock"></i>
            </div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.5rem' }}>Akses Manajerial</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Masukkan password untuk mengakses halaman manajerial</p>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}><i className="fa-solid fa-key"></i> Password</label>
              <div style={{ position: 'relative', width: '100%' }}>
                <input 
                  type={showPassword ? "text" : "password"} 
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem 2.75rem 0.75rem 1rem', border: '1px solid var(--glass-border)', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
                  placeholder="Masukkan password..."
                  required
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '0.85rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontSize: '1rem',
                    padding: '0.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'var(--transition)'
                  }}
                  title={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                >
                  <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                </button>
              </div>
            </div>

            {loginError && (
              <div className="alert-message error" style={{ margin: '0', display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.8rem', padding: '0.75rem' }}>
                <i className="fa-solid fa-circle-xmark"></i>
                <span>{loginError}</span>
              </div>
            )}

            <button 
              type="submit" 
              className="upload-btn" 
              style={{ width: '100%', padding: '0.75rem', fontWeight: 700, marginTop: '0.5rem' }}
            >
              <i className="fa-solid fa-right-to-bracket"></i> Masuk Ke Halaman Manajerial
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Title & Logout Header */}
      <div className="glass-card" style={{ padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <i className="fa-solid fa-folder-open" style={{ fontSize: '1.4rem', color: 'var(--orange-primary)' }}></i>
          <span style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--text-main)' }}>Halaman Manajerial BPS Barru</span>
        </div>
        <button 
          onClick={handleLogout} 
          className="reset-filter-btn" 
          style={{ 
            margin: 0, 
            padding: '0.5rem 1rem', 
            fontSize: '0.85rem',
            borderColor: '#dc2626', 
            color: '#dc2626', 
            background: 'rgba(220, 38, 38, 0.02)',
            height: 'auto'
          }}
          onMouseOver={(e) => { e.currentTarget.style.background = '#dc2626'; e.currentTarget.style.color = '#fff'; }}
          onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(220, 38, 38, 0.02)'; e.currentTarget.style.color = '#dc2626'; }}
        >
          <i className="fa-solid fa-lock" style={{ marginRight: '0.35rem' }}></i> Kunci Halaman
        </button>
      </div>
      
      {/* Search Panel (1 Column Width) */}
      <div className="glass-card filter-card" style={{ display: 'flex', justifyContent: 'space-between', gap: '1.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flexGrow: 1, minWidth: '280px' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            <i className="fa-solid fa-magnifying-glass" style={{ marginRight: '0.5rem', color: 'var(--orange-primary)' }}></i>
            Cari Tautan / Pedoman Lapangan
          </label>
          <input 
            type="text" 
            placeholder="Masukkan kata kunci pencarian..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '12px',
              border: '1px solid rgba(15, 23, 42, 0.08)',
              background: 'rgba(255, 255, 255, 0.6)',
              fontSize: '0.9rem',
              color: 'var(--text-main)',
              transition: 'var(--transition)',
              outline: 'none',
              width: '100%',
              boxSizing: 'border-box'
            }}
            onFocus={(e) => {
              e.target.style.borderColor = 'var(--orange-primary)';
              e.target.style.background = '#fff';
              e.target.style.boxShadow = '0 0 0 3px rgba(255, 102, 0, 0.1)';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = 'rgba(15, 23, 42, 0.08)';
              e.target.style.background = 'rgba(255, 255, 255, 0.6)';
              e.target.style.boxShadow = 'none';
            }}
          />
        </div>

        <button 
          className="reset-filter-btn" 
          onClick={() => setSearchQuery('')}
          style={{ margin: 0, alignSelf: 'flex-end' }}
        >
          <i className="fa-solid fa-filter-circle-xmark"></i>
          Reset Pencarian
        </button>
      </div>

      {/* Main Layout Area - Single Column layout with collapsible categories */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {loading ? (
          <div className="glass-card" style={{ padding: '3rem 2rem', textAlign: 'center' }}>
            <div className="loading-spinner" style={{ width: '30px', height: '30px', margin: '0 auto 1rem' }}></div>
            <span>Mengambil daftar tautan...</span>
          </div>
        ) : error ? (
          <div className="glass-card" style={{ padding: '2rem 1.5rem', textAlign: 'center', color: '#dc2626' }}>
            <i className="fa-solid fa-triangle-exclamation" style={{ fontSize: '2rem', marginBottom: '0.5rem' }}></i>
            <p>{error}</p>
            <button onClick={fetchLinks} className="reset-filter-btn" style={{ margin: '1rem auto 0' }}>
              <i className="fa-solid fa-arrows-rotate"></i> Coba Lagi
            </button>
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="glass-card empty-state" style={{ padding: '4rem 2rem', textAlign: 'center' }}>
            <i className="fa-solid fa-link-slash" style={{ fontSize: '3rem', color: 'var(--text-muted)', marginBottom: '1rem', opacity: 0.5 }}></i>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Tautan Tidak Ditemukan</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '400px', margin: '0 auto' }}>
              Tidak ada tautan penting yang cocok dengan kata kunci "{searchQuery}".
            </p>
          </div>
        ) : (
          categories.map(cat => {
            const catLinks = filteredLinks.filter(l => l.category === cat.id);
            if (catLinks.length === 0) return null; // Hide categories with 0 search matches

            const isExpanded = expandedCategories[cat.id] !== false; // defaults to true

            return (
              <div key={cat.id} style={{ display: 'flex', flexDirection: 'column' }}>
                {/* Accordion Category Header */}
                <div 
                  className="glass-card"
                  onClick={() => toggleCategory(cat.id)}
                  style={{
                    padding: '1rem 1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    borderRadius: '12px',
                    borderLeft: `5px solid ${cat.color}`,
                    background: isExpanded ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 255, 255, 0.5)',
                    transition: 'var(--transition)',
                    userSelect: 'none'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.04)';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <div style={{ 
                      width: '34px', 
                      height: '34px', 
                      borderRadius: '50%', 
                      background: `${cat.color}15`, 
                      color: cat.color, 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      fontSize: '0.95rem'
                    }}>
                      <i className={cat.icon || 'fa-solid fa-link'}></i>
                    </div>
                    <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-main)' }}>
                      {cat.name}
                    </span>
                    <span style={{ 
                      background: 'rgba(15, 23, 42, 0.05)', 
                      padding: '0.15rem 0.45rem', 
                      borderRadius: '6px', 
                      fontSize: '0.72rem', 
                      fontWeight: 700, 
                      color: 'var(--text-secondary)' 
                    }}>
                      {catLinks.length} Tautan
                    </span>
                  </div>
                  
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.95rem', transition: 'transform 0.3s', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0)' }}>
                    <i className="fa-solid fa-chevron-down"></i>
                  </div>
                </div>

                {/* Collapsible content (Grid of detailed cards) */}
                {isExpanded && (
                  <div 
                    style={{ 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', 
                      gap: '1.25rem',
                      marginTop: '1rem',
                      marginBottom: '1.5rem',
                      animation: 'fadeIn 0.3s ease-out'
                    }}
                  >
                    {catLinks.map(link => (
                      <div 
                        key={link.id} 
                        className="glass-card stat-card" 
                        style={{ 
                          padding: '1.5rem', 
                          display: 'flex', 
                          flexDirection: 'column', 
                          justifyContent: 'space-between',
                          minHeight: '200px',
                          position: 'relative',
                          borderLeft: `4px solid ${cat.color}`,
                          transition: 'var(--transition)'
                        }}
                        onMouseOver={(e) => {
                          e.currentTarget.style.transform = 'translateY(-3px)';
                          e.currentTarget.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.08)';
                        }}
                        onMouseOut={(e) => {
                          e.currentTarget.style.transform = 'none';
                          e.currentTarget.style.boxShadow = 'none';
                        }}
                      >
                        <div>
                          {/* Card Header Category badge & Action icon */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                            <span style={{ 
                              fontSize: '0.7rem', 
                              fontWeight: 700, 
                              textTransform: 'uppercase', 
                              color: cat.color,
                              background: `${cat.color}12`,
                              padding: '0.2rem 0.5rem',
                              borderRadius: '6px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}>
                              <i className={cat.icon || 'fa-solid fa-link'}></i>
                              {cat.name}
                            </span>
                            
                            <i className="fa-solid fa-link" style={{ fontSize: '0.95rem', color: 'var(--text-muted)', opacity: 0.35 }}></i>
                          </div>

                          {/* Card Title */}
                          <h4 style={{ 
                            fontSize: '1.05rem', 
                            fontWeight: 800, 
                            color: 'var(--text-main)', 
                            marginBottom: '0.5rem',
                            lineHeight: 1.4,
                            wordBreak: 'break-word'
                          }}>
                            {link.title}
                          </h4>

                          {/* Card Description */}
                          <p style={{ 
                            fontSize: '0.82rem', 
                            color: 'var(--text-secondary)', 
                            lineHeight: 1.5,
                            marginBottom: '1rem',
                            wordBreak: 'break-word'
                          }}>
                            {link.description}
                          </p>
                        </div>

                        <div>
                          {/* Tags */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '1.25rem' }}>
                            {getTagsArray(link.tags).map(tag => (
                              <span 
                                key={tag} 
                                style={{ 
                                  fontSize: '0.7rem', 
                                  fontWeight: 500, 
                                  color: 'var(--text-muted)', 
                                  background: 'rgba(15, 23, 42, 0.04)',
                                  padding: '0.1rem 0.4rem',
                                  borderRadius: '4px'
                                }}
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>

                          {/* Action Buttons */}
                          <div style={{ display: 'flex', gap: '0.65rem' }}>
                            <a 
                              href={link.url} 
                              target="_blank" 
                              rel="noreferrer"
                              style={{
                                flexGrow: 1,
                                background: 'linear-gradient(135deg, var(--orange-light), var(--orange-primary))',
                                color: '#fff',
                                textDecoration: 'none',
                                textAlign: 'center',
                                padding: '0.55rem 1rem',
                                borderRadius: '10px',
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.4rem',
                                transition: 'var(--transition)',
                                boxShadow: '0 4px 10px rgba(255, 102, 0, 0.15)'
                              }}
                              onMouseOver={(e) => e.target.style.opacity = 0.9}
                              onMouseOut={(e) => e.target.style.opacity = 1}
                            >
                              <i className="fa-solid fa-up-right-from-square" style={{ fontSize: '0.75rem' }}></i>
                              Buka Tautan
                            </a>

                            <button
                              onClick={() => handleCopyLink(link.url, link.id)}
                              style={{
                                background: 'rgba(255, 102, 0, 0.06)',
                                border: '1px solid rgba(255, 102, 0, 0.15)',
                                color: 'var(--orange-dark)',
                                padding: '0.55rem 0.85rem',
                                borderRadius: '10px',
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.4rem',
                                transition: 'var(--transition)',
                                minWidth: '100px'
                              }}
                              onMouseOver={(e) => {
                                e.currentTarget.style.background = 'var(--orange-primary)';
                                e.currentTarget.style.color = '#fff';
                              }}
                              onMouseOut={(e) => {
                                e.currentTarget.style.background = 'rgba(255, 102, 0, 0.06)';
                                e.currentTarget.style.color = 'var(--orange-dark)';
                              }}
                            >
                              {copiedId === link.id ? (
                                <>
                                  <i className="fa-solid fa-check"></i>
                                  Tersalin!
                                </>
                              ) : (
                                <>
                                  <i className="fa-solid fa-copy"></i>
                                  Salin
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
