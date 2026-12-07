import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        configure(proxy) {
          proxy.on('proxyReq', (outgoing, request) => {
            const protocol = request.socket.encrypted ? 'https' : 'http'
            const host = request.headers.host
            // A request to the page's own Vite origin becomes an internal API hop.
            if (host && request.headers.origin === `${protocol}://${host}`) outgoing.removeHeader('origin')
          })
        },
      },
    },
  },
})
