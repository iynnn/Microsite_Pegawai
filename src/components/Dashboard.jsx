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
  // Chart analysis options (v1.2.0)
  const [chartMetric, setChartMetric] = useState('pct'); // 'pct' | 'dokumen'
  const [chartTopN, setChartTopN] = useState(10);

  // PML Dashboard States
  const [dashboardMode, setDashboardMode] = useState('ppl'); // 'ppl' | 'pml'
  const [calcMode, setCalcMode] = useState('dinamis'); // 'dinamis' | 'statis'
  const [pmlSearch, setPmlSearch] = useState('');
  const [activePml, setActivePml] = useState('');
  const [expandedPpl, setExpandedPpl] = useState({});
  const [showPmlNotice, setShowPmlNotice] = useState(true);
  const [showPplNotice, setShowPplNotice] = useState(true);

  const togglePplExpanded = (username) => {
    setExpandedPpl(prev => ({ ...prev, [username]: !prev[username] }));
  };

  // Chart instances tracking
  const chartRefs = {
    topPetugas: useRef(null),
    bottomPetugas: useRef(null),
    topSls: useRef(null),
    bottomSls: useRef(null),
    topPml: useRef(null),
    bottomPml: useRef(null)
  };
  const chartInstances = useRef({
    topPetugas: null,
    bottomPetugas: null,
    topSls: null,
    bottomSls: null,
    topPml: null,
    bottomPml: null
  });

  // Formatting Helpers
  const formatNumber = (num) => {
    return (num || 0).toLocaleString('id-ID');
  };

  const calculateProgressPercent = (total, open, draft, staticTotal = null) => {
    const denom = (calcMode === 'statis' && staticTotal) ? staticTotal : total;
    if (!denom || denom === 0) return 0;
    const progress = total - (open || 0) - (draft || 0);
    return Math.max(0, Math.min(100, (progress / denom) * 100));
  };

  // Group petugasData by PML (Pengawas Lapangan)
  const pmlGroups = useMemo(() => {
    const groups = {};
    petugasData.forEach(p => {
      const pml = p.pml_name ? p.pml_name.trim() : '';
      if (!pml || pml.toLowerCase() === 'tanpa pml') return; // Skip if empty or 'Tanpa PML'
      if (!groups[pml]) {
        groups[pml] = {
          pmlName: pml,
          pplCount: 0,
          total: 0,
          OPEN: 0,
          DRAFT: 0,
          submitted: 0,
          approved: 0,
          rejected: 0,
          petugasList: []
        };
      }
      const submittedCount = (p["SUBMITTED BY Pencacah"] || 0) + (p["SUBMITTED RESPONDENT"] || 0);
      const approvedCount = p["APPROVED BY Pengawas"] || 0;
      const rejectedCount = (p["REJECTED BY Pengawas"] || 0) + (p["REJECTED BY Admin Kabupaten"] || 0);

      groups[pml].pplCount += 1;
      groups[pml].total += (calcMode === 'statis' ? (p.total_static || p.total) : p.total) || 0;
      groups[pml].OPEN += (p.OPEN || 0);
      groups[pml].DRAFT += (p.DRAFT || 0);
      groups[pml].submitted += submittedCount;
      groups[pml].approved += approvedCount;
      groups[pml].rejected += rejectedCount;
      
      const officerSls = slsData.filter(s => s.username === p.username);

      groups[pml].petugasList.push({
        ...p,
        submittedCount,
        approvedCount,
        rejectedCount,
        progress: calculateProgressPercent(p.total, p.OPEN, p.DRAFT, p.total_static),
        slsList: officerSls
      });
    });

    // Sort petugas list inside each PML
    Object.keys(groups).forEach(pml => {
      groups[pml].petugasList.sort((a, b) => (a.real_name || a.username).localeCompare(b.real_name || b.username));
    });

    // Convert to array and sort
    return Object.values(groups).sort((a, b) => {
      return a.pmlName.localeCompare(b.pmlName);
    });
  }, [petugasData, slsData, calcMode]);

  // Manage dynamic background classes for PPL / PML modes on document body
  useEffect(() => {
    if (dashboardMode === 'pml') {
      document.body.classList.add('mode-pml-active');
    } else {
      document.body.classList.remove('mode-pml-active');
    }
    return () => {
      document.body.classList.remove('mode-pml-active');
    };
  }, [dashboardMode]);

  // Manage dynamic background classes for Statis / Dinamis calculation modes
  useEffect(() => {
    if (calcMode === 'statis') {
      document.body.classList.add('mode-statis-active');
    } else {
      document.body.classList.remove('mode-statis-active');
    }
    return () => {
      document.body.classList.remove('mode-statis-active');
    };
  }, [calcMode]);

  const filteredPmlGroups = useMemo(() => {
    if (!pmlSearch.trim()) return pmlGroups;
    return pmlGroups.filter(g => g.pmlName.toLowerCase().includes(pmlSearch.toLowerCase()));
  }, [pmlGroups, pmlSearch]);

  const selectedPmlData = useMemo(() => {
    return pmlGroups.find(g => g.pmlName === activePml) || null;
  }, [pmlGroups, activePml]);

  // 1. Cascading Filters List Population
  const kecamatansList = useMemo(() => {
    let sourceData = slsData;
    if (dashboardMode === 'pml' && activePml) {
      const ppls = petugasData.filter(p => p.pml_name === activePml).map(p => p.username);
      sourceData = slsData.filter(s => ppls.includes(s.username));
    }
    return [...new Set(sourceData.map(s => s.nmkec).filter(Boolean))].sort();
  }, [slsData, dashboardMode, activePml, petugasData]);

  const desasList = useMemo(() => {
    let sourceData = slsData;
    if (dashboardMode === 'pml' && activePml) {
      const ppls = petugasData.filter(p => p.pml_name === activePml).map(p => p.username);
      sourceData = slsData.filter(s => ppls.includes(s.username));
    }
    if (activeKecamatan) {
      sourceData = sourceData.filter(s => s.nmkec === activeKecamatan);
    }
    return [...new Set(sourceData.map(s => s.nmdesa).filter(Boolean))].sort();
  }, [slsData, activeKecamatan, dashboardMode, activePml, petugasData]);

  const petugasDropdownList = useMemo(() => {
    let sourceData = slsData;
    if (dashboardMode === 'pml' && activePml) {
      const ppls = petugasData.filter(p => p.pml_name === activePml).map(p => p.username);
      sourceData = slsData.filter(s => ppls.includes(s.username));
    }
    if (activeKecamatan) {
      sourceData = sourceData.filter(s => s.nmkec === activeKecamatan);
    }
    if (activeDesa) {
      sourceData = sourceData.filter(s => s.nmdesa === activeDesa);
    }

    const activeEmails = new Set(sourceData.map(s => s.username).filter(Boolean));
    const filtered = petugasData.filter(p => activeEmails.has(p.username));
    return [...filtered].sort((a, b) => (a.real_name || a.username).localeCompare(b.real_name || b.username));
  }, [petugasData, slsData, activeKecamatan, activeDesa, dashboardMode, activePml]);

  // 2. Filter data datasets based on active cascading filters
  const filteredData = useMemo(() => {
    let filteredSls = slsData;
    let filteredPet = petugasData;

    // If in PML mode and a PML is selected, narrow down our source data to PPLs of this PML!
    if (dashboardMode === 'pml' && activePml) {
      filteredPet = petugasData.filter(p => p.pml_name === activePml);
      const pmlEmails = new Set(filteredPet.map(p => p.username));
      filteredSls = slsData.filter(s => pmlEmails.has(s.username));
    }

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
    } else if (dashboardMode === 'pml' && activePml) {
      const activeEmails = new Set(filteredSls.map(s => s.username));
      filteredPet = petugasData.filter(p => p.pml_name === activePml && activeEmails.has(p.username));
    } else {
      const activeEmails = new Set(filteredSls.map(s => s.username));
      filteredPet = petugasData.filter(p => activeEmails.has(p.username));
    }

    return { filteredSls, filteredPet };
  }, [petugasData, slsData, activeKecamatan, activeDesa, activePetugas, dashboardMode, activePml]);

  // 3. Stats Aggregations
  const stats = useMemo(() => {
    const { filteredSls, filteredPet } = filteredData;
    const totalPet = filteredPet.length;
    const totalSlsCount = filteredSls.length;
    let totalTarget = 0;
    let totalTargetDynamic = 0;
    let totalOpen = 0;
    let totalDraft = 0;
    let totalSubmitted = 0;
    let totalApproved = 0;
    let totalRejected = 0;

    filteredSls.forEach(s => {
      const tgt = (calcMode === 'statis' ? (s.totalRegion_static || s.totalRegion) : s.totalRegion) || 0;
      totalTarget += tgt;
      totalTargetDynamic += (s.totalRegion || 0);
      totalOpen += (s.OPEN || 0);
      totalDraft += (s.DRAFT || 0);
      totalSubmitted += (s["SUBMITTED BY Pencacah"] || 0) + (s["SUBMITTED RESPONDENT"] || 0);
      totalApproved += (s["APPROVED BY Pengawas"] || 0);
      totalRejected += (s["REJECTED BY Pengawas"] || 0) + (s["REJECTED BY Admin Kabupaten"] || 0);
    });

    const overallProgress = dashboardMode === 'pml' 
      ? (totalApproved + totalRejected) 
      : (totalTargetDynamic - totalOpen - totalDraft);

    const overallPct = dashboardMode === 'pml'
      ? (totalTarget > 0 ? Math.max(0, Math.min(100, ((totalApproved + totalRejected) / totalTarget) * 100)) : 0)
      : calculateProgressPercent(totalTargetDynamic, totalOpen, totalDraft, totalTarget);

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
  }, [filteredData, dashboardMode, calcMode]);

  // 4. Officer Location array resolver
  const getOfficerLocationsArray = (username) => {
    const officerSls = slsData.filter(s => s.username === username);
    return [...new Set(officerSls.map(s => {
      if (s.nmkec && s.nmdesa) {
        return `${s.nmkec} (${s.nmdesa})`;
      }
      return s.nmkec || s.nmdesa || '';
    }).filter(Boolean))];
  };

  const getPmlLocationsArray = (pmlName) => {
    const ppls = petugasData.filter(p => p.pml_name === pmlName).map(p => p.username);
    const pmlSls = slsData.filter(s => ppls.includes(s.username));
    return [...new Set(pmlSls.map(s => {
      if (s.nmkec && s.nmdesa) {
        return `${s.nmkec} (${s.nmdesa})`;
      }
      return s.nmkec || s.nmdesa || '';
    }).filter(Boolean))];
  };

  const getPmlSlsCount = (pmlName) => {
    const ppls = petugasData.filter(p => p.pml_name === pmlName).map(p => p.username);
    const pmlSls = slsData.filter(s => ppls.includes(s.username));
    return pmlSls.length;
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

  const handleSelectPml = (pmlName) => {
    setActivePml(pmlName);
    setActiveKecamatan('');
    setActiveDesa('');
    setActivePetugas('');
    setPetugasSearch('');
    setSlsSearch('');
    setTimeout(() => {
      const pplPanel = document.getElementById('ppl-list-panel');
      if (pplPanel) {
        pplPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  const handleSwitchMode = (mode) => {
    setDashboardMode(mode);
    setActivePml('');
    setActiveKecamatan('');
    setActiveDesa('');
    setActivePetugas('');
    setPetugasSearch('');
    setSlsSearch('');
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
        kecMap[nmkec] = { name: nmkec, total: 0, total_static: 0, open: 0, draft: 0 };
      }
      kecMap[nmkec].total += (s.totalRegion || 0);
      kecMap[nmkec].total_static += (s.totalRegion_static || s.totalRegion || 0);
      kecMap[nmkec].open += (s.OPEN || 0);
      kecMap[nmkec].draft += (s.DRAFT || 0);
    });
    return Object.values(kecMap)
      .map(k => ({ ...k, pct: calculateProgressPercent(k.total, k.open, k.draft, k.total_static) }))
      .sort((a, b) => b.pct - a.pct);
  }, [slsData, calcMode]);

  const desaSummaryList = useMemo(() => {
    const { filteredSls } = filteredData;
    const desaMap = {};
    filteredSls.forEach(s => {
      const nmdesa = s.nmdesa || 'Nama Desa Tidak Diketahui';
      if (!desaMap[nmdesa]) {
        desaMap[nmdesa] = { name: nmdesa, total: 0, total_static: 0, open: 0, draft: 0 };
      }
      desaMap[nmdesa].total += (s.totalRegion || 0);
      desaMap[nmdesa].total_static += (s.totalRegion_static || s.totalRegion || 0);
      desaMap[nmdesa].open += (s.OPEN || 0);
      desaMap[nmdesa].draft += (s.DRAFT || 0);
    });
    return Object.values(desaMap)
      .map(d => ({ ...d, pct: calculateProgressPercent(d.total, d.open, d.draft, d.total_static) }))
      .sort((a, b) => b.pct - a.pct);
  }, [filteredData, calcMode]);

  // 9. Chart Rendering Logic with Chart.js

  // Inline plugin: draw value labels at end of each bar
  const makeValueLabelPlugin = (metric, isHorizontal) => ({
    id: 'valueLabelPlugin',
    afterDatasetsDraw(chart) {
      const { ctx, data } = chart;
      ctx.save();
      data.datasets.forEach((dataset, di) => {
        chart.getDatasetMeta(di).data.forEach((bar, idx) => {
          const rawVal = dataset.data[idx];
          if (rawVal == null) return;
          const label = metric === 'pct'
            ? `${Number(rawVal).toFixed(1)}%`
            : Number(rawVal).toLocaleString('id-ID');
          ctx.font = `bold 11px 'Outfit', sans-serif`;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
          if (isHorizontal) {
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, bar.x + 5, bar.y);
          } else {
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(label, bar.x, bar.y - 4);
          }
        });
      });
      ctx.restore();
    }
  });

  // Download chart canvas as PNG with white background + title + value labels
  const downloadChart = (canvasRef, chartKey, title, metric) => {
    const src = canvasRef.current;
    const instance = chartInstances.current[chartKey];
    if (!src || !instance) return;

    // Calculate ratio for scaling (support high-DPI Retina screens)
    const ratio = src.width / instance.width;

    const PAD = 28 * ratio;
    const TITLE_H = 52 * ratio;
    const FOOTER_H = 30 * ratio;
    const nc = document.createElement('canvas');
    nc.width  = src.width  + PAD * 2;
    nc.height = src.height + TITLE_H + FOOTER_H + PAD;
    const ctx = nc.getContext('2d');

    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, nc.width, nc.height);

    // Title
    const titleFontSize = Math.round(14 * ratio);
    ctx.font = `bold ${titleFontSize}px Arial, sans-serif`;
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, nc.width / 2, TITLE_H / 2);

    // Draw the chart canvas
    ctx.drawImage(src, PAD, TITLE_H);

    // Draw value labels on top of the copied chart image
    try {
      const meta = instance.getDatasetMeta(0);
      const dataset = instance.data.datasets[0];
      const isHorizontal = instance.options.indexAxis === 'y';
      
      const labelFontSize = Math.round(11 * ratio);
      ctx.font = `bold ${labelFontSize}px Arial, sans-serif`;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';

      meta.data.forEach((bar, idx) => {
        const rawVal = dataset.data[idx];
        if (rawVal == null) return;
        const label = metric === 'pct'
          ? `${Number(rawVal).toFixed(1)}%`
          : Number(rawVal).toLocaleString('id-ID');

        // bar.x / bar.y are relative to chart canvas — scale by ratio and offset by PAD, TITLE_H
        const bx = bar.x * ratio + PAD;
        const by = bar.y * ratio + TITLE_H;

        if (isHorizontal) {
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, bx + (5 * ratio), by);
        } else {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(label, bx, by - (4 * ratio));
        }
      });
    } catch (e) {
      // If label drawing fails, still proceed with download
    }

    // Footer watermark
    const footerFontSize = Math.round(10 * ratio);
    ctx.font = `${footerFontSize}px Arial, sans-serif`;
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Dashboard SE 2026 · BPS Kabupaten Barru', nc.width - PAD, nc.height - (6 * ratio));

    // Trigger download
    const a = document.createElement('a');
    a.download = `${title.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_')}.png`;
    a.href = nc.toDataURL('image/png');
    a.click();
  };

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
      const petugasWithProgress = filteredPet.map(p => {
        const pct = calculateProgressPercent(p.total, p.OPEN, p.DRAFT, p.total_static);
        const dokumen = (p.total || 0) - (p.OPEN || 0) - (p.DRAFT || 0);
        return {
          label: p.real_name || p.username.split('@')[0],
          pml: p.pml_name || '-',
          pct,
          dokumen: Math.max(0, dokumen),
        };
      });

      const sortKey = chartMetric === 'dokumen' ? 'dokumen' : 'pct';
      const topNPetugas    = [...petugasWithProgress].sort((a, b) => b[sortKey] - a[sortKey]).slice(0, chartTopN);
      const bottomNPetugas = [...petugasWithProgress].sort((a, b) => a[sortKey] - b[sortKey]).slice(0, chartTopN);

      const metricLabel = chartMetric === 'dokumen' ? 'Dokumen Selesai' : 'Progress (%)';
      const xScaleTop    = chartMetric === 'dokumen' ? { ticks: { padding: 8 }, grid: { color: 'rgba(15, 23, 42, 0.05)' } } : { min: 0, max: 100, ticks: { padding: 8 }, grid: { color: 'rgba(15, 23, 42, 0.05)' } };
      const xScaleBottom = chartMetric === 'dokumen' ? { ticks: { padding: 8 }, grid: { color: 'rgba(15, 23, 42, 0.05)' } } : { min: 0, max: 100, ticks: { padding: 8 }, grid: { color: 'rgba(15, 23, 42, 0.05)' } };

      // Create Top N Petugas Chart
      if (chartRefs.topPetugas.current) {
        chartInstances.current.topPetugas = new Chart(chartRefs.topPetugas.current, {
          type: 'bar',
          data: {
            labels: topNPetugas.map(p => p.label),
            datasets: [{
              label: metricLabel,
              data: topNPetugas.map(p => chartMetric === 'dokumen' ? p.dokumen : p.pct),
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
            plugins: { 
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: function(context) {
                    const idx = context.dataIndex;
                    const pmlName = topNPetugas[idx]?.pml;
                    const val = context.parsed.x;
                    const formattedVal = chartMetric === 'dokumen'
                      ? val.toLocaleString('id-ID')
                      : `${val.toFixed(1)}%`;
                    return `${metricLabel}: ${formattedVal} (PML: ${pmlName})`;
                  }
                }
              }
            },
            layout: { padding: { right: 45 } },
            scales: {
              x: xScaleTop,
              y: { grid: { display: false }, ticks: { autoSkip: false } }
            }
          }
        });
      }

      // Create Bottom N Petugas Chart
      if (chartRefs.bottomPetugas.current) {
        chartInstances.current.bottomPetugas = new Chart(chartRefs.bottomPetugas.current, {
          type: 'bar',
          data: {
            labels: bottomNPetugas.map(p => p.label),
            datasets: [{
              label: metricLabel,
              data: bottomNPetugas.map(p => chartMetric === 'dokumen' ? p.dokumen : p.pct),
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
            plugins: { 
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: function(context) {
                    const idx = context.dataIndex;
                    const pmlName = bottomNPetugas[idx]?.pml;
                    const val = context.parsed.x;
                    const formattedVal = chartMetric === 'dokumen'
                      ? val.toLocaleString('id-ID')
                      : `${val.toFixed(1)}%`;
                    return `${metricLabel}: ${formattedVal} (PML: ${pmlName})`;
                  }
                }
              }
            },
            layout: { padding: { right: 45 } },
            scales: {
              x: xScaleBottom,
              y: { grid: { display: false }, ticks: { autoSkip: false } }
            }
          }
        });
      }
    } else if (chartTab === 'sls') {
      // 2. Data Prep for SLS
      const slsWithProgress = filteredSls.map(s => {
        const pct = calculateProgressPercent(s.totalRegion, s.OPEN, s.DRAFT, s.totalRegion_static);
        const dokumen = (s.totalRegion || 0) - (s.OPEN || 0) - (s.DRAFT || 0);
        return {
          label: (s.nmsls || String(s.regionCode).slice(-8)).replace('DUSUN', 'DS.').replace('KELOMPOK', 'KLP.'),
          pct,
          dokumen: Math.max(0, dokumen),
        };
      });

      const sortKey = chartMetric === 'dokumen' ? 'dokumen' : 'pct';
      const topNSls    = [...slsWithProgress].sort((a, b) => b[sortKey] - a[sortKey]).slice(0, chartTopN);
      const bottomNSls = [...slsWithProgress].sort((a, b) => a[sortKey] - b[sortKey]).slice(0, chartTopN);

      const metricLabel = chartMetric === 'dokumen' ? 'Dokumen Selesai' : 'Progress (%)';
      const yScalePct = chartMetric === 'pct' ? { min: 0, max: 100, grid: { color: 'rgba(15, 23, 42, 0.05)' } } : { grid: { color: 'rgba(15, 23, 42, 0.05)' } };

      // Create Top N SLS Chart
      if (chartRefs.topSls.current) {
        chartInstances.current.topSls = new Chart(chartRefs.topSls.current, {
          type: 'bar',
          data: {
            labels: topNSls.map(s => s.label),
            datasets: [{
              label: metricLabel,
              data: topNSls.map(s => chartMetric === 'dokumen' ? s.dokumen : s.pct),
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
            layout: { padding: { top: 25 } },
            scales: {
              x: { grid: { display: false }, ticks: { autoSkip: false } },
              y: yScalePct
            }
          }
        });
      }

      // Create Bottom N SLS Chart
      if (chartRefs.bottomSls.current) {
        chartInstances.current.bottomSls = new Chart(chartRefs.bottomSls.current, {
          type: 'bar',
          data: {
            labels: bottomNSls.map(s => s.label),
            datasets: [{
              label: metricLabel,
              data: bottomNSls.map(s => chartMetric === 'dokumen' ? s.dokumen : s.pct),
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
            layout: { padding: { top: 25 } },
            scales: {
              x: { grid: { display: false }, ticks: { autoSkip: false } },
              y: yScalePct
            }
          }
        });
      }
    } else if (chartTab === 'pml') {
      // 3. Data Prep for PML
      const pmlWithProgress = pmlGroups.map(g => {
        const pct = g.total > 0 ? Math.max(0, Math.min(100, ((g.approved + g.rejected) / g.total) * 100)) : 0;
        const dokumen = g.approved + g.rejected;
        return {
          label: g.pmlName,
          pct,
          dokumen: Math.max(0, dokumen),
        };
      });

      const sortKey = chartMetric === 'dokumen' ? 'dokumen' : 'pct';
      const topNPml    = [...pmlWithProgress].sort((a, b) => b[sortKey] - a[sortKey]).slice(0, chartTopN);
      const bottomNPml = [...pmlWithProgress].sort((a, b) => a[sortKey] - b[sortKey]).slice(0, chartTopN);

      const metricLabel = chartMetric === 'dokumen' ? 'Dokumen (Approved + Rejected)' : 'Progress Verifikasi (%)';
      const xScaleTop    = chartMetric === 'dokumen' ? { ticks: { padding: 8 }, grid: { color: 'rgba(15, 23, 42, 0.05)' } } : { min: 0, max: 100, ticks: { padding: 8 }, grid: { color: 'rgba(15, 23, 42, 0.05)' } };
      const xScaleBottom = chartMetric === 'dokumen' ? { ticks: { padding: 8 }, grid: { color: 'rgba(15, 23, 42, 0.05)' } } : { min: 0, max: 100, ticks: { padding: 8 }, grid: { color: 'rgba(15, 23, 42, 0.05)' } };

      // Create Top PML Chart
      if (chartRefs.topPml.current) {
        chartInstances.current.topPml = new Chart(chartRefs.topPml.current, {
          type: 'bar',
          data: {
            labels: topNPml.map(p => p.label),
            datasets: [{
              label: metricLabel,
              data: topNPml.map(p => chartMetric === 'dokumen' ? p.dokumen : p.pct),
              backgroundColor: 'rgba(217, 119, 6, 0.75)',
              borderColor: '#d97706',
              borderWidth: 1,
              borderRadius: 6
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            layout: { padding: { right: 45 } },
            scales: {
              x: xScaleTop,
              y: { grid: { display: false }, ticks: { autoSkip: false } }
            }
          }
        });
      }

      // Create Bottom PML Chart
      if (chartRefs.bottomPml.current) {
        chartInstances.current.bottomPml = new Chart(chartRefs.bottomPml.current, {
          type: 'bar',
          data: {
            labels: bottomNPml.map(p => p.label),
            datasets: [{
              label: metricLabel,
              data: bottomNPml.map(p => chartMetric === 'dokumen' ? p.dokumen : p.pct),
              backgroundColor: 'rgba(180, 83, 9, 0.75)',
              borderColor: '#b45309',
              borderWidth: 1,
              borderRadius: 6
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            layout: { padding: { right: 45 } },
            scales: {
              x: xScaleBottom,
              y: { grid: { display: false }, ticks: { autoSkip: false } }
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
  }, [filteredData, chartTab, chartMetric, chartTopN, calcMode]);

  return (
    <>
      {/* Tab Mode Dashboard: Petugas vs Pengawas */}
      <div className="glass-card" style={{ padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-gauge-high" style={{ color: 'var(--orange-primary)', fontSize: '1.2rem' }}></i>
            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>Mode Tampilan:</span>
          </div>
          <div className="charts-tabs" style={{ margin: 0 }}>
            <button 
              className={`charts-tab-btn ${dashboardMode === 'ppl' ? 'active' : ''}`}
              style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
              onClick={() => handleSwitchMode('ppl')}
            >
              <i className="fa-solid fa-user-group" style={{ marginRight: '0.35rem' }}></i>
              Petugas (PPL)
            </button>
            <button 
              className={`charts-tab-btn ${dashboardMode === 'pml' ? 'active' : ''}`}
              style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
              onClick={() => handleSwitchMode('pml')}
            >
              <i className="fa-solid fa-user-shield" style={{ marginRight: '0.35rem' }}></i>
              Pengawas (PML)
            </button>
          </div>
        </div>

        {/* Mode Perhitungan Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-calculator" style={{ color: calcMode === 'statis' ? '#2563eb' : 'var(--orange-primary)', fontSize: '1.2rem' }}></i>
            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>Perhitungan Persentase:</span>
          </div>
          <div className="charts-tabs" style={{ margin: 0 }}>
            <button 
              className={`charts-tab-btn ${calcMode === 'dinamis' ? 'active' : ''}`}
              style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}
              onClick={() => setCalcMode('dinamis')}
            >
              <i className="fa-solid fa-arrow-trend-up" style={{ marginRight: '0.35rem' }}></i>
              Dinamis (Harian)
            </button>
            <button 
              className={`charts-tab-btn ${calcMode === 'statis' ? 'active' : ''}`}
              style={{ 
                padding: '0.5rem 1rem', 
                fontSize: '0.85rem',
                borderColor: calcMode === 'statis' ? '#2563eb' : 'transparent',
                background: calcMode === 'statis' ? '#2563eb' : 'rgba(15, 23, 42, 0.03)',
                color: calcMode === 'statis' ? '#fff' : 'var(--text-secondary)'
              }}
              onClick={() => setCalcMode('statis')}
            >
              <i className="fa-solid fa-anchor" style={{ marginRight: '0.35rem' }}></i>
              Statis (Tetap)
            </button>
          </div>
        </div>
      </div>

      {/* Information Banner for Static Denominator */}
      <div style={{
        background: calcMode === 'statis' ? 'rgba(37, 99, 235, 0.04)' : 'rgba(15, 23, 42, 0.02)',
        border: calcMode === 'statis' ? '1px solid rgba(37, 99, 235, 0.15)' : '1px solid rgba(15, 23, 42, 0.06)',
        borderRadius: '12px',
        padding: '0.65rem 1rem',
        marginBottom: '1.25rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        fontSize: '0.82rem',
        color: calcMode === 'statis' ? '#1e40af' : 'var(--text-secondary)',
        fontWeight: 500,
        transition: 'all 0.25s ease'
      }}>
        <i className={`fa-solid ${calcMode === 'statis' ? 'fa-anchor' : 'fa-circle-info'}`} style={{ color: calcMode === 'statis' ? '#2563eb' : 'var(--orange-primary)' }}></i>
        <span>
          {calcMode === 'dinamis' 
            ? 'Catatan: Pembagi untuk perhitungan mode Statis didasarkan pada data target baseline per 21 Juni 2026.'
            : 'Perhitungan Statis Aktif: Persentase progress didasarkan pada data target baseline tetap per 21 Juni 2026.'
          }
        </span>
      </div>

      {/* Active Mode Notification Banner */}
      {dashboardMode === 'pml' ? (
        showPmlNotice && (
          <div style={{
            background: 'rgba(255, 102, 0, 0.05)',
            border: '1px solid rgba(255, 102, 0, 0.15)',
            borderRadius: '12px',
            padding: '0.75rem 1.25rem 0.75rem 1rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            fontSize: '0.85rem',
            color: 'var(--orange-dark)',
            fontWeight: 500,
            boxShadow: '0 2px 8px rgba(255, 102, 0, 0.02)',
            position: 'relative'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexGrow: 1 }}>
              <i className="fa-solid fa-circle-info" style={{ color: 'var(--orange-primary)', fontSize: '1rem', flexShrink: 0 }}></i>
              <span><strong>Mode Pengawas (PML) Aktif:</strong> Menampilkan ringkasan pengawas. Klik nama PML untuk memfilter grafik &amp; petugas. <em>(Catatan: Progres PML dihitung dari berkas yang di-Approved &amp; Rejected; dokumen baru yang di-submit petugas tidak dihitung sebagai progres selesai PML)</em>.</span>
            </div>
            <button 
              onClick={() => setShowPmlNotice(false)} 
              style={{ 
                background: 'none', 
                border: 'none', 
                color: 'var(--orange-primary)', 
                cursor: 'pointer', 
                fontSize: '1rem',
                padding: '0.2rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.7,
                transition: 'opacity 0.2s',
                flexShrink: 0
              }}
              title="Tutup Notifikasi"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        )
      ) : (
        showPplNotice && (
          <div style={{
            background: 'rgba(37, 99, 235, 0.05)',
            border: '1px solid rgba(37, 99, 235, 0.15)',
            borderRadius: '12px',
            padding: '0.75rem 1.25rem 0.75rem 1rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            fontSize: '0.85rem',
            color: '#1e40af',
            fontWeight: 500,
            boxShadow: '0 2px 8px rgba(37, 99, 235, 0.02)',
            position: 'relative'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexGrow: 1 }}>
              <i className="fa-solid fa-circle-info" style={{ color: '#2563eb', fontSize: '1rem', flexShrink: 0 }}></i>
              <span><strong>Mode Petugas (PPL) Aktif:</strong> Menampilkan ringkasan progres pengerjaan petugas pencacah secara individual di seluruh wilayah Kabupaten Barru.</span>
            </div>
            <button 
              onClick={() => setShowPplNotice(false)} 
              style={{ 
                background: 'none', 
                border: 'none', 
                color: '#2563eb', 
                cursor: 'pointer', 
                fontSize: '1rem',
                padding: '0.2rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.7,
                transition: 'opacity 0.2s',
                flexShrink: 0
              }}
              title="Tutup Notifikasi"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        )
      )}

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
          <span>
            {formatNumber(stats.overallProgress)} / {formatNumber(stats.totalTarget)}{' '}
            {dashboardMode === 'pml' ? 'terverifikasi (Approved/Rejected)' : 'selesai'}
          </span>
          <span>
            {dashboardMode === 'pml' 
              ? 'APPROVED or REJECTED by PML' 
              : 'Status selain OPEN & DRAFT'
            }
          </span>
        </div>
        {dashboardMode === 'pml' && (
          <div style={{ 
            marginTop: '0.75rem', 
            fontSize: '0.78rem', 
            color: 'var(--orange-dark)', 
            background: 'rgba(255, 102, 0, 0.04)', 
            padding: '0.4rem 0.75rem', 
            borderRadius: '6px', 
            border: '1px solid rgba(255, 102, 0, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem'
          }}>
            <i className="fa-solid fa-circle-info" style={{ color: 'var(--orange-primary)', flexShrink: 0 }}></i>
            <span><strong>Info Progres PML:</strong> Hanya menghitung berkas yang telah Anda proses (Approved/Rejected). Berkas baru yang disubmit petugas tidak terhitung sebagai progres selesai pengawas.</span>
          </div>
        )}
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
            <button 
              className={`charts-tab-btn ${chartTab === 'pml' ? 'active' : ''}`}
              onClick={() => setChartTab('pml')}
            >
              Analisis Pengawas (PML)
            </button>
          </div>
        </div>

        {/* v1.2.0: Chart Controls Row */}
        <div className="chart-controls-row">
          <div className="chart-control-group">
            <label htmlFor="chart-metric-select">
              <i className="fa-solid fa-sliders"></i> Metrik
            </label>
            <select
              id="chart-metric-select"
              className="filter-select chart-control-select"
              value={chartMetric}
              onChange={(e) => setChartMetric(e.target.value)}
            >
              <option value="pct">Persentase Progress (%)</option>
              <option value="dokumen">Jumlah Dokumen Selesai</option>
            </select>
          </div>
          <div className="chart-control-group">
            <label htmlFor="chart-topn-select">
              <i className="fa-solid fa-list-ol"></i> Tampilkan
            </label>
            <select
              id="chart-topn-select"
              className="filter-select chart-control-select"
              value={chartTopN}
              onChange={(e) => setChartTopN(Number(e.target.value))}
            >
              {[5, 10, 15, 20, 25, 30].map(n => (
                <option key={n} value={n}>Top/Bottom {n}</option>
              ))}
            </select>
          </div>
          {chartMetric === 'dokumen' && (
            <div className="chart-metric-badge">
              <i className="fa-solid fa-circle-info"></i>
              Menampilkan jumlah dokumen selain Open &amp; Draft
            </div>
          )}
        </div>

        {chartTab === 'petugas' ? (
          /* Petugas charts */
          <div className="chart-container-grid">
            <div className="chart-wrapper">
              <div className="chart-wrapper-header">
                <span>
                  Top {chartTopN} Petugas {chartMetric === 'dokumen' ? '(Dokumen Selesai Terbanyak)' : '(Progress Tertinggi)'}
                  {' '}<i className="fa-solid fa-arrow-trend-up" style={{ color: '#16a34a' }}></i>
                </span>
                <button
                  className="chart-download-btn"
                  title="Unduh sebagai PNG"
                  onClick={() => downloadChart(
                    chartRefs.topPetugas,
                    'topPetugas',
                    `Top ${chartTopN} Petugas - ${chartMetric === 'dokumen' ? 'Dokumen Selesai Terbanyak' : 'Progress Tertinggi (%)'}`,
                    chartMetric
                  )}
                >
                  <i className="fa-solid fa-download"></i> Unduh PNG
                </button>
              </div>
              <div className="chart-canvas-container" style={{ height: `${Math.max(220, Math.min(filteredData.filteredPet.length, chartTopN) * 35)}px` }}>
                <canvas ref={chartRefs.topPetugas}></canvas>
              </div>
            </div>
            <div className="chart-wrapper">
              <div className="chart-wrapper-header">
                <span>
                  Bottom {chartTopN} Petugas {chartMetric === 'dokumen' ? '(Dokumen Selesai Paling Sedikit)' : '(Progress Terendah)'}
                  {' '}<i className="fa-solid fa-arrow-trend-down" style={{ color: '#dc2626' }}></i>
                </span>
                <button
                  className="chart-download-btn"
                  title="Unduh sebagai PNG"
                  onClick={() => downloadChart(
                    chartRefs.bottomPetugas,
                    'bottomPetugas',
                    `Bottom ${chartTopN} Petugas - ${chartMetric === 'dokumen' ? 'Dokumen Selesai Paling Sedikit' : 'Progress Terendah (%)'}`,
                    chartMetric
                  )}
                >
                  <i className="fa-solid fa-download"></i> Unduh PNG
                </button>
              </div>
              <div className="chart-canvas-container" style={{ height: `${Math.max(220, Math.min(filteredData.filteredPet.length, chartTopN) * 35)}px` }}>
                <canvas ref={chartRefs.bottomPetugas}></canvas>
              </div>
            </div>
          </div>
        ) : chartTab === 'sls' ? (
          /* SLS charts */
          <div className="chart-container-grid">
            <div className="chart-wrapper">
              <div className="chart-wrapper-header">
                <span>
                  Top {chartTopN} SLS {chartMetric === 'dokumen' ? '(Dokumen Selesai Terbanyak)' : '(Progress Tertinggi)'}
                  {' '}<i className="fa-solid fa-arrow-up-wide-short" style={{ color: '#16a34a' }}></i>
                </span>
                <button
                  className="chart-download-btn"
                  title="Unduh sebagai PNG"
                  onClick={() => downloadChart(
                    chartRefs.topSls,
                    'topSls',
                    `Top ${chartTopN} SLS - ${chartMetric === 'dokumen' ? 'Dokumen Selesai Terbanyak' : 'Progress Tertinggi (%)'}`,
                    chartMetric
                  )}
                >
                  <i className="fa-solid fa-download"></i> Unduh PNG
                </button>
              </div>
              <div className="chart-canvas-container" style={{ height: '320px' }}>
                <canvas ref={chartRefs.topSls}></canvas>
              </div>
            </div>
            <div className="chart-wrapper">
              <div className="chart-wrapper-header">
                <span>
                  Bottom {chartTopN} SLS {chartMetric === 'dokumen' ? '(Dokumen Selesai Paling Sedikit)' : '(Progress Terendah)'}
                  {' '}<i className="fa-solid fa-arrow-down-wide-short" style={{ color: '#dc2626' }}></i>
                </span>
                <button
                  className="chart-download-btn"
                  title="Unduh sebagai PNG"
                  onClick={() => downloadChart(
                    chartRefs.bottomSls,
                    'bottomSls',
                    `Bottom ${chartTopN} SLS - ${chartMetric === 'dokumen' ? 'Dokumen Selesai Paling Sedikit' : 'Progress Terendah (%)'}`,
                    chartMetric
                  )}
                >
                  <i className="fa-solid fa-download"></i> Unduh PNG
                </button>
              </div>
              <div className="chart-canvas-container" style={{ height: '320px' }}>
                <canvas ref={chartRefs.bottomSls}></canvas>
              </div>
            </div>
          </div>
        ) : (
          /* PML charts */
          <div className="chart-container-grid">
            <div className="chart-wrapper">
              <div className="chart-wrapper-header">
                <span>
                  Top Pengawas (PML) {chartMetric === 'dokumen' ? '(Verifikasi Terbanyak)' : '(Progress Verifikasi Tertinggi)'}
                  {' '}<i className="fa-solid fa-arrow-trend-up" style={{ color: '#16a34a' }}></i>
                </span>
                <button
                  className="chart-download-btn"
                  title="Unduh sebagai PNG"
                  onClick={() => downloadChart(
                    chartRefs.topPml,
                    'topPml',
                    `Top Pengawas PML - ${chartMetric === 'dokumen' ? 'Verifikasi Terbanyak' : 'Progress Verifikasi Tertinggi (%)'}`,
                    chartMetric
                  )}
                >
                  <i className="fa-solid fa-download"></i> Unduh PNG
                </button>
              </div>
              <div className="chart-canvas-container" style={{ height: `${Math.max(220, Math.min(pmlGroups.length, chartTopN) * 35)}px` }}>
                <canvas ref={chartRefs.topPml}></canvas>
              </div>
            </div>
            <div className="chart-wrapper">
              <div className="chart-wrapper-header">
                <span>
                  Bottom Pengawas (PML) {chartMetric === 'dokumen' ? '(Verifikasi Paling Sedikit)' : '(Progress Verifikasi Terendah)'}
                  {' '}<i className="fa-solid fa-arrow-trend-down" style={{ color: '#dc2626' }}></i>
                </span>
                <button
                  className="chart-download-btn"
                  title="Unduh sebagai PNG"
                  onClick={() => downloadChart(
                    chartRefs.bottomPml,
                    'bottomPml',
                    `Bottom Pengawas PML - ${chartMetric === 'dokumen' ? 'Verifikasi Paling Sedikit' : 'Progress Verifikasi Terendah (%)'}`,
                    chartMetric
                  )}
                >
                  <i className="fa-solid fa-download"></i> Unduh PNG
                </button>
              </div>
              <div className="chart-canvas-container" style={{ height: `${Math.max(220, Math.min(pmlGroups.length, chartTopN) * 35)}px` }}>
                <canvas ref={chartRefs.bottomPml}></canvas>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Workspace Panels */}
      {dashboardMode === 'ppl' ? (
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
                  const pct = calculateProgressPercent(p.total, p.OPEN, p.DRAFT, p.total_static);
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
                        <div className="petugas-name" title={p.real_name || p.username}>{p.real_name || p.username}</div>
                        <div className="petugas-badge">{p.role || 'Pencacah'}</div>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '-0.25rem', marginBottom: '0.25rem', wordBreak: 'break-all' }}>
                        <i className="fa-regular fa-envelope"></i> {p.username}
                      </div>
                      
                      {p.pml_name && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <i className="fa-solid fa-user-shield" style={{ color: 'var(--orange-primary)', opacity: 0.8, fontSize: '0.7rem', width: '12px' }}></i>
                          <span>PML: {p.pml_name}</span>
                        </div>
                      )}
                      
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.35rem', width: '100%' }}>
                        <i className="fa-solid fa-map-location-dot" style={{ color: 'var(--orange-primary)', opacity: 0.8, width: '12px', flexShrink: 0 }}></i>
                        <div 
                          className="scroll-horizontal-pills"
                          style={{ 
                            display: 'flex', 
                            gap: '0.35rem', 
                            overflowX: 'auto', 
                            scrollbarWidth: 'none', 
                            width: '100%',
                            padding: '0.1rem 0'
                          }}
                        >
                          {getOfficerLocationsArray(p.username).map((loc, idx) => (
                            <span 
                              key={idx} 
                              style={{ 
                                background: 'rgba(255, 102, 0, 0.06)', 
                                border: '1px solid rgba(255, 102, 0, 0.1)', 
                                color: 'var(--orange-dark)', 
                                padding: '0.15rem 0.45rem', 
                                borderRadius: '4px',
                                fontSize: '0.68rem',
                                fontWeight: 600,
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {loc}
                            </span>
                          ))}
                          {getOfficerLocationsArray(p.username).length === 0 && (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Lokasi tidak diketahui</span>
                          )}
                        </div>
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
                          <div className="mini-stat-val">{formatNumber(calcMode === 'statis' ? (p.total_static || p.total) : p.total)}</div>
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
                    const pct = calculateProgressPercent(s.totalRegion, s.OPEN, s.DRAFT, s.totalRegion_static);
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
                            <div className="status-val">{calcMode === 'statis' ? (s.totalRegion_static || s.totalRegion || 0) : (s.totalRegion || 0)}</div>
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
                              {formatNumber(finished)} / {formatNumber(calcMode === 'statis' ? (d.total_static || d.total) : d.total)}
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
                              {formatNumber(finished)} / {formatNumber(calcMode === 'statis' ? (k.total_static || k.total) : k.total)}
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
      ) : (
        <div className="workspace">
          
          {/* Left Column Panel: PML list */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="panel-header">
              <div className="panel-title">
                <i className="fa-solid fa-user-shield"></i>
                <span>Daftar Pengawas (PML)</span>
              </div>
              <div className="search-box">
                <i className="fa-solid fa-magnifying-glass"></i>
                <input 
                  type="text" 
                  placeholder="Cari nama Pengawas/PML..."
                  value={pmlSearch}
                  onChange={(e) => setPmlSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="scroll-container" style={{ flexGrow: 1 }}>
              {filteredPmlGroups.length === 0 ? (
                <div className="empty-state">
                  <i className="fa-solid fa-user-slash"></i>
                  <span>Tidak ada PML ditemukan</span>
                </div>
              ) : (
                filteredPmlGroups.map(g => {
                  const pct = g.total > 0 ? Math.max(0, Math.min(100, ((g.approved + g.rejected) / g.total) * 100)) : 0;
                  const isActive = activePml === g.pmlName;

                  return (
                    <div 
                      key={g.pmlName}
                      className={`petugas-card ${isActive ? 'active' : ''}`}
                      onClick={() => handleSelectPml(g.pmlName)}
                    >
                      <div className="petugas-card-header">
                        <div className="petugas-name" style={{ fontSize: '1rem', fontWeight: 700 }} title={g.pmlName}>
                          {g.pmlName}
                        </div>
                        <div className="petugas-badge" style={{ background: 'rgba(255, 102, 0, 0.1)', color: 'var(--orange-dark)' }}>
                          PML
                        </div>
                      </div>
                      
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <i className="fa-solid fa-user-group" style={{ fontSize: '0.75rem', opacity: 0.8 }}></i>
                        <span>Membawahi {g.pplCount} Petugas ({getPmlSlsCount(g.pmlName)} SLS)</span>
                      </div>

                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.35rem', width: '100%' }}>
                        <i className="fa-solid fa-map-location-dot" style={{ color: 'var(--orange-primary)', opacity: 0.8, width: '12px', flexShrink: 0 }}></i>
                        <div 
                          className="scroll-horizontal-pills"
                          style={{ 
                            display: 'flex', 
                            gap: '0.35rem', 
                            overflowX: 'auto', 
                            scrollbarWidth: 'none', 
                            width: '100%',
                            padding: '0.1rem 0'
                          }}
                        >
                          {getPmlLocationsArray(g.pmlName).map((loc, idx) => (
                            <span 
                              key={idx} 
                              style={{ 
                                background: 'rgba(255, 102, 0, 0.06)', 
                                border: '1px solid rgba(255, 102, 0, 0.1)', 
                                color: 'var(--orange-dark)', 
                                padding: '0.15rem 0.45rem', 
                                borderRadius: '4px',
                                fontSize: '0.68rem',
                                fontWeight: 600,
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {loc}
                            </span>
                          ))}
                          {getPmlLocationsArray(g.pmlName).length === 0 && (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Lokasi tidak diketahui</span>
                          )}
                        </div>
                      </div>

                      <div className="progress-section" style={{ marginBottom: '0.6rem' }}>
                        <div className="progress-bar-wrapper">
                          <div className="progress-bar-fill" style={{ width: `${pct}%` }}></div>
                        </div>
                        <div className="progress-pct">{pct.toFixed(1)}%</div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.25rem', padding: '0.35rem 0.5rem', background: 'rgba(15,23,42,0.02)', borderRadius: '8px', border: '1px solid rgba(15,23,42,0.03)', gap: '0.5rem' }}>
                        <div>Tgt: <strong style={{ color: 'var(--text-main)' }}>{formatNumber(g.total)}</strong></div>
                        <div style={{ color: '#2563eb' }}>Sub: <strong style={{ color: '#2563eb' }}>{formatNumber(g.submitted)}</strong></div>
                        <div style={{ color: '#16a34a' }}>Appr: <strong style={{ color: '#16a34a' }}>{formatNumber(g.approved)}</strong></div>
                        <div style={{ color: '#dc2626' }}>Rej: <strong style={{ color: '#dc2626' }}>{formatNumber(g.rejected)}</strong></div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column Panel: Petugas under selected PML */}
          <div id="ppl-list-panel" className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="panel-header">
              <div className="panel-title">
                <i className="fa-solid fa-user-group"></i>
                {selectedPmlData ? (
                  <span>Petugas Pencacah (PPL) di Bawah: <strong style={{ color: 'var(--orange-dark)' }}>{selectedPmlData.pmlName}</strong></span>
                ) : (
                  <span>Petugas Pencacah (PPL)</span>
                )}
              </div>
            </div>

            <div className="scroll-container" style={{ flexGrow: 1 }}>
              {!selectedPmlData ? (
                <div className="empty-state">
                  <i className="fa-solid fa-circle-info"></i>
                  <span>Pilih Pengawas (PML) untuk melihat daftar pencacah</span>
                </div>
              ) : selectedPmlData.petugasList.length === 0 ? (
                <div className="empty-state">
                  <i className="fa-solid fa-user-slash"></i>
                  <span>Tidak ada petugas pencacah di bawah pengawas ini</span>
                </div>
              ) : (
                selectedPmlData.petugasList.map(p => {
                  const isExpanded = !!expandedPpl[p.username];
                  
                  return (
                    <div 
                      key={p.username} 
                      className="sls-card" 
                      style={{ 
                        display: 'flex', 
                        flexDirection: 'column', 
                        gap: '0.5rem', 
                        border: isExpanded ? '1px solid rgba(255, 102, 0, 0.2)' : '1px solid rgba(15, 23, 42, 0.05)',
                        background: isExpanded ? 'rgba(255, 102, 0, 0.02)' : '',
                        transition: 'all 0.25s ease'
                      }}
                    >
                      <div className="sls-card-header" style={{ alignItems: 'flex-start' }}>
                        <div className="sls-code">
                          <i className="fa-solid fa-user-tie" style={{ color: 'var(--orange-primary)', fontSize: '1.25rem', marginTop: '0.15rem' }}></i>
                          <div>
                            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                              {p.real_name || 'Nama Tidak Diketahui'}
                            </div>
                            <div style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                              <i className="fa-regular fa-envelope"></i> {p.username}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem', width: '100%' }}>
                              <i className="fa-solid fa-map-location-dot" style={{ color: 'var(--orange-primary)', opacity: 0.8, width: '12px', flexShrink: 0 }}></i>
                              <div 
                                className="scroll-horizontal-pills"
                                style={{ 
                                  display: 'flex', 
                                  gap: '0.35rem', 
                                  overflowX: 'auto', 
                                  scrollbarWidth: 'none', 
                                  width: '100%',
                                  padding: '0.1rem 0'
                                }}
                              >
                                {getOfficerLocationsArray(p.username).map((loc, idx) => (
                                  <span 
                                    key={idx} 
                                    style={{ 
                                      background: 'rgba(255, 102, 0, 0.06)', 
                                      border: '1px solid rgba(255, 102, 0, 0.1)', 
                                      color: 'var(--orange-dark)', 
                                      padding: '0.15rem 0.45rem', 
                                      borderRadius: '4px',
                                      fontSize: '0.68rem',
                                      fontWeight: 600,
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    {loc}
                                  </span>
                                ))}
                                {getOfficerLocationsArray(p.username).length === 0 && (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Lokasi tidak diketahui</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                        <button 
                          onClick={() => togglePplExpanded(p.username)}
                          className="reset-filter-btn" 
                          style={{ 
                            padding: '0.35rem 0.65rem', 
                            fontSize: '0.75rem', 
                            margin: 0, 
                            border: '1px solid rgba(15, 23, 42, 0.08)',
                            background: isExpanded ? 'rgba(255, 102, 0, 0.08)' : '',
                            color: isExpanded ? 'var(--orange-dark)' : ''
                          }}
                        >
                          <i className={`fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}`} style={{ marginRight: '0.25rem' }}></i>
                          {p.slsList.length} SLS / Wilayah
                        </button>
                      </div>

                      <div className="progress-section" style={{ margin: '0.25rem 0 0.5rem' }}>
                        <div className="progress-bar-wrapper">
                          <div className="progress-bar-fill" style={{ width: `${p.progress}%` }}></div>
                        </div>
                        <div className="progress-pct">{p.progress.toFixed(1)}%</div>
                      </div>

                      <div className="status-grid" style={{ gap: '0.5rem' }}>
                        <div className="status-item">
                          <div className="status-name">Total</div>
                          <div className="status-val">{p.total || 0}</div>
                        </div>
                        <div className="status-item">
                          <div className="status-name">Open</div>
                          <div className="status-val val-open">{p.OPEN || 0}</div>
                        </div>
                        <div className="status-item">
                          <div className="status-name">Draft</div>
                          <div className="status-val val-draft">{p.DRAFT || 0}</div>
                        </div>
                        <div className="status-item">
                          <div className="status-name">Approved</div>
                          <div className="status-val val-approved">{p.approvedCount || 0}</div>
                        </div>
                        <div className="status-item" style={{ gridColumn: 'span 2' }}>
                          <div className="status-name">Submitted (Pencacah)</div>
                          <div className="status-val val-submitted">{p.submittedCount || 0}</div>
                        </div>
                        <div className="status-item" style={{ gridColumn: 'span 2' }}>
                          <div className="status-name">Rejected</div>
                          <div className="status-val val-rejected">{p.rejectedCount || 0}</div>
                        </div>
                      </div>

                      {/* Expandable SLS list for this petugas */}
                      {isExpanded && (
                        <div 
                          style={{ 
                            marginTop: '0.75rem', 
                            paddingTop: '0.75rem', 
                            borderTop: '1px dashed rgba(15, 23, 42, 0.08)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.5rem'
                          }}
                        >
                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            <i className="fa-solid fa-map-location-dot" style={{ color: 'var(--orange-primary)', marginRight: '0.35rem' }}></i>
                            Daftar SLS / Wilayah Tugas:
                          </div>
                          {p.slsList.length === 0 ? (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic', textAlign: 'center', padding: '0.5rem' }}>
                              Belum ada alokasi SLS untuk petugas ini.
                            </div>
                          ) : (
                            p.slsList.map(s => {
                              const sPct = calculateProgressPercent(s.totalRegion, s.OPEN, s.DRAFT, s.totalRegion_static);
                              const sSubmitted = (s["SUBMITTED BY Pencacah"] || 0) + (s["SUBMITTED RESPONDENT"] || 0);

                              return (
                                <div 
                                  key={s.regionCode} 
                                  style={{ 
                                    padding: '0.6rem 0.75rem', 
                                    background: 'rgba(15, 23, 42, 0.02)', 
                                    borderRadius: '8px', 
                                    border: '1px solid rgba(15, 23, 42, 0.03)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.35rem'
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-main)' }}>
                                      {s.nmsls}
                                    </div>
                                    <div style={{ fontSize: '0.72rem', background: 'rgba(15, 23, 42, 0.05)', padding: '0.1rem 0.35rem', borderRadius: '4px', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                                      {s.regionCode}
                                    </div>
                                  </div>
                                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '-0.15rem' }}>
                                    {s.nmdesa}, {s.nmkec}
                                  </div>
                                  
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginTop: '0.2rem' }}>
                                    <div style={{ flexGrow: 1, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                      <div className="progress-bar-wrapper" style={{ height: '6px' }}>
                                        <div className="progress-bar-fill" style={{ width: `${sPct}%` }}></div>
                                      </div>
                                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>{sPct.toFixed(0)}%</span>
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                                      <span>Tgt: <strong>{calcMode === 'statis' ? (s.totalRegion_static || s.totalRegion) : s.totalRegion}</strong></span>
                                      <span style={{ color: '#2563eb' }}>Sub: <strong>{sSubmitted}</strong></span>
                                      <span style={{ color: '#16a34a' }}>Appr: <strong>{s["APPROVED BY Pengawas"] || 0}</strong></span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
