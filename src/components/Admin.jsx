import React, { useState, useEffect, useRef, useCallback } from 'react';
import { getApiUrl } from '../config';
import * as XLSX from 'xlsx';

export default function Admin({ onUploadSuccess }) {
  // Auth states
  const [isLoggedIn, setIsLoggedIn] = useState(sessionStorage.getItem('admin_logged_in') === 'true');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Database status states
  const [dbStatus, setDbStatus] = useState(null);
  const [dbLoading, setDbLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);

  // Upload states - Petugas
  const [filePetugas, setFilePetugas] = useState(null);
  const [uploadingPetugas, setUploadingPetugas] = useState(false);
  const [msgPetugas, setMsgPetugas] = useState(null); // { type: 'success' | 'error', text: '' }
  const fileInputPetugasRef = useRef(null);

  // Upload states - SLS
  const [fileSls, setFileSls] = useState(null);
  const [uploadingSls, setUploadingSls] = useState(false);
  const [msgSls, setMsgSls] = useState(null); // { type: 'success' | 'error', text: '' }
  const fileInputSlsRef = useRef(null);

  // Upload states - Alokasi
  const [fileAlokasi, setFileAlokasi] = useState(null);
  const [uploadingAlokasi, setUploadingAlokasi] = useState(false);
  const [msgAlokasi, setMsgAlokasi] = useState(null); // { type: 'success' | 'error', text: '' }
  const fileInputAlokasiRef = useRef(null);

  // Upload states - Target Statis Petugas
  const [fileStaticPetugas, setFileStaticPetugas] = useState(null);
  const [uploadingStaticPetugas, setUploadingStaticPetugas] = useState(false);
  const [msgStaticPetugas, setMsgStaticPetugas] = useState(null);
  const fileInputStaticPetugasRef = useRef(null);

  // Upload states - Target Statis SLS
  const [fileStaticSls, setFileStaticSls] = useState(null);
  const [uploadingStaticSls, setUploadingStaticSls] = useState(false);
  const [msgStaticSls, setMsgStaticSls] = useState(null);
  const fileInputStaticSlsRef = useRef(null);

  const [dragOver, setDragOver] = useState({ 
    petugas: false, 
    sls: false, 
    alokasi: false, 
    staticPetugas: false, 
    staticSls: false 
  });

  // Link management states
  const [adminSubTab, setAdminSubTab] = useState('csv_upload'); // 'csv_upload' | 'manage_links'
  const [linkPanelTab, setLinkPanelTab] = useState('links'); // 'links' | 'categories'
  const [linksList, setLinksList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [linksLoading, setLinksLoading] = useState(false);
  const [linksError, setLinksError] = useState(null);

  // Link Form states
  const [formCategory, setFormCategory] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formTags, setFormTags] = useState('');
  const [editId, setEditId] = useState(null);
  const [managingLink, setManagingLink] = useState(false);
  const [linkMsg, setLinkMsg] = useState(null);

  // Category Form states
  const [catFormId, setCatFormId] = useState('');
  const [catFormName, setCatFormName] = useState('');
  const [catFormIcon, setCatFormIcon] = useState('fa-solid fa-link');
  const [catFormColor, setCatFormColor] = useState('var(--orange-primary)');
  const [managingCat, setManagingCat] = useState(false);
  const [catMsg, setCatMsg] = useState(null);

  // Presets for Category Form
  const iconPresets = [
    { value: 'fa-solid fa-book-open', label: 'Buku Pedoman' },
    { value: 'fa-solid fa-laptop-code', label: 'Aplikasi / Portal' },
    { value: 'fa-solid fa-file-invoice', label: 'Dokumen Administrasi' },
    { value: 'fa-solid fa-circle-nodes', label: 'Grup / Hub Kontak' },
    { value: 'fa-solid fa-circle-info', label: 'Informasi Umum' },
    { value: 'fa-solid fa-video', label: 'Video Panduan' },
    { value: 'fa-solid fa-graduation-cap', label: 'E-Learning / Edukasi' },
    { value: 'fa-solid fa-link', label: 'Link Umum' }
  ];

  const colorPresets = [
    { value: 'var(--orange-primary)', label: 'Oranye (BPS Barru)' },
    { value: '#2563eb', label: 'Biru (Aplikasi)' },
    { value: '#16a34a', label: 'Hijau (Template)' },
    { value: '#d97706', label: 'Kuning Gelap (Kontak)' },
    { value: '#8b5cf6', label: 'Ungu (Video)' },
    { value: '#ec4899', label: 'Pink (Penting)' },
    { value: '#0d9488', label: 'Teal (Metadata)' },
    { value: '#dc2626', label: 'Merah (Peringatan)' }
  ];

  // Fetch database status from API
  const fetchDbStatus = async () => {
    setDbLoading(true);
    try {
      const res = await fetch(getApiUrl('status.php'));
      const data = await res.json();
      setDbStatus(data);
    } catch (e) {
      setDbStatus({
        status: 'error',
        connected: false,
        message: 'Gagal menghubungi server status API.'
      });
    } finally {
      setDbLoading(false);
    }
  };

  const handleDownloadXlsx = async (type) => {
    setExportLoading(true);
    try {
      const res = await fetch(getApiUrl('dashboard.php'));
      const data = await res.json();
      if (data.status !== 'success') {
        throw new Error(data.message || 'Gagal memuat data dari database.');
      }

      const wb = XLSX.utils.book_new();
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');

      if (type === 'petugas') {
        // Prepare Petugas summary data
        const petugasData = data.petugas.map(p => {
          const finished = p.total - p.OPEN - p.DRAFT;
          const pctDinamis = p.total > 0 ? Math.max(0, Math.min(100, (finished / p.total) * 100)) : 0;
          const pctStatis = p.total_static > 0 ? Math.max(0, Math.min(100, (finished / p.total_static) * 100)) : 0;
          return {
            'Username Petugas': p.username,
            'Nama Lengkap': p.real_name || '',
            'Nama PML / Pengawas': p.pml_name || '',
            'Role': p.role,
            'Total Target Dinamis': p.total,
            'Total Target Statis': p.total_static,
            'Persentase Dinamis (%)': pctDinamis.toFixed(2) + '%',
            'Persentase Statis (%)': pctStatis.toFixed(2) + '%',
            'OPEN': p.OPEN,
            'DRAFT': p.DRAFT,
            'SUBMITTED BY Pencacah': p['SUBMITTED BY Pencacah'],
            'SUBMITTED RESPONDENT': p['SUBMITTED RESPONDENT'],
            'APPROVED BY Pengawas': p['APPROVED BY Pengawas'],
            'REJECTED BY Pengawas': p['REJECTED BY Pengawas'],
            'REJECTED BY Admin Kabupaten': p['REJECTED BY Admin Kabupaten'],
            'REVOKED BY Pengawas': p['REVOKED BY Pengawas']
          };
        });

        const ws = XLSX.utils.json_to_sheet(petugasData);
        XLSX.utils.book_append_sheet(wb, ws, "Ringkasan Petugas");
        XLSX.writeFile(wb, `data_monitoring_petugas_${dateStr}.xlsx`);
      } else if (type === 'pml') {
        // Prepare PML summary data by grouping petugasData
        const groups = {};
        data.petugas.forEach(p => {
          const pml = p.pml_name ? p.pml_name.trim() : '';
          if (!pml || pml.toLowerCase() === 'tanpa pml') return;
          if (!groups[pml]) {
            groups[pml] = {
              pmlName: pml,
              pplCount: 0,
              totalDinamis: 0,
              totalStatis: 0,
              open: 0,
              draft: 0,
              submitted: 0,
              approved: 0,
              rejected: 0,
              rejectedPml: 0,
              rejectedAdmin: 0,
              revoked: 0
            };
          }
          const subCount = (p['SUBMITTED BY Pencacah'] || 0) + (p['SUBMITTED RESPONDENT'] || 0);
          const appCount = p['APPROVED BY Pengawas'] || 0;
          const rejCount = (p['REJECTED BY Pengawas'] || 0) + (p['REJECTED BY Admin Kabupaten'] || 0);

          groups[pml].pplCount += 1;
          groups[pml].totalDinamis += p.total || 0;
          groups[pml].totalStatis += p.total_static || 0;
          groups[pml].open += p.OPEN || 0;
          groups[pml].draft += p.DRAFT || 0;
          groups[pml].submitted += subCount;
          groups[pml].approved += appCount;
          groups[pml].rejected += rejCount;
          groups[pml].rejectedPml += p['REJECTED BY Pengawas'] || 0;
          groups[pml].rejectedAdmin += p['REJECTED BY Admin Kabupaten'] || 0;
          groups[pml].revoked += p['REVOKED BY Pengawas'] || 0;
        });

        const pmlData = Object.values(groups).map(g => {
          const finished = g.approved + g.rejected;
          const pctDinamis = g.totalDinamis > 0 ? Math.max(0, Math.min(100, (finished / g.totalDinamis) * 100)) : 0;
          const pctStatis = g.totalStatis > 0 ? Math.max(0, Math.min(100, (finished / g.totalStatis) * 100)) : 0;
          return {
            'Nama PML / Pengawas': g.pmlName,
            'Jumlah PPL Under PML': g.pplCount,
            'Total Target Dinamis': g.totalDinamis,
            'Total Target Statis': g.totalStatis,
            'Persentase Dinamis (%)': pctDinamis.toFixed(2) + '%',
            'Persentase Statis (%)': pctStatis.toFixed(2) + '%',
            'OPEN': g.open,
            'DRAFT': g.draft,
            'SUBMITTED BY Pencacah': g.submitted,
            'APPROVED BY Pengawas': g.approved,
            'REJECTED BY Pengawas': g.rejectedPml,
            'REJECTED BY Admin Kabupaten': g.rejectedAdmin,
            'REVOKED BY Pengawas': g.revoked
          };
        }).sort((a, b) => a['Nama PML / Pengawas'].localeCompare(b['Nama PML / Pengawas']));

        const ws = XLSX.utils.json_to_sheet(pmlData);
        XLSX.utils.book_append_sheet(wb, ws, "Ringkasan PML");
        XLSX.writeFile(wb, `data_monitoring_pml_${dateStr}.xlsx`);
      } else {
        // Join SLS and Petugas data client-side
        const petugasMap = {};
        data.petugas.forEach(p => {
          petugasMap[p.username] = p;
        });

        const completeData = data.sls.map(s => {
          const p = petugasMap[s.username] || {};
          const finished = s.totalRegion - s.OPEN - s.DRAFT;
          const pctDinamis = s.totalRegion > 0 ? Math.max(0, Math.min(100, (finished / s.totalRegion) * 100)) : 0;
          const pctStatis = s.totalRegion_static > 0 ? Math.max(0, Math.min(100, (finished / s.totalRegion_static) * 100)) : 0;
          return {
            'Kode SLS (16 Digit)': s.regionCode,
            'Nama SLS': s.nmsls || '',
            'Nama Desa': s.nmdesa || '',
            'Nama Kecamatan': s.nmkec || '',
            'Nama Kabupaten': s.nmkab || '',
            'Username Petugas': s.username || '',
            'Nama Lengkap Petugas': p.real_name || '',
            'Nama PML / Pengawas': p.pml_name || '',
            'Role': s.role,
            'Total Target SLS Dinamis': s.totalRegion,
            'Total Target SLS Statis': s.totalRegion_static,
            'Persentase Dinamis (%)': pctDinamis.toFixed(2) + '%',
            'Persentase Statis (%)': pctStatis.toFixed(2) + '%',
            'OPEN': s.OPEN,
            'DRAFT': s.DRAFT,
            'SUBMITTED BY Pencacah': s['SUBMITTED BY Pencacah'],
            'SUBMITTED RESPONDENT': s['SUBMITTED RESPONDENT'],
            'APPROVED BY Pengawas': s['APPROVED BY Pengawas'],
            'REJECTED BY Pengawas': s['REJECTED BY Pengawas'],
            'REJECTED BY Admin Kabupaten': s['REJECTED BY Admin Kabupaten'],
            'REVOKED BY Pengawas': s['REVOKED BY Pengawas']
          };
        });

        const ws = XLSX.utils.json_to_sheet(completeData);
        
        // Force strings on the 16 digit region code to prevent scientific notation truncation in Excel
        if (ws['!ref']) {
          const range = XLSX.utils.decode_range(ws['!ref']);
          for (let r = range.s.r + 1; r <= range.e.r; ++r) {
            const cellRef = XLSX.utils.encode_cell({ r: r, c: 0 });
            if (ws[cellRef]) {
              ws[cellRef].t = 's'; // Force type string
            }
          }
        }

        XLSX.utils.book_append_sheet(wb, ws, "Detail SLS & Petugas");
        XLSX.writeFile(wb, `data_monitoring_sls_petugas_${dateStr}.xlsx`);
      }
    } catch (err) {
      alert(`Gagal mengunduh file Excel: ${err.message}`);
    } finally {
      setExportLoading(false);
    }
  };

  const fetchAdminLinksAndCats = async () => {
    setLinksLoading(true);
    setLinksError(null);
    try {
      const res = await fetch(getApiUrl('links.php'));
      const data = await res.json();
      if (data.status === 'success') {
        setLinksList(data.links || []);
        setCategoriesList(data.categories || []);
      } else {
        throw new Error(data.message || 'Gagal memuat data link & kategori.');
      }
    } catch (err) {
      setLinksError(err.message || 'Gagal mengambil data link.');
    } finally {
      setLinksLoading(false);
    }
  };

  useEffect(() => {
    if (isLoggedIn) {
      fetchDbStatus();
      if (adminSubTab === 'manage_links') {
        fetchAdminLinksAndCats();
      }
    }
  }, [isLoggedIn, adminSubTab]);

  // Sync default formCategory when categories load
  useEffect(() => {
    if (categoriesList.length > 0 && !formCategory) {
      setFormCategory(categoriesList[0].id);
    }
  }, [categoriesList]);

  // Auth Handlers
  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    if (usernameInput === 'adminbarru' && passwordInput === 'iyatawwa10') {
      sessionStorage.setItem('admin_logged_in', 'true');
      setIsLoggedIn(true);
      setLoginError('');
    } else {
      setLoginError('Username atau password Anda salah!');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('admin_logged_in');
    setIsLoggedIn(false);
    setUsernameInput('');
    setPasswordInput('');
    setShowPassword(false);
  };

  // CSV Template Exporters
  const downloadPetugasTemplate = () => {
    const headers = "username;role;total;OPEN;DRAFT;SUBMITTED BY Pencacah;SUBMITTED RESPONDENT;APPROVED BY Pengawas;REJECTED BY Pengawas;REJECTED BY Admin Kabupaten;REVOKED BY Pengawas\n";
    const row = "contoh.petugas@gmail.com;Pencacah;100;50;10;20;5;10;2;2;1\n";
    const blob = new Blob([headers + row], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "template_petugas.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadSlsTemplate = () => {
    const headers = "regionCode;totalRegion;username;OPEN;DRAFT;SUBMITTED BY Pencacah;SUBMITTED RESPONDENT;APPROVED BY Pengawas;REJECTED BY Pengawas;REJECTED BY Admin Kabupaten;REVOKED BY Pengawas\n";
    const row = "7310010006000400;164;contoh.petugas@gmail.com;150;5;5;0;3;1;0;0\n";
    const blob = new Blob([headers + row], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "template_sls.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Process file (CSV or Excel) and normalize values client-side
  const processFile = useCallback((file, type) => {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    const isExcel = ext === 'xlsx' || ext === 'xls';
    const isCsv = ext === 'csv';
    if (!isExcel && !isCsv) {
      const msg = { type: 'error', text: 'Format file tidak didukung. Gunakan CSV atau Excel (.xlsx/.xls).' };
      if (type === 'petugas') setMsgPetugas(msg); 
      else if (type === 'sls') setMsgSls(msg);
      else setMsgAlokasi(msg);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        let rows = [];
        if (isExcel) {
          const wb = XLSX.read(e.target.result, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        } else {
          // CSV: try semicolon first, then comma
          const text = new TextDecoder('utf-8').decode(new Uint8Array(e.target.result));
          const lines = text.trim().split(/\r?\n/);
          const delimiter = lines[0].includes(';') ? ';' : ',';
          rows = lines.map(line => line.split(delimiter).map(cell => {
            let clean = cell.trim();
            if (clean.startsWith('"') && clean.endsWith('"')) {
              clean = clean.substring(1, clean.length - 1).replace(/""/g, '"');
            }
            return clean;
          }));
        }

        if (rows.length < 2) {
          const msg = { type: 'error', text: 'File kosong atau tidak memiliki data yang cukup.' };
          if (type === 'petugas') setMsgPetugas(msg); 
          else if (type === 'sls') setMsgSls(msg);
          else if (type === 'alokasi') setMsgAlokasi(msg);
          else if (type === 'target_petugas_static') setMsgStaticPetugas(msg);
          else setMsgStaticSls(msg);
          return;
        }

        const headers = rows[0].map(h => String(h).trim());
        const dataRows = rows.slice(1).filter(r => r.some(cell => String(cell).trim() !== ''));

        // Target headers to be normalized to match php backend keys exactly
        const expectedHeaders = {
          petugas: ['username', 'role', 'total', 'OPEN', 'DRAFT', 'SUBMITTED BY Pencacah', 'SUBMITTED RESPONDENT', 'APPROVED BY Pengawas', 'REJECTED BY Pengawas', 'REJECTED BY Admin Kabupaten', 'REVOKED BY Pengawas'],
          sls: ['regionCode', 'totalRegion', 'username', 'OPEN', 'DRAFT', 'SUBMITTED BY Pencacah', 'SUBMITTED RESPONDENT', 'APPROVED BY Pengawas', 'REJECTED BY Pengawas', 'REJECTED BY Admin Kabupaten', 'REVOKED BY Pengawas'],
          alokasi: ['kdprov', 'kdkab', 'kdkec', 'kddesa', 'kdsls', 'kdsubsls', 'id_subsls', 'nmprov', 'nmkab', 'nmkec', 'nmdesa', 'nmsls', 'nmsubsls', 'PENGAWAS', 'PENCACAH', 'PML (ID Sobat)', 'PPL (ID Sobat)', 'No HP PML', 'No HP PPL'],
          target_petugas_static: ['username', 'total'],
          target_sls_static: ['regionCode', 'totalRegion', 'id_subsls', 'total']
        };

        // Match case-insensitively and normalize headers
        for (let idx = 0; idx < headers.length; idx++) {
          const rawHeader = headers[idx];
          const cleanHeader = rawHeader.toLowerCase().replace(/[\s_\-]/g, '');
          
          const targets = expectedHeaders[type];
          const match = targets.find(t => {
            const cleanT = t.toLowerCase().replace(/[\s_\-]/g, '');
            // Map idsubsls or idsubssls or id_subsls to regionCode for SLS
            if (type === 'sls' && cleanT === 'regioncode' && (cleanHeader === 'idsubsls' || cleanHeader === 'idsubssls')) {
              return true;
            }
            return cleanHeader === cleanT;
          });
          
          if (match) {
            headers[idx] = match;
          }
        }

        // Find index of regionCode for SLS type and id_subsls for alokasi type
        const regionCodeIndex = headers.indexOf('regionCode') !== -1 ? headers.indexOf('regionCode') : headers.indexOf('id_subsls');
        const idSubslsIndex = headers.indexOf('id_subsls');

        // Clean values, format scientific notation, strip single quote prefix
        const cleanDataRows = dataRows.map(row => {
          const newRow = [];
          for (let i = 0; i < headers.length; i++) {
            let val = row[i] !== undefined ? String(row[i]).trim() : '';
            if ((type === 'sls' && i === regionCodeIndex) || (type === 'alokasi' && i === idSubslsIndex) || (type === 'target_sls_static' && i === regionCodeIndex)) {
              // Strip surrounding double quotes if any
              if (val.startsWith('"') && val.endsWith('"')) {
                val = val.slice(1, -1).trim();
              }
              // Strip leading single quote
              if (val.startsWith("'")) {
                val = val.substring(1).trim();
              }
              // Check for scientific notation (e.g. 7.310e15 or 7.31001e+15)
              if (/e/i.test(val)) {
                const num = Number(val);
                if (!isNaN(num)) {
                  val = num.toFixed(0);
                }
              }
              // Strip any trailing decimal part (e.g. 7310010006000400.0)
              if (val.includes('.')) {
                val = val.split('.')[0];
              }
            }
            newRow.push(val);
          }
          return newRow;
        });

        // Convert the cleaned/normalized rows to a semicolon-delimited CSV string manually
        // to avoid local regional formatting settings or type coercion bugs in sheet_to_csv
        const csvText = [headers, ...cleanDataRows].map(row => 
          row.map(cell => {
            const val = String(cell);
            // If cell contains semicolon, newline, carriage return, or double quote, escape it
            if (val.includes(';') || val.includes('\n') || val.includes('\r') || val.includes('"')) {
              return '"' + val.replace(/"/g, '""') + '"';
            }
            return val;
          }).join(';')
        ).join('\r\n');

        const csvBlob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
        
        const originalName = file.name;
        const baseName = originalName.substring(0, originalName.lastIndexOf('.')) || originalName;
        const csvFile = new File([csvBlob], `${baseName}.csv`, { type: 'text/csv' });

        if (type === 'petugas') {
          setFilePetugas(csvFile);
          setMsgPetugas(null);
        } else if (type === 'sls') {
          setFileSls(csvFile);
          setMsgSls(null);
        } else if (type === 'alokasi') {
          setFileAlokasi(csvFile);
          setMsgAlokasi(null);
        } else if (type === 'target_petugas_static') {
          setFileStaticPetugas(csvFile);
          setMsgStaticPetugas(null);
        } else {
          setFileStaticSls(csvFile);
          setMsgStaticSls(null);
        }
      } catch (err) {
        const msg = { type: 'error', text: `Gagal memproses file: ${err.message}` };
        if (type === 'petugas') setMsgPetugas(msg); 
        else if (type === 'sls') setMsgSls(msg);
        else if (type === 'alokasi') setMsgAlokasi(msg);
        else if (type === 'target_petugas_static') setMsgStaticPetugas(msg);
        else setMsgStaticSls(msg);
      }
    };
    reader.readAsArrayBuffer(file);
  }, []);

  // Handle file select
  const handleFileChange = (e, type) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) processFile(selectedFile, type);
    e.target.value = '';
  };

  // Handle drag-drop events
  const handleDrop = (e, type) => {
    e.preventDefault();
    setDragOver(p => ({ ...p, [type]: false }));
    const file = e.dataTransfer.files[0];
    if (file) processFile(file, type);
  };

  // Upload handler
  const handleUpload = async (type) => {
    let file = null;
    if (type === 'petugas') file = filePetugas;
    else if (type === 'sls') file = fileSls;
    else if (type === 'alokasi') file = fileAlokasi;
    else if (type === 'target_petugas_static') file = fileStaticPetugas;
    else if (type === 'target_sls_static') file = fileStaticSls;

    if (!file) return;

    if (type === 'petugas') {
      setUploadingPetugas(true);
      setMsgPetugas(null);
    } else if (type === 'sls') {
      setUploadingSls(true);
      setMsgSls(null);
    } else if (type === 'alokasi') {
      setUploadingAlokasi(true);
      setMsgAlokasi(null);
    } else if (type === 'target_petugas_static') {
      setUploadingStaticPetugas(true);
      setMsgStaticPetugas(null);
    } else {
      setUploadingStaticSls(true);
      setMsgStaticSls(null);
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(getApiUrl(`upload.php?type=${type}`), {
        method: 'POST',
        body: formData
      });
      
      const data = await res.json();

      if (res.ok && data.status === 'success') {
        const successMsg = data.message || 'File berhasil diunggah dan diproses.';
        if (type === 'petugas') {
          setMsgPetugas({ type: 'success', text: successMsg });
          setFilePetugas(null);
          if (fileInputPetugasRef.current) fileInputPetugasRef.current.value = '';
        } else if (type === 'sls') {
          setMsgSls({ type: 'success', text: successMsg });
          setFileSls(null);
          if (fileInputSlsRef.current) fileInputSlsRef.current.value = '';
        } else if (type === 'alokasi') {
          setMsgAlokasi({ type: 'success', text: successMsg });
          setFileAlokasi(null);
          if (fileInputAlokasiRef.current) fileInputAlokasiRef.current.value = '';
        } else if (type === 'target_petugas_static') {
          setMsgStaticPetugas({ type: 'success', text: successMsg });
          setFileStaticPetugas(null);
          if (fileInputStaticPetugasRef.current) fileInputStaticPetugasRef.current.value = '';
        } else if (type === 'target_sls_static') {
          setMsgStaticSls({ type: 'success', text: successMsg });
          setFileStaticSls(null);
          if (fileInputStaticSlsRef.current) fileInputStaticSlsRef.current.value = '';
        }
        // Refresh db counts
        fetchDbStatus();
        // Notify parent with toast info
        if (onUploadSuccess) {
          onUploadSuccess({
            type: 'success',
            title: `Upload CSV ${type === 'petugas' ? 'Petugas' : (type === 'sls' ? 'SLS' : (type === 'alokasi' ? 'Alokasi' : 'Target Statis'))} Berhasil`,
            message: successMsg
          });
        }
      } else {
        throw new Error(data.message || 'Terjadi kesalahan saat mengunggah file.');
      }
    } catch (e) {
      const errorMsg = e.message || 'Gagal mengunggah file.';
      if (type === 'petugas') {
        setMsgPetugas({ type: 'error', text: errorMsg });
      } else if (type === 'sls') {
        setMsgSls({ type: 'error', text: errorMsg });
      } else if (type === 'alokasi') {
        setMsgAlokasi({ type: 'error', text: errorMsg });
      } else if (type === 'target_petugas_static') {
        setMsgStaticPetugas({ type: 'error', text: errorMsg });
      } else {
        setMsgStaticSls({ type: 'error', text: errorMsg });
      }
      if (onUploadSuccess) {
        onUploadSuccess({
          type: 'error',
          title: `Upload CSV ${type === 'petugas' ? 'Petugas' : (type === 'sls' ? 'SLS' : (type === 'alokasi' ? 'Alokasi' : 'Target Statis'))} Gagal`,
          message: errorMsg
        });
      }
    } finally {
      if (type === 'petugas') {
        setUploadingPetugas(false);
      } else if (type === 'sls') {
        setUploadingSls(false);
      } else if (type === 'alokasi') {
        setUploadingAlokasi(false);
      } else if (type === 'target_petugas_static') {
        setUploadingStaticPetugas(false);
      } else {
        setUploadingStaticSls(false);
      }
    }
  };

  // Link Management Handlers
  const handleLinkSubmit = async (e) => {
    e.preventDefault();
    setManagingLink(true);
    setLinkMsg(null);

    const activeCat = formCategory || (categoriesList[0] ? categoriesList[0].id : 'pedoman');

    const payload = {
      action: editId ? 'edit' : 'add',
      id: editId,
      category: activeCat,
      title: formTitle,
      description: formDescription,
      url: formUrl,
      tags: formTags,
      password: 'iyatawwa10'
    };

    try {
      const res = await fetch(getApiUrl('links.php'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok && data.status === 'success') {
        setLinkMsg({ type: 'success', text: data.message });
        setFormCategory(categoriesList[0] ? categoriesList[0].id : '');
        setFormTitle('');
        setFormDescription('');
        setFormUrl('');
        setFormTags('');
        setEditId(null);
        fetchAdminLinksAndCats();
        if (onUploadSuccess) {
          onUploadSuccess({
            type: 'success',
            title: editId ? 'Edit Tautan Berhasil' : 'Tambah Tautan Berhasil',
            message: data.message
          });
        }
      } else {
        throw new Error(data.message || 'Gagal memproses tautan.');
      }
    } catch (err) {
      setLinkMsg({ type: 'error', text: err.message });
    } finally {
      setManagingLink(false);
    }
  };

  const handleDeleteLink = async (id, title) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus tautan: "${title}"?`)) {
      return;
    }

    try {
      const res = await fetch(getApiUrl('links.php'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          id: id,
          password: 'iyatawwa10'
        })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        if (onUploadSuccess) {
          onUploadSuccess({
            type: 'success',
            title: 'Hapus Tautan Berhasil',
            message: `Tautan "${title}" berhasil dihapus dari database.`
          });
        }
        fetchAdminLinksAndCats();
      } else {
        throw new Error(data.message || 'Gagal menghapus link.');
      }
    } catch (err) {
      alert(err.message || 'Gagal menghapus link.');
    }
  };

  const startEditLink = (link) => {
    setEditId(link.id);
    setFormCategory(link.category);
    setFormTitle(link.title);
    setFormDescription(link.description || '');
    setFormUrl(link.url);
    setFormTags(link.tags || '');
    setLinkMsg(null);
  };

  const cancelEditLink = () => {
    setEditId(null);
    setFormCategory(categoriesList[0] ? categoriesList[0].id : '');
    setFormTitle('');
    setFormDescription('');
    setFormUrl('');
    setFormTags('');
    setLinkMsg(null);
  };

  // Category Management Handlers
  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    setManagingCat(true);
    setCatMsg(null);

    // Validate ID: alphanumeric and hyphens only, lowercase
    const slug = catFormId.replace(/[^a-zA-Z0-9\-]/g, '').toLowerCase();
    if (!slug) {
      setCatMsg({ type: 'error', text: 'ID Kategori tidak valid (hanya huruf, angka, dan strip).' });
      setManagingCat(false);
      return;
    }

    const payload = {
      action: 'add_category',
      id: slug,
      name: catFormName,
      icon: catFormIcon,
      color: catFormColor,
      password: 'iyatawwa10'
    };

    try {
      const res = await fetch(getApiUrl('links.php'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok && data.status === 'success') {
        setCatMsg({ type: 'success', text: data.message });
        setCatFormId('');
        setCatFormName('');
        setCatFormIcon('fa-solid fa-link');
        setCatFormColor('var(--orange-primary)');
        fetchAdminLinksAndCats();
        if (onUploadSuccess) {
          onUploadSuccess({
            type: 'success',
            title: 'Kategori Ditambahkan',
            message: `Kategori "${catFormName}" berhasil ditambahkan ke database.`
          });
        }
      } else {
        throw new Error(data.message || 'Gagal memproses kategori.');
      }
    } catch (err) {
      setCatMsg({ type: 'error', text: err.message });
    } finally {
      setManagingCat(false);
    }
  };

  const handleDeleteCategory = async (id, name) => {
    const confirmMsg = `PERINGATAN KERAS:\nMenghapus kategori "${name}" akan otomatis menghapus SELURUH tautan penting di dalamnya secara permanen!\n\nApakah Anda yakin ingin melanjutkan?`;
    if (!window.confirm(confirmMsg)) {
      return;
    }

    try {
      const res = await fetch(getApiUrl('links.php'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_category',
          id: id,
          password: 'iyatawwa10'
        })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        if (onUploadSuccess) {
          onUploadSuccess({
            type: 'success',
            title: 'Kategori Dihapus',
            message: `Kategori "${name}" beserta seluruh tautannya berhasil dihapus.`
          });
        }
        fetchAdminLinksAndCats();
        // Reset formCategory selection if deleted
        if (formCategory === id) {
          setFormCategory('');
        }
      } else {
        throw new Error(data.message || 'Gagal menghapus kategori.');
      }
    } catch (err) {
      alert(err.message || 'Gagal menghapus kategori.');
    }
  };

  // 1. Render Login Form if unauthorized
  if (!isLoggedIn) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', padding: '1rem' }}>
        <div className="glass-card" style={{ width: '100%', maxWidth: '420px', padding: '2.5rem 2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', boxShadow: 'var(--shadow-hover)' }}>
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ background: 'linear-gradient(135deg, var(--orange-light), var(--orange-primary))', width: '56px', height: '56px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto', boxShadow: '0 8px 24px rgba(255, 102, 0, 0.2)', color: '#fff', fontSize: '1.6rem' }}>
              <i className="fa-solid fa-user-lock"></i>
            </div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '0.5rem' }}>Login Administrator</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Masukkan kredensial Anda untuk mengelola database</p>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}><i className="fa-solid fa-user"></i> Username</label>
              <input 
                type="text" 
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                style={{ width: '100%', padding: '0.75rem 1rem', border: '1px solid var(--glass-border)', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.9rem', outline: 'none' }}
                placeholder="Masukkan username..."
                required
              />
            </div>

            <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}><i className="fa-solid fa-lock"></i> Password</label>
              <div style={{ position: 'relative', width: '100%' }}>
                <input 
                  type={showPassword ? "text" : "password"} 
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem 2.75rem 0.75rem 1rem', border: '1px solid var(--glass-border)', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.9rem', outline: 'none' }}
                  placeholder="Masukkan password..."
                  required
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
              <i className="fa-solid fa-right-to-bracket"></i> Masuk Ke Panel Admin
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. Render Admin panel content if logged in
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Admin Title & Logout Header */}
      <div className="glass-card" style={{ padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <i className="fa-solid fa-user-shield" style={{ fontSize: '1.4rem', color: 'var(--orange-primary)' }}></i>
          <span style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--text-main)' }}>Panel Administrator BPS Barru</span>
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
          <i className="fa-solid fa-right-from-bracket" style={{ marginRight: '0.35rem' }}></i> Logout dari Admin
        </button>
      </div>

      {/* Admin Sub Navigation Tabs */}
      <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid rgba(15, 23, 42, 0.05)', paddingBottom: '0.75rem', flexWrap: 'wrap' }}>
        <button 
          onClick={() => setAdminSubTab('csv_upload')}
          style={{
            background: adminSubTab === 'csv_upload' ? 'linear-gradient(135deg, var(--orange-light), var(--orange-primary))' : 'rgba(255, 102, 0, 0.04)',
            color: adminSubTab === 'csv_upload' ? '#fff' : 'var(--text-secondary)',
            border: 'none',
            padding: '0.6rem 1.2rem',
            borderRadius: '10px',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'var(--transition)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          <i className="fa-solid fa-cloud-arrow-up"></i>
          Kelola Unggahan CSV
        </button>
        
        <button 
          onClick={() => setAdminSubTab('manage_links')}
          style={{
            background: adminSubTab === 'manage_links' ? 'linear-gradient(135deg, var(--orange-light), var(--orange-primary))' : 'rgba(255, 102, 0, 0.04)',
            color: adminSubTab === 'manage_links' ? '#fff' : 'var(--text-secondary)',
            border: 'none',
            padding: '0.6rem 1.2rem',
            borderRadius: '10px',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
            transition: 'var(--transition)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          <i className="fa-solid fa-link"></i>
          Kelola Tautan Manajerial
        </button>
      </div>

      {/* Tab Contents */}
      {adminSubTab === 'csv_upload' ? (
        <div className="admin-grid">
          {/* Left Column: Database Status & Templates */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Card 1: MySQL Status */}
            <div className="glass-card db-status-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                <i className="fa-solid fa-database"></i> Status Database MySQL
              </h3>
              
              {dbLoading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)' }}>
                  <div className="loading-spinner" style={{ width: '20px', height: '20px', borderWidth: '2px' }}></div>
                  <span>Mengecek status...</span>
                </div>
              ) : dbStatus?.connected ? (
                <>
                  <div className="status-indicator connected">
                    <span className="indicator-dot pulse"></span>
                    <span>Terhubung ke MySQL</span>
                  </div>
                  
                  <div className="db-meta-list" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
                    <div className="db-meta-item" style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(15,23,42,0.05)', paddingBottom: '0.25rem' }}>
                      <span className="db-meta-label" style={{ color: 'var(--text-secondary)' }}>Nama Database</span>
                      <span className="db-meta-value" style={{ fontWeight: 600 }}>{dbStatus.database}</span>
                    </div>
                    <div className="db-meta-item" style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(15,23,42,0.05)', paddingBottom: '0.25rem' }}>
                      <span className="db-meta-label" style={{ color: 'var(--text-secondary)' }}>Total Data Petugas</span>
                      <span className="db-meta-value" style={{ fontWeight: 600 }}>{dbStatus.petugas_count.toLocaleString('id-ID')} baris</span>
                    </div>
                    <div className="db-meta-item" style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="db-meta-label" style={{ color: 'var(--text-secondary)' }}>Total Data SLS / Wilayah</span>
                      <span className="db-meta-value" style={{ fontWeight: 600 }}>{dbStatus.sls_count.toLocaleString('id-ID')} baris</span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="status-indicator disconnected">
                    <span className="indicator-dot"></span>
                    <span>Gagal Terhubung</span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: '#dc2626', lineHeight: 1.4, margin: '0' }}>
                    <strong>Error:</strong> {dbStatus?.message || 'Database tidak dapat dihubungi.'}
                  </p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4, margin: '0' }}>
                    Pastikan Apache dan MySQL server pada control panel MAMP Anda dalam posisi <strong>nyala</strong> (Running).
                  </p>
                </>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button 
                  onClick={fetchDbStatus} 
                  className="reset-filter-btn" 
                  style={{ width: '100%', padding: '0.6rem', fontSize: '0.85rem' }}
                >
                  <i className="fa-solid fa-arrows-rotate"></i> Perbarui Status
                </button>
              </div>
            </div>

            {/* Card Baru: Unduh Data Monitoring */}
            {dbStatus?.connected && (
              <div className="glass-card monitoring-download-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                  <i className="fa-solid fa-file-export" style={{ color: '#16a34a' }}></i> Unduh Data Monitoring
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.4, margin: '0' }}>
                  Unduh data teraktual yang saat ini tersimpan di database untuk memantau petugas di setiap wilayah SLS.
                </p>

                <div style={{ background: 'rgba(15,23,42,0.02)', padding: '0.75rem', borderRadius: '8px', border: '1px solid rgba(15,23,42,0.05)', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.8rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Update Data Petugas:</span>
                    <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{dbStatus.last_upload_petugas || 'Belum diunggah'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Update Data Wilayah (SLS):</span>
                    <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{dbStatus.last_upload_sls || 'Belum diunggah'}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.25rem' }}>
                  {/* Complete data downloads */}
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <i className="fa-solid fa-location-dot" style={{ fontSize: '0.75rem', color: '#16a34a' }}></i>
                      <span>Data Lengkap Wilayah (SLS + Petugas):</span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button 
                        onClick={() => window.open(getApiUrl('export_csv.php?type=complete'), '_blank')}
                        className="sidebar-item" 
                        style={{ flex: 1, border: '1px solid rgba(22, 163, 74, 0.25)', background: 'rgba(22, 163, 74, 0.03)', padding: '0.65rem 0.5rem', borderRadius: '10px', height: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                        title="Unduh format CSV (Delimiter titik koma)"
                      >
                        <i className="fa-solid fa-file-csv" style={{ color: '#16a34a', fontSize: '0.95rem' }}></i>
                        <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>Unduh CSV</span>
                      </button>
                      <button 
                        onClick={() => handleDownloadXlsx('complete')}
                        disabled={exportLoading}
                        className="sidebar-item" 
                        style={{ flex: 1, border: '1px solid rgba(37, 99, 235, 0.25)', background: 'rgba(37, 99, 235, 0.03)', padding: '0.65rem 0.5rem', borderRadius: '10px', height: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                        title="Unduh format Excel XLSX asli"
                      >
                        {exportLoading ? (
                          <div className="loading-spinner" style={{ width: '12px', height: '12px', borderWidth: '1.5px' }}></div>
                        ) : (
                          <i className="fa-solid fa-file-excel" style={{ color: '#2563eb', fontSize: '0.95rem' }}></i>
                        )}
                        <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>Unduh XLSX</span>
                      </button>
                    </div>
                  </div>

                  {/* Summary data downloads */}
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <i className="fa-solid fa-user-gear" style={{ fontSize: '0.75rem', color: 'var(--orange-primary)' }}></i>
                      <span>Ringkasan Progres Petugas:</span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button 
                        onClick={() => window.open(getApiUrl('export_csv.php?type=petugas'), '_blank')}
                        className="sidebar-item" 
                        style={{ flex: 1, border: '1px solid rgba(255, 102, 0, 0.15)', background: 'rgba(255, 102, 0, 0.02)', padding: '0.65rem 0.5rem', borderRadius: '10px', height: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                        title="Unduh format CSV (Delimiter titik koma)"
                      >
                        <i className="fa-solid fa-file-csv" style={{ color: 'var(--orange-primary)', fontSize: '0.95rem' }}></i>
                        <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>Unduh CSV</span>
                      </button>
                      <button 
                        onClick={() => handleDownloadXlsx('petugas')}
                        disabled={exportLoading}
                        className="sidebar-item" 
                        style={{ flex: 1, border: '1px solid rgba(37, 99, 235, 0.25)', background: 'rgba(37, 99, 235, 0.03)', padding: '0.65rem 0.5rem', borderRadius: '10px', height: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                        title="Unduh format Excel XLSX asli"
                      >
                        {exportLoading ? (
                          <div className="loading-spinner" style={{ width: '12px', height: '12px', borderWidth: '1.5px' }}></div>
                        ) : (
                          <i className="fa-solid fa-file-excel" style={{ color: '#2563eb', fontSize: '0.95rem' }}></i>
                        )}
                        <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>Unduh XLSX</span>
                      </button>
                    </div>
                  </div>

                  {/* PML summary data downloads */}
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <i className="fa-solid fa-user-shield" style={{ fontSize: '0.75rem', color: '#8b5cf6' }}></i>
                      <span>Ringkasan Progres Pengawas (PML):</span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button 
                        onClick={() => window.open(getApiUrl('export_csv.php?type=pml'), '_blank')}
                        className="sidebar-item" 
                        style={{ flex: 1, border: '1px solid rgba(139, 92, 246, 0.25)', background: 'rgba(139, 92, 246, 0.03)', padding: '0.65rem 0.5rem', borderRadius: '10px', height: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                        title="Unduh format CSV (Delimiter titik koma)"
                      >
                        <i className="fa-solid fa-file-csv" style={{ color: '#8b5cf6', fontSize: '0.95rem' }}></i>
                        <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>Unduh CSV</span>
                      </button>
                      <button 
                        onClick={() => handleDownloadXlsx('pml')}
                        disabled={exportLoading}
                        className="sidebar-item" 
                        style={{ flex: 1, border: '1px solid rgba(37, 99, 235, 0.25)', background: 'rgba(37, 99, 235, 0.03)', padding: '0.65rem 0.5rem', borderRadius: '10px', height: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', cursor: 'pointer' }}
                        title="Unduh format Excel XLSX asli"
                      >
                        {exportLoading ? (
                          <div className="loading-spinner" style={{ width: '12px', height: '12px', borderWidth: '1.5px' }}></div>
                        ) : (
                          <i className="fa-solid fa-file-excel" style={{ color: '#2563eb', fontSize: '0.95rem' }}></i>
                        )}
                        <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>Unduh XLSX</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Card 2: Download Template CSV */}
            <div className="glass-card templates-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                <i className="fa-solid fa-file-arrow-down"></i> Template & Format CSV
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.4, margin: '0' }}>
                Unduh contoh file CSV berformat titik koma (<code>;</code>) untuk memastikan format kolom sudah sesuai sebelum diunggah.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.25rem' }}>
                <button 
                  onClick={downloadPetugasTemplate} 
                  className="sidebar-item" 
                  style={{ border: '1px solid rgba(255, 102, 0, 0.15)', background: 'rgba(255, 102, 0, 0.02)', padding: '0.65rem 0.85rem', width: '100%', borderRadius: '10px', height: 'auto' }}
                >
                  <i className="fa-solid fa-download" style={{ color: 'var(--orange-primary)', fontSize: '0.95rem' }}></i>
                  <span style={{ fontSize: '0.85rem' }}>Template CSV Petugas</span>
                </button>

                <button 
                  onClick={downloadSlsTemplate} 
                  className="sidebar-item" 
                  style={{ border: '1px solid rgba(255, 102, 0, 0.15)', background: 'rgba(255, 102, 0, 0.02)', padding: '0.65rem 0.85rem', width: '100%', borderRadius: '10px', height: 'auto' }}
                >
                  <i className="fa-solid fa-download" style={{ color: 'var(--orange-primary)', fontSize: '0.95rem' }}></i>
                  <span style={{ fontSize: '0.85rem' }}>Template CSV SLS</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: File Upload Area */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Card 3: Upload Pegawai */}
            <div className="glass-card upload-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                <i className="fa-solid fa-file-arrow-up"></i> Unggah Data Petugas
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0' }}>
                File CSV atau Excel berisi kolom target pencacahan dan progres pengerjaan (OPEN, DRAFT, dll).
              </p>

              <div
                className={`upload-zone ${dragOver.petugas ? 'drag-over' : ''}`}
                onClick={() => fileInputPetugasRef.current && fileInputPetugasRef.current.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(p => ({ ...p, petugas: true })); }}
                onDragLeave={() => setDragOver(p => ({ ...p, petugas: false }))}
                onDrop={(e) => handleDrop(e, 'petugas')}
              >
                <i className="fa-solid fa-cloud-arrow-up upload-icon"></i>
                {filePetugas ? (
                  <div>
                    <div className="file-info" style={{ color: '#16a34a', fontWeight: 600 }}>
                      <i className="fa-solid fa-circle-check" style={{ marginRight: '0.35rem' }}></i>
                      {filePetugas.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {(filePetugas.size / 1024).toFixed(1)} KB — Klik untuk mengganti file
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="file-info">Seret file ke sini atau klik untuk memilih</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      Format yang didukung: <code>.csv</code> atau <code>.xlsx</code> / <code>.xls</code>
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  ref={fileInputPetugasRef}
                  style={{ display: 'none' }}
                  onChange={(e) => handleFileChange(e, 'petugas')}
                />
              </div>

              {msgPetugas && (
                <div className={`alert-message ${msgPetugas.type}`}>
                  <i className={msgPetugas.type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'}></i>
                  <span>{msgPetugas.text}</span>
                </div>
              )}

              {filePetugas && (
                <div style={{ display: 'flex', gap: '0.65rem' }}>
                  <button
                    onClick={() => handleUpload('petugas')}
                    disabled={uploadingPetugas}
                    className="upload-btn"
                    style={{ flex: 1, padding: '0.65rem' }}
                  >
                    {uploadingPetugas ? (
                      <><div className="loading-spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderTopColor: '#fff' }}></div><span>Mengunggah...</span></>
                    ) : (
                      <><i className="fa-solid fa-upload"></i><span>Unggah ke Database</span></>
                    )}
                  </button>
                  <button
                    className="reset-filter-btn"
                    style={{ padding: '0.65rem 1rem', fontSize: '0.85rem', margin: 0 }}
                    onClick={() => {
                      setFilePetugas(null);
                      if (fileInputPetugasRef.current) fileInputPetugasRef.current.value = '';
                      setMsgPetugas(null);
                    }}
                    disabled={uploadingPetugas}
                    title="Batalkan pilihan file"
                  >
                    <i className="fa-solid fa-trash-can"></i> Hapus
                  </button>
                </div>
              )}
            </div>

            {/* Card 4: Upload SLS */}
            <div className="glass-card upload-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                <i className="fa-solid fa-file-arrow-up"></i> Unggah Data Wilayah (SLS)
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0' }}>
                File CSV atau Excel SLS untuk memperbarui rincian target per desa, kecamatan, dan wilayah SLS terkait.
              </p>

              <div
                className={`upload-zone ${dragOver.sls ? 'drag-over' : ''}`}
                onClick={() => fileInputSlsRef.current && fileInputSlsRef.current.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(p => ({ ...p, sls: true })); }}
                onDragLeave={() => setDragOver(p => ({ ...p, sls: false }))}
                onDrop={(e) => handleDrop(e, 'sls')}
              >
                <i className="fa-solid fa-cloud-arrow-up upload-icon"></i>
                {fileSls ? (
                  <div>
                    <div className="file-info" style={{ color: '#16a34a', fontWeight: 600 }}>
                      <i className="fa-solid fa-circle-check" style={{ marginRight: '0.35rem' }}></i>
                      {fileSls.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {(fileSls.size / 1024).toFixed(1)} KB — Klik untuk mengganti file
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="file-info">Seret file ke sini atau klik untuk memilih</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      Format yang didukung: <code>.csv</code> atau <code>.xlsx</code> / <code>.xls</code>
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  ref={fileInputSlsRef}
                  style={{ display: 'none' }}
                  onChange={(e) => handleFileChange(e, 'sls')}
                />
              </div>

              {msgSls && (
                <div className={`alert-message ${msgSls.type}`}>
                  <i className={msgSls.type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'}></i>
                  <span>{msgSls.text}</span>
                </div>
              )}

              {fileSls && (
                <div style={{ display: 'flex', gap: '0.65rem' }}>
                  <button
                    onClick={() => handleUpload('sls')}
                    disabled={uploadingSls}
                    className="upload-btn"
                    style={{ flex: 1, padding: '0.65rem' }}
                  >
                    {uploadingSls ? (
                      <><div className="loading-spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderTopColor: '#fff' }}></div><span>Mengunggah...</span></>
                    ) : (
                      <><i className="fa-solid fa-upload"></i><span>Unggah ke Database</span></>
                    )}
                  </button>
                  <button
                    className="reset-filter-btn"
                    style={{ padding: '0.65rem 1rem', fontSize: '0.85rem', margin: 0 }}
                    onClick={() => {
                      setFileSls(null);
                      if (fileInputSlsRef.current) fileInputSlsRef.current.value = '';
                      setMsgSls(null);
                    }}
                    disabled={uploadingSls}
                    title="Batalkan pilihan file"
                  >
                    <i className="fa-solid fa-trash-can"></i> Hapus
                  </button>
                </div>
              )}
            </div>

            {/* Card 5: Upload Alokasi Petugas & SLS */}
            <div className="glass-card upload-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                <i className="fa-solid fa-people-arrows" style={{ color: 'var(--orange-primary)' }}></i> Unggah Alokasi Petugas & SLS (PPL/PML)
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0' }}>
                File CSV alokasi petugas terbaru untuk mengubah nama PML, PPL, dan pemetaan wilayah SLS tugasnya secara otomatis.
              </p>

              <div
                className={`upload-zone ${dragOver.alokasi ? 'drag-over' : ''}`}
                onClick={() => fileInputAlokasiRef.current && fileInputAlokasiRef.current.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(p => ({ ...p, alokasi: true })); }}
                onDragLeave={() => setDragOver(p => ({ ...p, alokasi: false }))}
                onDrop={(e) => handleDrop(e, 'alokasi')}
              >
                <i className="fa-solid fa-cloud-arrow-up upload-icon"></i>
                {fileAlokasi ? (
                  <div>
                    <div className="file-info" style={{ color: '#16a34a', fontWeight: 600 }}>
                      <i className="fa-solid fa-circle-check" style={{ marginRight: '0.35rem' }}></i>
                      {fileAlokasi.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {(fileAlokasi.size / 1024).toFixed(1)} KB — Klik untuk mengganti file
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="file-info">Seret file ke sini atau klik untuk memilih</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      Format yang didukung: <code>.csv</code> atau <code>.xlsx</code> / <code>.xls</code>
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  ref={fileInputAlokasiRef}
                  style={{ display: 'none' }}
                  onChange={(e) => handleFileChange(e, 'alokasi')}
                />
              </div>

              {msgAlokasi && (
                <div className={`alert-message ${msgAlokasi.type}`}>
                  <i className={msgAlokasi.type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'}></i>
                  <span>{msgAlokasi.text}</span>
                </div>
              )}

              {fileAlokasi && (
                <div style={{ display: 'flex', gap: '0.65rem' }}>
                  <button
                    onClick={() => handleUpload('alokasi')}
                    disabled={uploadingAlokasi}
                    className="upload-btn"
                    style={{ flex: 1, padding: '0.65rem' }}
                  >
                    {uploadingAlokasi ? (
                      <><div className="loading-spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderTopColor: '#fff' }}></div><span>Mengunggah...</span></>
                    ) : (
                      <><i className="fa-solid fa-upload"></i><span>Unggah & Sinkronisasi DB</span></>
                    )}
                  </button>
                  <button
                    className="reset-filter-btn"
                    style={{ padding: '0.65rem 1rem', fontSize: '0.85rem', margin: 0 }}
                    onClick={() => {
                      setFileAlokasi(null);
                      if (fileInputAlokasiRef.current) fileInputAlokasiRef.current.value = '';
                      setMsgAlokasi(null);
                    }}
                    disabled={uploadingAlokasi}
                    title="Batalkan pilihan file"
                  >
                    <i className="fa-solid fa-trash-can"></i> Hapus
                  </button>
                </div>
              )}
            </div>

            {/* Divider / Subheader untuk Target Statis */}
            <div style={{ borderTop: '2px dashed rgba(15, 23, 42, 0.08)', margin: '1.5rem 0' }}></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <i className="fa-solid fa-anchor" style={{ color: '#2563eb', fontSize: '1.1rem' }}></i>
              <span style={{ fontWeight: 700, fontSize: '1rem', color: '#1e3a8a' }}>Konfigurasi Target Statis (Baseline)</span>
            </div>

            {/* Card 6: Upload Target Statis Petugas */}
            <div className="glass-card upload-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', borderLeft: '4px solid #2563eb' }}>
              <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                <i className="fa-solid fa-circle-user" style={{ color: '#2563eb' }}></i> Unggah Target Statis Petugas (PPL)
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0' }}>
                File CSV baseline target petugas (berisi kolom <code>username</code> dan <code>total</code>) untuk acuan target tetap.
              </p>

              <div
                className={`upload-zone ${dragOver.staticPetugas ? 'drag-over' : ''}`}
                style={{ borderColor: 'rgba(37, 99, 235, 0.25)' }}
                onClick={() => fileInputStaticPetugasRef.current && fileInputStaticPetugasRef.current.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(p => ({ ...p, staticPetugas: true })); }}
                onDragLeave={() => setDragOver(p => ({ ...p, staticPetugas: false }))}
                onDrop={(e) => handleDrop(e, 'target_petugas_static')}
              >
                <i className="fa-solid fa-anchor upload-icon" style={{ color: 'rgba(37, 99, 235, 0.4)' }}></i>
                {fileStaticPetugas ? (
                  <div>
                    <div className="file-info" style={{ color: '#2563eb', fontWeight: 600 }}>
                      <i className="fa-solid fa-circle-check" style={{ marginRight: '0.35rem' }}></i>
                      {fileStaticPetugas.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {(fileStaticPetugas.size / 1024).toFixed(1)} KB — Klik untuk mengganti file
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="file-info">Seret file ke sini atau klik untuk memilih</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      Format yang didukung: <code>.csv</code> atau <code>.xlsx</code> / <code>.xls</code>
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  ref={fileInputStaticPetugasRef}
                  style={{ display: 'none' }}
                  onChange={(e) => handleFileChange(e, 'target_petugas_static')}
                />
              </div>

              {msgStaticPetugas && (
                <div className={`alert-message ${msgStaticPetugas.type}`}>
                  <i className={msgStaticPetugas.type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'}></i>
                  <span>{msgStaticPetugas.text}</span>
                </div>
              )}

              {fileStaticPetugas && (
                <div style={{ display: 'flex', gap: '0.65rem' }}>
                  <button
                    onClick={() => handleUpload('target_petugas_static')}
                    disabled={uploadingStaticPetugas}
                    className="upload-btn"
                    style={{ flex: 1, padding: '0.65rem', background: '#2563eb' }}
                  >
                    {uploadingStaticPetugas ? (
                      <><div className="loading-spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderTopColor: '#fff' }}></div><span>Mengunggah...</span></>
                    ) : (
                      <><i className="fa-solid fa-upload"></i><span>Unggah Target Statis</span></>
                    )}
                  </button>
                  <button
                    className="reset-filter-btn"
                    style={{ padding: '0.65rem 1rem', fontSize: '0.85rem', margin: 0 }}
                    onClick={() => {
                      setFileStaticPetugas(null);
                      if (fileInputStaticPetugasRef.current) fileInputStaticPetugasRef.current.value = '';
                      setMsgStaticPetugas(null);
                    }}
                    disabled={uploadingStaticPetugas}
                    title="Batalkan pilihan file"
                  >
                    <i className="fa-solid fa-trash-can"></i> Hapus
                  </button>
                </div>
              )}
            </div>

            {/* Card 7: Upload Target Statis SLS */}
            <div className="glass-card upload-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', borderLeft: '4px solid #2563eb' }}>
              <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                <i className="fa-solid fa-map-location-dot" style={{ color: '#2563eb' }}></i> Unggah Target Statis SLS
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0' }}>
                File CSV baseline target SLS (berisi kolom <code>regionCode</code> dan <code>totalRegion</code>) untuk acuan target tetap.
              </p>

              <div
                className={`upload-zone ${dragOver.staticSls ? 'drag-over' : ''}`}
                style={{ borderColor: 'rgba(37, 99, 235, 0.25)' }}
                onClick={() => fileInputStaticSlsRef.current && fileInputStaticSlsRef.current.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(p => ({ ...p, staticSls: true })); }}
                onDragLeave={() => setDragOver(p => ({ ...p, staticSls: false }))}
                onDrop={(e) => handleDrop(e, 'target_sls_static')}
              >
                <i className="fa-solid fa-anchor upload-icon" style={{ color: 'rgba(37, 99, 235, 0.4)' }}></i>
                {fileStaticSls ? (
                  <div>
                    <div className="file-info" style={{ color: '#2563eb', fontWeight: 600 }}>
                      <i className="fa-solid fa-circle-check" style={{ marginRight: '0.35rem' }}></i>
                      {fileStaticSls.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {(fileStaticSls.size / 1024).toFixed(1)} KB — Klik untuk mengganti file
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="file-info">Seret file ke sini atau klik untuk memilih</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      Format yang didukung: <code>.csv</code> atau <code>.xlsx</code> / <code>.xls</code>
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  ref={fileInputStaticSlsRef}
                  style={{ display: 'none' }}
                  onChange={(e) => handleFileChange(e, 'target_sls_static')}
                />
              </div>

              {msgStaticSls && (
                <div className={`alert-message ${msgStaticSls.type}`}>
                  <i className={msgStaticSls.type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'}></i>
                  <span>{msgStaticSls.text}</span>
                </div>
              )}

              {fileStaticSls && (
                <div style={{ display: 'flex', gap: '0.65rem' }}>
                  <button
                    onClick={() => handleUpload('target_sls_static')}
                    disabled={uploadingStaticSls}
                    className="upload-btn"
                    style={{ flex: 1, padding: '0.65rem', background: '#2563eb' }}
                  >
                    {uploadingStaticSls ? (
                      <><div className="loading-spinner" style={{ width: '16px', height: '16px', borderWidth: '2px', borderTopColor: '#fff' }}></div><span>Mengunggah...</span></>
                    ) : (
                      <><i className="fa-solid fa-upload"></i><span>Unggah Target Statis</span></>
                    )}
                  </button>
                  <button
                    className="reset-filter-btn"
                    style={{ padding: '0.65rem 1rem', fontSize: '0.85rem', margin: 0 }}
                    onClick={() => {
                      setFileStaticSls(null);
                      if (fileInputStaticSlsRef.current) fileInputStaticSlsRef.current.value = '';
                      setMsgStaticSls(null);
                    }}
                    disabled={uploadingStaticSls}
                    title="Batalkan pilihan file"
                  >
                    <i className="fa-solid fa-trash-can"></i> Hapus
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>

      ) : (
        /* Kelola Tautan Manajerial Tab */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* Sub Navigation Panel */}
          <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid rgba(15, 23, 42, 0.04)', paddingBottom: '0.5rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => setLinkPanelTab('links')}
              style={{
                background: 'transparent',
                border: 'none',
                borderBottom: linkPanelTab === 'links' ? '3px solid var(--orange-primary)' : '3px solid transparent',
                color: linkPanelTab === 'links' ? 'var(--text-main)' : 'var(--text-muted)',
                padding: '0.4rem 0.8rem',
                fontWeight: 750,
                fontSize: '0.85rem',
                cursor: 'pointer',
                transition: 'var(--transition)'
              }}
            >
              <i className="fa-solid fa-link" style={{ marginRight: '0.35rem' }}></i>
              Kelola Tautan
            </button>
            
            <button
              onClick={() => setLinkPanelTab('categories')}
              style={{
                background: 'transparent',
                border: 'none',
                borderBottom: linkPanelTab === 'categories' ? '3px solid var(--orange-primary)' : '3px solid transparent',
                color: linkPanelTab === 'categories' ? 'var(--text-main)' : 'var(--text-muted)',
                padding: '0.4rem 0.8rem',
                fontWeight: 750,
                fontSize: '0.85rem',
                cursor: 'pointer',
                transition: 'var(--transition)'
              }}
            >
              <i className="fa-solid fa-tags" style={{ marginRight: '0.35rem' }}></i>
              Kelola Kategori
            </button>
          </div>

          {linkPanelTab === 'links' ? (
            /* Sub Tab 1: Manage Links */
            <div className="workspace" style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '1.5rem', alignItems: 'start' }}>
              
              {/* Left Panel: Link Table List */}
              <div className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                  <i className="fa-solid fa-list"></i> Daftar Tautan Terdaftar
                </h3>
                
                {linksLoading ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', padding: '2rem 0', justifyContent: 'center' }}>
                    <div className="loading-spinner"></div>
                    <span>Memuat data link...</span>
                  </div>
                ) : linksError ? (
                  <div style={{ color: '#dc2626', padding: '1.5rem 0', textAlign: 'center' }}>{linksError}</div>
                ) : linksList.length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', padding: '3rem 0', textAlign: 'center' }}>
                    <i className="fa-solid fa-link-slash" style={{ fontSize: '2rem', marginBottom: '0.5rem', opacity: 0.5 }}></i>
                    <p>Belum ada tautan penting yang disimpan.</p>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid rgba(15, 23, 42, 0.05)', color: 'var(--text-muted)' }}>
                          <th style={{ padding: '0.5rem' }}>Judul & URL</th>
                          <th style={{ padding: '0.5rem' }}>Kategori</th>
                          <th style={{ padding: '0.5rem', textAlign: 'right' }}>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {linksList.map(link => {
                          const cat = categoriesList.find(c => c.id === link.category);
                          return (
                            <tr key={link.id} style={{ borderBottom: '1px solid rgba(15, 23, 42, 0.05)' }}>
                              <td style={{ padding: '0.75rem 0.5rem', maxWidth: '300px' }}>
                                <div style={{ fontWeight: 700, color: 'var(--text-main)', wordBreak: 'break-word' }}>{link.title}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '280px', marginTop: '0.15rem' }}>
                                  <a href={link.url} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{link.url}</a>
                                </div>
                              </td>
                              <td style={{ padding: '0.75rem 0.5rem', verticalAlign: 'middle' }}>
                                <span style={{ 
                                  fontSize: '0.68rem', 
                                  fontWeight: 700, 
                                  textTransform: 'uppercase', 
                                  color: cat?.color || 'var(--orange-primary)',
                                  background: `${cat?.color || 'var(--orange-primary)'}12`,
                                  padding: '0.15rem 0.4rem',
                                  borderRadius: '4px',
                                  whiteSpace: 'nowrap'
                                }}>
                                  {cat?.name || link.category}
                                </span>
                              </td>
                              <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', verticalAlign: 'middle' }}>
                                <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
                                  <button
                                    onClick={() => startEditLink(link)}
                                    title="Edit Tautan"
                                    style={{
                                      background: 'rgba(255, 102, 0, 0.05)',
                                      border: '1px solid rgba(255, 102, 0, 0.15)',
                                      color: 'var(--orange-dark)',
                                      width: '30px',
                                      height: '30px',
                                      borderRadius: '6px',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      transition: 'var(--transition)'
                                    }}
                                    onMouseOver={(e) => { e.currentTarget.style.background = 'var(--orange-primary)'; e.currentTarget.style.color = '#fff'; }}
                                    onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(255, 102, 0, 0.05)'; e.currentTarget.style.color = 'var(--orange-dark)'; }}
                                  >
                                    <i className="fa-solid fa-pen-to-square" style={{ fontSize: '0.75rem' }}></i>
                                  </button>
                                  <button
                                    onClick={() => handleDeleteLink(link.id, link.title)}
                                    title="Hapus Tautan"
                                    style={{
                                      background: 'rgba(220, 38, 38, 0.03)',
                                      border: '1px solid rgba(220, 38, 38, 0.15)',
                                      color: '#dc2626',
                                      width: '30px',
                                      height: '30px',
                                      borderRadius: '6px',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      transition: 'var(--transition)'
                                    }}
                                    onMouseOver={(e) => { e.currentTarget.style.background = '#dc2626'; e.currentTarget.style.color = '#fff'; }}
                                    onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(220, 38, 38, 0.03)'; e.currentTarget.style.color = '#dc2626'; }}
                                  >
                                    <i className="fa-solid fa-trash-can" style={{ fontSize: '0.75rem' }}></i>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Right Panel: Link CRUD Form */}
              <div className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                  <i className="fa-solid fa-circle-plus"></i> {editId ? `Edit Tautan (ID: #${editId})` : 'Tambah Tautan Baru'}
                </h3>

                <form onSubmit={handleLinkSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Kategori</label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.85rem', outline: 'none' }}
                    >
                      {categoriesList.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Judul Tautan</label>
                    <input
                      type="text"
                      required
                      placeholder="Masukkan judul tautan..."
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>

                  <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>URL Tautan</label>
                    <input
                      type="url"
                      required
                      placeholder="https://example.com"
                      value={formUrl}
                      onChange={(e) => setFormUrl(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>

                  <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Deskripsi</label>
                    <textarea
                      rows={3}
                      placeholder="Masukkan deskripsi singkat tautan..."
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.85rem', outline: 'none', resize: 'vertical' }}
                    />
                  </div>

                  <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Tag (Pisahkan dengan koma)</label>
                    <input
                      type="text"
                      placeholder="Pedoman, PPL, Teknis"
                      value={formTags}
                      onChange={(e) => setFormTags(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>

                  {linkMsg && (
                    <div className={`alert-message ${linkMsg.type}`} style={{ margin: 0, padding: '0.6rem 0.75rem', fontSize: '0.8rem' }}>
                      <i className={linkMsg.type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'}></i>
                      <span>{linkMsg.text}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <button
                      type="submit"
                      disabled={managingLink}
                      className="upload-btn"
                      style={{ flexGrow: 1, padding: '0.65rem' }}
                    >
                      {managingLink ? (
                        <div className="loading-spinner" style={{ width: '16px', height: '16px', borderTopColor: '#fff' }}></div>
                      ) : editId ? (
                        <>
                          <i className="fa-solid fa-circle-check"></i> Perbarui Tautan
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-plus"></i> Tambah Tautan
                        </>
                      )}
                    </button>

                    {editId && (
                      <button
                        type="button"
                        onClick={cancelEditLink}
                        className="reset-filter-btn"
                        style={{ margin: 0, padding: '0.65rem' }}
                      >
                        Batal
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          ) : (
            /* Sub Tab 2: Manage Categories */
            <div className="workspace" style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '1.5rem', alignItems: 'start' }}>
              
              {/* Left Panel: Category Table List */}
              <div className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                  <i className="fa-solid fa-tags"></i> Daftar Kategori Terdaftar
                </h3>
                
                {linksLoading ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', padding: '2rem 0', justifyContent: 'center' }}>
                    <div className="loading-spinner"></div>
                    <span>Memuat kategori...</span>
                  </div>
                ) : categoriesList.length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', padding: '3rem 0', textAlign: 'center' }}>
                    <i className="fa-solid fa-tag" style={{ fontSize: '2rem', marginBottom: '0.5rem', opacity: 0.5 }}></i>
                    <p>Belum ada kategori terdaftar.</p>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid rgba(15, 23, 42, 0.05)', color: 'var(--text-muted)' }}>
                          <th style={{ padding: '0.5rem' }}>Ikon</th>
                          <th style={{ padding: '0.5rem' }}>ID (Slug)</th>
                          <th style={{ padding: '0.5rem' }}>Nama Kategori</th>
                          <th style={{ padding: '0.5rem', textAlign: 'right' }}>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categoriesList.map(cat => (
                          <tr key={cat.id} style={{ borderBottom: '1px solid rgba(15, 23, 42, 0.05)' }}>
                            <td style={{ padding: '0.75rem 0.5rem', verticalAlign: 'middle' }}>
                              <div style={{ 
                                width: '28px', 
                                height: '28px', 
                                borderRadius: '50%', 
                                background: `${cat.color}15`, 
                                color: cat.color, 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'center',
                                fontSize: '0.85rem'
                              }}>
                                <i className={cat.icon || 'fa-solid fa-tag'}></i>
                              </div>
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                              <code>{cat.id}</code>
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', fontWeight: 700, color: 'var(--text-main)' }}>
                              {cat.name}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right', verticalAlign: 'middle' }}>
                              <button
                                onClick={() => handleDeleteCategory(cat.id, cat.name)}
                                title="Hapus Kategori"
                                style={{
                                  background: 'rgba(220, 38, 38, 0.03)',
                                  border: '1px solid rgba(220, 38, 38, 0.15)',
                                  color: '#dc2626',
                                  width: '30px',
                                  height: '30px',
                                  borderRadius: '6px',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  transition: 'var(--transition)'
                                }}
                                onMouseOver={(e) => { e.currentTarget.style.background = '#dc2626'; e.currentTarget.style.color = '#fff'; }}
                                onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(220, 38, 38, 0.03)'; e.currentTarget.style.color = '#dc2626'; }}
                              >
                                <i className="fa-solid fa-trash-can" style={{ fontSize: '0.75rem' }}></i>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Right Panel: Category Addition Form */}
              <div className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <h3 className="panel-title" style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0' }}>
                  <i className="fa-solid fa-folder-plus"></i> Tambah Kategori Baru
                </h3>

                <form onSubmit={handleCategorySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>ID Kategori (slug / huruf kecil, strip, tanpa spasi)</label>
                    <input
                      type="text"
                      required
                      placeholder="contoh: panduan-video"
                      value={catFormId}
                      onChange={(e) => setCatFormId(e.target.value.toLowerCase().replace(/[^a-z0-9\-]/g, ''))}
                      style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>

                  <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Nama Kategori</label>
                    <input
                      type="text"
                      required
                      placeholder="contoh: Video Tutorial Lapangan"
                      value={catFormName}
                      onChange={(e) => setCatFormName(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.85rem', outline: 'none' }}
                    />
                  </div>

                  <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Ikon</label>
                    <select
                      value={catFormIcon}
                      onChange={(e) => setCatFormIcon(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.85rem', outline: 'none' }}
                    >
                      {iconPresets.map(preset => (
                        <option key={preset.value} value={preset.value}>{preset.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="filter-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Warna Aksen</label>
                    <select
                      value={catFormColor}
                      onChange={(e) => setCatFormColor(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.5)', fontFamily: 'inherit', fontSize: '0.85rem', outline: 'none' }}
                    >
                      {colorPresets.map(preset => (
                        <option key={preset.value} value={preset.value}>{preset.label}</option>
                      ))}
                    </select>
                  </div>

                  {catMsg && (
                    <div className={`alert-message ${catMsg.type}`} style={{ margin: 0, padding: '0.6rem 0.75rem', fontSize: '0.8rem' }}>
                      <i className={catMsg.type === 'success' ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'}></i>
                      <span>{catMsg.text}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={managingCat}
                    className="upload-btn"
                    style={{ padding: '0.65rem', marginTop: '0.5rem' }}
                  >
                    {managingCat ? (
                      <div className="loading-spinner" style={{ width: '16px', height: '16px', borderTopColor: '#fff' }}></div>
                    ) : (
                      <>
                        <i className="fa-solid fa-plus"></i> Tambah Kategori
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
