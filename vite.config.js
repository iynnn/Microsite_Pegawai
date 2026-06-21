import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Menggunakan base './' agar saat dibuild, path asset menjadi relatif.
  // Ini sangat penting agar web dapat dibuka di folder sub-direktori MAMP (e.g., http://localhost/Microsite_Pegawai/dist/)
  base: './',
  server: {
    port: 5173,
    proxy: {
      // Mengarahkan request /api dari Vite Dev Server ke MAMP Apache PHP backend
      '/api': {
        // CATATAN: Ganti port ke 80 jika Apache MAMP Anda berjalan di port standar (http://localhost/Microsite_Pegawai/api)
        // Default MAMP biasanya menggunakan port 8888
        target: 'http://localhost:8888/Microsite_Pegawai',
        changeOrigin: true,
        secure: false
      }
    }
  }
})
