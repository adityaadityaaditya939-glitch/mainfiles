import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',      // ✅ Allows access from other devices on same WiFi
    port: 5173,
    open: false,           // Don't auto-open browser (start.bat handles it)
  }
})