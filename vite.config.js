import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { pageHead, withHead } from './src/utils/pages.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), { name: 'home-head', transformIndexHtml: (html) => withHead(html, pageHead('home')) }],
  server: {
    host: '127.0.0.1',
    port: 5199,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        secure: false
      }
    }
  }
})
