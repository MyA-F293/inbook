import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      '/api-bolata': {
        target: 'https://bolata.barrukab.go.id/api',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-bolata/, ''),
      },
    },
  },
})
