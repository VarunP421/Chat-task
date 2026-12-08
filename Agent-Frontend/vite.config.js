import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 7000,
    strictPort: true, // Prevents Vite from automatically switching to another port if 6969 is busy
  },
})
