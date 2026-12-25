import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'; 

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Kept here and out of the page, so the key never reaches a visitor's browser or the build.
  const mdblistKey = loadEnv(mode, __dirname, 'MDBLIST_').MDBLIST_API_KEY

  return {
  server: {
    proxy: mdblistKey ? {
      '^/api/mdblist/tmdb/(movie|show)/\\d+$': {
        target: 'https://api.mdblist.com',
        changeOrigin: true,
        rewrite: (url) => `${url.replace('/api/mdblist', '')}?apikey=${encodeURIComponent(mdblistKey)}`,
      },
    } : undefined,
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Libraries change rarely, so returning visitors keep them cached between releases.
        manualChunks: {
          react: ['react', 'react-dom', 'react-dom/client', 'react-router-dom'],
          data: ['@reduxjs/toolkit', 'react-redux', '@tanstack/react-query', 'axios'],
          i18n: ['i18next', 'react-i18next', 'i18next-http-backend', 'i18next-browser-languagedetector'],
        },
      },
    },
  },
  }
})
