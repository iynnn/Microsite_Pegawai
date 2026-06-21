import React, { useState, useEffect, useMemo, useRef } from 'react';
import Chart from 'chart.js/auto';

export default function Dashboard({ petugasData = [], slsData = [] }) {
  // Filters State
  const [activeKecamatan, setActiveKecamatan] = useState('');
  const [activeDesa, setActiveDesa] = useState('');
  const [activePetugas, setActivePetugas] = useState('');
  const [petugasSearch, setPetugasSearch] = useState('');
  const [slsSearch, setSlsSearch] = useState('');
  
  // Tab charts state ('petugas' | 'sls')
  const [chartTab, setChartTab] = useState('petugas');

  // Chart instances tracking
  const chartRefs = {
    topPetugas: useRef(null),
    bottomPetugas: useRef(null),
    topSls: useRef(null),
    bottomSls: useRef(null)
  };
  const chartInstances = useRef({
    topPetugas: null,
    bottomPetugas: null,
    topSls: null,
    bottomSls: null
  });

  // Formatting Helpers
  const formatNumber = (num) => {
    return (num || 0).toLocaleString('id-ID');
  };

  const calculateProgressPercent = (total, open, draft) => {
    if (!total || total === 0) return 0;
    const progress = total - (open || 0) - (draft || 0);
    return Math.max(0, Math.min(100, (progress / total) * 100));
  };

  // 1. Cascading Filters List Population
  const kecamatansList = useMemo(() => {
    return [...new Set(slsData.map(s => s.nmkec).filter(Boolean))].sort();
  }, [slsData]);

  const desasList = useMemo(() => {
    let sourceData = slsData;
    if (activeKecamatan) {
      sourceData = slsData.filter(s => s.nmkec === activeKecamatan);
    }
    return [...new Set(sourceData.map(s => s.nmdesa).filter(Boolean))].sort();
  }, [slsData, activeKecamatan]);

  const petugasDropdownList = useMemo(() => {
    let sourceData = slsData;
    if (activeKecamatan) {
      sourceData = sourceData.filter(s => s.nmkec === activeKecamatan);
    }
    if (activeDesa) {
      sourceData = sourceData.filter(s => s.nmdesa === activeDesa);
    }

    const activeEmails = new Set(sourceData.map(s => s.username).filter(Boolean));
    const filtered = petugasData.filter(p => activeEmails.has(p.username));
    return [...filtered].sort((a, b) => (a.real_name || a.username).localeCompare(b.real_name || b.username));
  }, [petugasData, slsData, activeKecamatan, activeDesa]);

  // 2. Filter data datasets based on active cascading filters
  const filteredData = useMemo(() => {
    let filteredSls = slsData;
    let filteredPet = petugasData;

    // Apply location filters to SLS
    if (activeKecamatan) {
      filteredSls = filteredSls.filter(s => s.nmkec === activeKecamatan);
    }
    if (activeDesa) {
      filteredSls = filteredSls.filter(s => s.nmdesa === activeDesa);
    }
    if (activePetugas) {
      filteredSls = filteredSls.filter(s => s.username === activePetugas);
    }

    // Sync Petugas lists
    if (activePetugas) {
      filteredPet = petugasData.filter(p => p.username === activePetugas);
    } else {
      const activeEmails = new Set(filteredSls.map(s => s.username));
      filteredPet = petugasData.filter(p => activeEmails.has(p.username));
    }

    return { filteredSls, filteredPet };
  }, [petugasData, slsData, activeKecamatan, activeDesa, activePetugas]);

  // 3. Stats Aggregations
  const stats = useMemo(() => {
    const { filteredSls, filteredPet } = filteredData;
    
    const totalPet = filteredPet.length;
    const totalSlsCount = filteredSls.length;

    let totalTarget = 0;
    let totalOpen = 0;
    let totalDraft = 0;
    let totalSubmitted = 0;
    let totalApproved = 0;
    let totalRejected = 0;

    filteredSls.forEach(s => {
      totalTarget += (s.totalRegion || 0);
      totalOpen += (s.OPEN || 0);
      totalDraft += (s.DRAFT || 0);
      totalSubmitted += (s["SUBMITTED BY Pencacah"] || 0) + (s["SUBMITTED RESPONDENT"] || 0);
      totalApproved += (s["APPROVED BY Pengawas"] || 0);
      totalRejected += (s["REJECTED BY Pengawas"] || 0) + (s["REJECTED BY Admin Kabupaten"] || 0);
    });

    const overallProgress = totalTarget - totalOpen - totalDraft;
    const overallPct = calculateProgressPercent(totalTarget, totalOpen, totalDraft);

    return {
      totalPet,
      totalSlsCount,
      totalTarget,
      totalOpen,
      totalDraft,
      totalSubmitted,
      totalApproved,
      totalRejected,
      overallProgress,
      overallPct
    };
  }, [filteredData]);

  // 4. Officer Location string resolver
  const getOfficerLocations = (username) => {
    const officerSls = slsData.filter(s => s.username === username);
    const locs = [...new Set(officerSls.map(s => {
      if (s.nmkec && s.nmdesa) {
        return `${s.nmkec} (${s.nmdesa})`;
      }
      return s.nmkec || s.nmdesa || '';
    }).filter(Boolean))];
    return locs.join(', ') || 'Lokasi tidak diketahui';
  };

  // 5. Filter lists by Text Search Queries
  const searchFilteredPetugas = useMemo(() => {
    const { filteredPet } = filteredData;
    const sourceList = petugasSearch ? petugasData : filteredPet;
    const filtered = sourceList.filter(p => 
      (p.real_name || '').toLowerCase().includes(petugasSearch.toLowerCase()) ||
      (p.username || '').toLowerCase().includes(petugasSearch.toLowerCase())
    );
    return [...filtered].sort((a, b) => (a.real_name || a.username).localeCompare(b.real_name || b.username));
  }, [petugasData, filteredData, petugasSearch]);

  const searchFilteredSLS = useMemo(() => {
    const { filteredSls } = filteredData;
    if (!slsSearch) return filteredSls;
    return filteredSls.filter(s => 
      String(s.regionCode || '').toLowerCase().includes(slsSearch.toLowerCase()) ||
      (s.nmsls || '').toLowerCase().includes(slsSearch.toLowerCase()) ||
      (s.nmdesa || '').toLowerCase().includes(slsSearch.toLowerCase())
    );
  }, [filteredData, slsSearch]);

  // 6. Handle click on an officer list item
  const handleSelectPetugas = (username) => {
    if (activePetugas === username) {
      setActivePetugas(''); // Toggle off
    } else {
      setActivePetugas(username);

      // Reset location filter if officer does not work in the active selection area
      if (activeKecamatan || activeDesa) {
        const officerSls = slsData.filter(s => s.username === username);
        const worksInSelectedLoc = officerSls.some(s => {
          let match = true;
          if (activeKecamatan && s.nmkec !== activeKecamatan) match = false;
          if (activeDesa && s.nmdesa !== activeDesa) match = false;
          return match;
        });
        if (!worksInSelectedLoc) {
          setActiveKecamatan('');
          setActiveDesa('');
        }
      }
      setPetugasSearch('');
    }
  };

  // Reset all cascading and text searches
  const handleResetFilters = () => {
    setActiveKecamatan('');
    setActiveDesa('');
    setActivePetugas('');
    setPetugasSearch('');
    setSlsSearch('');
  };

  // 7. Interactive table row click callbacks
  const handleKecamatanRowClick = (kecName) => {
    setActiveKecamatan(kecName);
    setActiveDesa('');
    setActivePetugas('');
    setPetugasSearch('');
  };

  const handleDesaRowClick = (desaName) => {
    setActiveDesa(desaName);
    setActivePetugas('');
    setPetugasSearch('');
  };

  // 8. Aggregate SLS summary for table views
  const kecamatanSummaryList = useMemo(() => {
    const kecMap = {};
    slsData.forEach(s => {
      const nmkec = s.nmkec || 'Kecamatan Tidak Diketahui';
      if (!kecMap[nmkec]) {
        kecMap[nmkec] = { name: nmkec, total: 0, open: 0, draft: 0 };
      }
      kecMap[nmkec].total += (s.totalRegion || 0);
      kecMap[nmkec].open += (s.OPEN || 0);
      kecMap[nmkec].draft += (s.DRAFT || 0);
    });
    return Object.values(kecMap)
      .map(k => ({ ...k, pct: calculateProgressPercent(k.total, k.open, k.draft) }))
      .sort((a, b) => b.pct - a.pct);
  }, [slsData]);

  const desaSummaryList = useMemo(() => {
    const { filteredSls } = filteredData;
    const desaMap = {};
    filteredSls.forEach(s => {
      const nmdesa = s.nmdesa || 'Nama Desa Tidak Diketahui';
      if (!desaMap[nmdesa]) {
        desaMap[nmdesa] = { name: nmdesa, total: 0, open: 0, draft: 0 };
      }
      desaMap[nmdesa].total += (s.totalRegion || 0);
      desaMap[nmdesa].open += (s.OPEN || 0);
      desaMap[nmdesa].draft += (s.DRAFT || 0);
    });
    return Object.values(desaMap)
      .map(d => ({ ...d, pct: calculateProgressPercent(d.total, d.open, d.draft) }))
      .sort((a, b) => b.pct - a.pct);
  }, [filteredData]);

  // 9. Chart Rendering Logic with Chart.js
  useEffect(() => {
    const { filteredSls, filteredPet } = filteredData;
    
    // Set Font defaults for Chart.js
    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.color = '#475569';

    // A. Destroy existing chart instances first to prevent duplicates
    Object.keys(chartInstances.current).forEach(key => {
      if (chartInstances.current[key]) {
        chartInstances.current[key].destroy();
        chartInstances.current[key] = null;
      }
    });

    if (chartTab === 'petugas') {
      // 1. Data Prep for Petugas
      const petugasWithProgress = filteredPet.map(p => ({
        label: p.real_name || p.username.split('@')[0],
        pct: calculateProgressPercent(p.total, p.OPEN, p.DRAFT)
      }));

      const top10Petugas = [...petugasWithProgress].sort((a, b) => b.pct - a.pct).slice(0, 10);
      const bottom10Petugas = [...petugasWithProgress].sort((a, b) => a.pct - b.pct).slice(0, 10);

      // Create Top 10 Petugas Chart
      if (chartRefs.topPetugas.current) {
        chartInstances.current.topPetugas = new Chart(chartRefs.topPetugas.current, {
          type: 'bar',
          data: {
            labels: top10Petugas.map(p => p.label),
            datasets: [{
              label: 'Progress (%)',
              data: top10Petugas.map(p => p.pct),
              backgroundColor: 'rgba(22, 163, 74, 0.75)',
              borderColor: '#16a34a',
              borderWidth: 1,
              borderRadius: 6
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { min: 0, max: 100, grid: { color: 'rgba(15, 23, 42, 0.05)' } },
              y: { grid: { display: false } }
            }
          }
        });
      }

      // Create Bottom 10 Petugas Chart
      if (chartRefs.bottomPetugas.current) {
        chartInstances.current.bottomPetugas = new Chart(chartRefs.bottomPetugas.current, {
          type: 'bar',
          data: {
            labels: bottom10Petugas.map(p => p.label),
            datasets: [{
              label: 'Progress (%)',
              data: bottom10Petugas.map(p => p.pct),
              backgroundColor: 'rgba(239, 68, 68, 0.75)',
              borderColor: '#ef4444',
              borderWidth: 1,
              borderRadius: 6
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { min: 0, max: 100, grid: { color: 'rgba(15, 23, 42, 0.05)' } },
              y: { grid: { display: false } }
            }
          }
        });
      }
    } else {
      // 2. Data Prep for SLS
      const slsWithProgress = filteredSls.map(s => ({
        label: (s.nmsls || String(s.regionCode).slice(-8)).replace('DUSUN', 'DS.').replace('KELOMPOK', 'KLP.'),
        pct: calculateProgressPercent(s.totalRegion, s.OPEN, s.DRAFT)
      }));

      const top10Sls = [...slsWithProgress].sort((a, b) => b.pct - a.pct).slice(0, 10);
      const bottom10Sls = [...slsWithProgress].sort((a, b) => a.pct - b.pct).slice(0, 10);

      // Create Top 10 SLS Chart
      if (chartRefs.topSls.current) {
        chartInstances.current.topSls = new Chart(chartRefs.topSls.current, {
          type: 'bar',
          data: {
            labels: top10Sls.map(s => s.label),
            datasets: [{
              label: 'Progress (%)',
              data: top10Sls.map(s => s.pct),
              backgroundColor: 'rgba(255, 102, 0, 0.75)',
              borderColor: '#ff6600',
              borderWidth: 1,
              borderRadius: 6
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { grid: { display: false } },
              y: { min: 0, max: 100, grid: { color: 'rgba(15, 23, 42, 0.05)' } }
            }
          }
        });
      }

      // Create Bottom 10 SLS Chart
      if (chartRefs.bottomSls.current) {
        chartInstances.current.bottomSls = new Chart(chartRefs.bottomSls.current, {
          type: 'bar',
          data: {
            labels: bottom10Sls.map(s => s.label),
            datasets: [{
              label: 'Progress (%)',
              data: bottom10Sls.map(s => s.pct),
              backgroundColor: 'rgba(100, 116, 139, 0.75)',
              borderColor: '#64748b',
              borderWidth: 1,
              borderRadius: 6
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { grid: { display: false } },
              y: { min: 0, max: 100, grid: { color: 'rgba(15, 23, 42, 0.05)' } }
            }
          }
        });
      }
    }

    // Cleanup on unmount or re-render
    return () => {
      Object.keys(chartInstances.current).forEach(key => {
        if (chartInstances.current[key]) {
          chartInstances.current[key].destroy();
          chartInstances.current[key] = null;
        }
      });
    };
  }, [filteredData, chartTab]);

  return (
    <>
      {/* Stats Grid (Row 1: Primary Targets) */}
      <div className="stats-grid">
        <div className="glass-card stat-card">
          <i className="fa-solid fa-user-gear stat-icon"></i>
          <span className="stat-label">Total Petugas</span>
          <span className="stat-value">{formatNumber(stats.totalPet)}</span>
        </div>

        <div className="glass-card stat-card">
          <i className="fa-solid fa-map-location stat-icon"></i>
          <span className="stat-label">Total SLS/Wilayah</span>
          <span className="stat-value">{formatNumber(stats.totalSlsCount)}</span>
        </div>

        <div className="glass-card stat-card">
          <i className="fa-solid fa-clipboard-list stat-icon"></i>
          <span className="stat-label">Total Target</span>
          <span className="stat-value">{formatNumber(stats.totalTarget)}</span>
        </div>
      </div>

      {/* Progress Pengerjaan Card (Row 2: Full Width) */}
      <div className="glass-card stat-card progress-stat" style={{ marginTop: '1.25rem' }}>
        <div className="progress-stat-header">
          <span className="stat-label">Progress Pengerjaan</span>
          <span className="stat-value" style={{ color: 'var(--orange-primary)' }}>
            {stats.overallPct.toFixed(2)}%
          </span>
        </div>
        <div className="overall-progress-bar-container">
          <div className="overall-progress-bar-fill" style={{ width: `${stats.overallPct}%` }}></div>
        </div>
        <div className="progress-subtext">
          <span>{formatNumber(stats.overallProgress)} / {formatNumber(stats.totalTarget)} selesai</span>
          <span>Status selain OPEN & DRAFT</span>
        </div>
      </div>


      {/* Stats Grid (Row 2: Status Breakdowns) */}
      <div className="stats-grid-5" style={{ marginTop: '-0.75rem' }}>
        <div className="glass-card stat-card" style={{ minHeight: '100px', padding: '1rem 1.25rem' }}>
          <i className="fa-solid fa-folder-open stat-icon" style={{ fontSize: '1.5rem' }}></i>
          <span className="stat-label" style={{ fontSize: '0.75rem' }}>Total Open</span>
          <span className="stat-value" style={{ fontSize: '1.5rem', color: 'var(--text-secondary)' }}>
            {formatNumber(stats.totalOpen)}
          </span>
        </div>

        <div className="glass-card stat-card" style={{ minHeight: '100px', padding: '1rem 1.25rem' }}>
          <i className="fa-solid fa-pen-to-square stat-icon" style={{ fontSize: '1.5rem', color: '#d97706' }}></i>
          <span className="stat-label" style={{ fontSize: '0.75rem' }}>Total Draft</span>
          <span className="stat-value" style={{ fontSize: '1.5rem', color: '#d97706' }}>
            {formatNumber(stats.totalDraft)}
          </span>
        </div>

        <div className="glass-card stat-card" style={{ minHeight: '100px', padding: '1rem 1.25rem' }}>
          <i className="fa-solid fa-paper-plane stat-icon" style={{ fontSize: '1.5rem', color: '#2563eb' }}></i>
          <span className="stat-label" style={{ fontSize: '0.75rem' }}>Total Submitted</span>
          <span className="stat-value" style={{ fontSize: '1.5rem', color: '#2563eb' }}>
            {formatNumber(stats.totalSubmitted)}
          </span>
        </div>

        <div className="glass-card stat-card" style={{ minHeight: '100px', padding: '1rem 1.25rem' }}>
          <i className="fa-solid fa-circle-check stat-icon" style={{ fontSize: '1.5rem', color: '#16a34a' }}></i>
          <span className="stat-label" style={{ fontSize: '0.75rem' }}>Total Approved</span>
          <span className="stat-value" style={{ fontSize: '1.5rem', color: '#16a34a' }}>
            {formatNumber(stats.totalApproved)}
          </span>
        </div>

        <div className="glass-card stat-card" style={{ minHeight: '100px', padding: '1rem 1.25rem' }}>
          <i className="fa-solid fa-circle-xmark stat-icon" style={{ fontSize: '1.5rem', color: '#dc2626' }}></i>
          <span className="stat-label" style={{ fontSize: '0.75rem' }}>Total Rejected</span>
          <span className="stat-value" style={{ fontSize: '1.5rem', color: '#dc2626' }}>
            {formatNumber(stats.totalRejected)}
          </span>
        </div>
      </div>

      {/* Cascading Location Filter Card */}
      <div className="glass-card filter-card">
        <div className="filter-group">
          <label htmlFor="filter-kecamatan"><i className="fa-solid fa-map"></i> Pilih Kecamatan</label>
          <select 
            id="filter-kecamatan" 
            className="filter-select"
            value={activeKecamatan}
            onChange={(e) => {
              setActiveKecamatan(e.target.value);
              setActiveDesa('');
              setActivePetugas('');
              setPetugasSearch('');
            }}
          >
            <option value="">Semua Kecamatan</option>
            {kecamatansList.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        </div>
        
        <div className="filter-group">
          <label htmlFor="filter-desa"><i className="fa-solid fa-tree-city"></i> Pilih Desa / Kelurahan</label>
          <select 
            id="filter-desa" 
            className="filter-select"
            value={activeDesa}
            onChange={(e) => {
              setActiveDesa(e.target.value);
              setActivePetugas('');
              setPetugasSearch('');
            }}
          >
            <option value="">Semua Desa / Kelurahan</option>
            {desasList.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>

        <div className="filter-group">
          <label htmlFor="filter-petugas"><i className="fa-solid fa-user-tie"></i> Pilih Petugas</label>
          <select 
            id="filter-petugas" 
            className="filter-select"
            value={activePetugas}
            onChange={(e) => {
              setActivePetugas(e.target.value);
              setPetugasSearch('');
            }}
          >
            <option value="">Semua Petugas</option>
            {petugasDropdownList.map(p => {
              const displayName = p.real_name ? `${p.real_name} (${p.username.split('@')[0]})` : p.username;
              return <option key={p.username} value={p.username}>{displayName}</option>;
            })}
          </select>
        </div>

        <button className="reset-filter-btn" onClick={handleResetFilters}>
          <i className="fa-solid fa-filter-circle-xmark"></i>
          Reset Filter
        </button>
      </div>

      {/* Visual Charts Ranking Card */}
      <div className="glass-card charts-section-card">
        <div className="charts-section-header">
          <div className="charts-section-title">
            <i className="fa-solid fa-chart-simple"></i>
            Analisis Visual & Ranking
          </div>
          <div className="charts-tabs">
            <button 
              className={`charts-tab-btn ${chartTab === 'petugas' ? 'active' : ''}`}
              onClick={() => setChartTab('petugas')}
            >
              Analisis Petugas
            </button>
            <button 
              className={`charts-tab-btn ${chartTab === 'sls' ? 'active' : ''}`}
              onClick={() => setChartTab('sls')}
            >
              Analisis Wilayah (SLS)
            </button>
          </div>
        </div>

        {chartTab === 'petugas' ? (
          /* Petugas charts */
          <div className="chart-container-grid">
            <div className="chart-wrapper">
              <h3>Top 10 Petugas (Progress Tertinggi) <i className="fa-solid fa-arrow-trend-up" style={{ color: '#16a34a' }}></i></h3>
              <div className="chart-canvas-container">
                <canvas ref={chartRefs.topPetugas}></canvas>
              </div>
            </div>
            <div className="chart-wrapper">
              <h3>Bottom 10 Petugas (Progress Terendah) <i className="fa-solid fa-arrow-trend-down" style={{ color: '#dc2626' }}></i></h3>
              <div className="chart-canvas-container">
                <canvas ref={chartRefs.bottomPetugas}></canvas>
              </div>
            </div>
          </div>
        ) : (
          /* SLS charts */
          <div className="chart-container-grid">
            <div className="chart-wrapper">
              <h3>Top 10 SLS (Progress Tertinggi) <i className="fa-solid fa-arrow-up-wide-short" style={{ color: '#16a34a' }}></i></h3>
              <div className="chart-canvas-container">
                <canvas ref={chartRefs.topSls}></canvas>
              </div>
            </div>
            <div className="chart-wrapper">
              <h3>Bottom 10 SLS (Progress Terendah) <i className="fa-solid fa-arrow-down-wide-short" style={{ color: '#dc2626' }}></i></h3>
              <div className="chart-canvas-container">
                <canvas ref={chartRefs.bottomSls}></canvas>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Workspace Panels */}
      <div className="workspace">
        
        {/* Left Column Panel: Petugas list */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="panel-header">
            <div className="panel-title">
              <i className="fa-solid fa-user-tie"></i>
              {petugasSearch ? (
                <span>Hasil Pencarian Petugas</span>
              ) : activeDesa ? (
                <span>Petugas di Desa {activeDesa}</span>
              ) : activeKecamatan ? (
                <span>Petugas di Kec. {activeKecamatan}</span>
              ) : (
                <span>Daftar Petugas</span>
              )}
            </div>
            <div className="search-box">
              <i className="fa-solid fa-magnifying-glass"></i>
              <input 
                type="text" 
                placeholder="Cari nama atau email petugas..."
                value={petugasSearch}
                onChange={(e) => setPetugasSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="scroll-container" style={{ flexGrow: 1 }}>
            {searchFilteredPetugas.length === 0 ? (
              <div className="empty-state">
                <i className="fa-solid fa-user-slash"></i>
                <span>Tidak ada petugas ditemukan</span>
              </div>
            ) : (
              searchFilteredPetugas.map(p => {
                const pct = calculateProgressPercent(p.total, p.OPEN, p.DRAFT);
                const isActive = activePetugas === p.username;
                const submittedCount = (p["SUBMITTED BY Pencacah"] || 0) + (p["SUBMITTED RESPONDENT"] || 0);
                const approvedCount = p["APPROVED BY Pengawas"] || 0;
                const rejectedCount = (p["REJECTED BY Pengawas"] || 0) + (p["REJECTED BY Admin Kabupaten"] || 0);

                return (
                  <div 
                    key={p.username}
                    className={`petugas-card ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectPetugas(p.username)}
                  >
                    <div className="petugas-card-header">
                      <div className="petugas-name" title={p.username}>{p.real_name || p.username}</div>
                      <div className="petugas-badge">{p.role || 'Pencacah'}</div>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '-0.25rem', marginBottom: '0.25rem', wordBreak: 'break-all' }}>
                      <i className="fa-regular fa-envelope"></i> {p.username}
                    </div>
                    
                    {p.pml_name && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem', display: 'flex', alignItem: 'center', gap: '0.35rem' }}>
                        <i className="fa-solid fa-user-shield" style={{ color: 'var(--orange-primary)', opacity: 0.8, fontSize: '0.7rem', width: '12px' }}></i>
                        <span>PML: {p.pml_name}</span>
                      </div>
                    )}
                    
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.6rem', display: 'flex', alignItems: 'flex-start', gap: '0.35rem' }}>
                      <i className="fa-solid fa-map-location-dot" style={{ marginTop: '0.15rem', color: 'var(--orange-primary)', opacity: 0.8, width: '12px' }}></i>
                      <span style={{ lineHeight: 1.2 }}>{getOfficerLocations(p.username)}</span>
                    </div>

                    <div className="progress-section" style={{ marginBottom: '0.6rem' }}>
                      <div className="progress-bar-wrapper">
                        <div className="progress-bar-fill" style={{ width: `${pct}%` }}></div>
                      </div>
                      <div className="progress-pct">{pct.toFixed(1)}%</div>
                    </div>

                    <div className="petugas-card-stats">
                      <div className="mini-stat">
                        <div className="mini-stat-label">Target</div>
                        <div className="mini-stat-val">{formatNumber(p.total)}</div>
                      </div>
                      <div className="mini-stat">
                        <div className="mini-stat-label" style={{ color: 'var(--text-muted)' }}>Open</div>
                        <div className="mini-stat-val val-open">{formatNumber(p.OPEN)}</div>
                      </div>
                      <div className="mini-stat">
                        <div className="mini-stat-label" style={{ color: '#d97706' }}>Draft</div>
                        <div className="mini-stat-val val-draft">{formatNumber(p.DRAFT)}</div>
                      </div>
                      <div className="mini-stat">
                        <div className="mini-stat-label" style={{ color: '#2563eb' }}>Submit</div>
                        <div className="mini-stat-val val-submitted">{formatNumber(submittedCount)}</div>
                      </div>
                      <div className="mini-stat">
                        <div className="mini-stat-label" style={{ color: '#16a34a' }}>Appr</div>
                        <div className="mini-stat-val val-approved">{formatNumber(approvedCount)}</div>
                      </div>
                      <div className="mini-stat">
                        <div className="mini-stat-label" style={{ color: '#dc2626' }}>Rej</div>
                        <div className="mini-stat-val val-rejected">{formatNumber(rejectedCount)}</div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column Panel: Dynamic SLS detail grids or summary progress tables */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          
          {/* Header titles depends on selected scopes */}
          <div className="panel-header">
            <div className="panel-title">
              <i className="fa-solid fa-location-crosshairs"></i>
              {activePetugas ? (
                <span>Wilayah Kerja: {petugasData.find(x => x.username === activePetugas)?.real_name || activePetugas}</span>
              ) : activeDesa ? (
                <span>Rincian SLS di Desa {activeDesa}</span>
              ) : activeKecamatan ? (
                <span>Progress Per Desa di Kec. {activeKecamatan}</span>
              ) : (
                <span>Progress Per Kecamatan</span>
              )}
            </div>
            
            {(activePetugas || activeDesa) && (
              <div className="search-box">
                <i className="fa-solid fa-magnifying-glass"></i>
                <input 
                  type="text" 
                  placeholder="Cari SLS atau nama desa..."
                  value={slsSearch}
                  onChange={(e) => setSlsSearch(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="scroll-container" style={{ flexGrow: 1 }}>
            
            {/* Scenario 1: Petugas or Desa selected -> Display SLS Cards */}
            {activePetugas || activeDesa ? (
              searchFilteredSLS.length === 0 ? (
                <div className="empty-state">
                  <i className="fa-solid fa-map-pin"></i>
                  <span>Tidak ada wilayah (SLS) ditemukan</span>
                </div>
              ) : (
                searchFilteredSLS.map(s => {
                  const pct = calculateProgressPercent(s.totalRegion, s.OPEN, s.DRAFT);
                  const locLabel = [s.nmdesa, s.nmkec].filter(Boolean).join(', ');

                  return (
                    <div key={s.regionCode} className="sls-card">
                      <div className="sls-card-header">
                        <div className="sls-code">
                          <i className="fa-solid fa-layer-group"></i>
                          <div>
                            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>
                              {s.nmsls || 'Nama SLS Tidak Diketahui'}
                            </div>
                            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                              ID: {s.regionCode} {locLabel && <> &middot; <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{locLabel}</span></>}
                            </div>
                          </div>
                        </div>
                        <div className="sls-officer" title={s.username}>
                          <i className="fa-regular fa-user"></i> {petugasData.find(x => x.username === s.username)?.real_name || s.username}
                        </div>
                      </div>

                      <div className="progress-section" style={{ marginBottom: '0.75rem' }}>
                        <div className="progress-bar-wrapper">
                          <div className="progress-bar-fill" style={{ width: `${pct}%` }}></div>
                        </div>
                        <div className="progress-pct">{pct.toFixed(1)}%</div>
                      </div>

                      <div className="status-grid">
                        <div className="status-item">
                          <div className="status-name">Total</div>
                          <div className="status-val">{s.totalRegion || 0}</div>
                        </div>
                        <div className="status-item">
                          <div className="status-name">Open</div>
                          <div className="status-val val-open">{s.OPEN || 0}</div>
                        </div>
                        <div className="status-item">
                          <div className="status-name">Draft</div>
                          <div className="status-val val-draft">{s.DRAFT || 0}</div>
                        </div>
                        <div className="status-item">
                          <div className="status-name">Approved</div>
                          <div className="status-val val-approved">{s["APPROVED BY Pengawas"] || 0}</div>
                        </div>
                        <div className="status-item" style={{ gridColumn: 'span 2' }}>
                          <div className="status-name">Submitted (Pencacah)</div>
                          <div className="status-val val-submitted">{s["SUBMITTED BY Pencacah"] || 0}</div>
                        </div>
                        <div className="status-item">
                          <div className="status-name">Rejected</div>
                          <div className="status-val val-rejected">{s["REJECTED BY Pengawas"] || 0}</div>
                        </div>
                        <div className="status-item">
                          <div className="status-name">Revoked</div>
                          <div className="status-val">{s["REVOKED BY Pengawas"] || 0}</div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )
            ) : activeKecamatan ? (
              /* Scenario 2: Kecamatan selected -> Display Desa Summary Table */
              <div className="progress-table-container">
                <table className="progress-table">
                  <thead>
                    <tr>
                      <th>Desa / Kelurahan</th>
                      <th>Progress</th>
                      <th style={{ textAlign: 'right' }}>Selesai / Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {desaSummaryList.map(d => {
                      const finished = d.total - d.open - d.draft;
                      return (
                        <tr key={d.name} onClick={() => handleDesaRowClick(d.name)}>
                          <td>{d.name}</td>
                          <td style={{ width: '50%' }}>
                            <div className="progress-section" style={{ gap: '0.75rem' }}>
                              <div className="progress-bar-wrapper">
                                <div className="progress-bar-fill" style={{ width: `${d.pct}%` }}></div>
                              </div>
                              <span className="progress-pct" style={{ minWidth: '45px' }}>{d.pct.toFixed(1)}%</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600 }}>
                            {formatNumber(finished)} / {formatNumber(d.total)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              /* Scenario 3: Default View -> Display Kecamatan Summary Table */
              <div className="progress-table-container">
                <table className="progress-table">
                  <thead>
                    <tr>
                      <th>Kecamatan</th>
                      <th>Progress</th>
                      <th style={{ textAlign: 'right' }}>Selesai / Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kecamatanSummaryList.map(k => {
                      const finished = k.total - k.open - k.draft;
                      return (
                        <tr key={k.name} onClick={() => handleKecamatanRowClick(k.name)}>
                          <td>{k.name}</td>
                          <td style={{ width: '50%' }}>
                            <div className="progress-section" style={{ gap: '0.75rem' }}>
                              <div className="progress-bar-wrapper">
                                <div className="progress-bar-fill" style={{ width: `${k.pct}%` }}></div>
                              </div>
                              <span className="progress-pct" style={{ minWidth: '45px' }}>{k.pct.toFixed(1)}%</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600 }}>
                            {formatNumber(finished)} / {formatNumber(k.total)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        </div>

      </div>
    </>
  );
}
