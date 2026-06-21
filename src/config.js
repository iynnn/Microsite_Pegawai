// src/config.js

/**
 * Mendapatkan URL API yang relatif secara dinamis.
 * Jika aplikasi diakses langsung dari dalam folder '/dist/', 
 * path ke folder api disesuaikan naik satu tingkat ('../api/').
 * Jika diakses dari root (setelah diekstrak) atau mode development,
 * path menggunakan 'api/'.
 */
export const getApiUrl = (endpoint) => {
  const isDist = window.location.pathname.includes('/dist/');
  const base = isDist ? '../api/' : 'api/';
  return `${base}${endpoint}`;
};
