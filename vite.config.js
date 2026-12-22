import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react(), {
    name: 'exclude-server-credentials',
    configResolved(config) {
      // Older local .env files included these secrets under VITE_*.
      delete config.env.VITE_BUNNY_ACCESS_KEY;
      delete config.env.VITE_BUNNY_STREAM_API_KEY;
      delete config.env.VITE_MOBICOMM_AUTH_KEY;
    }
  }],
  server: {
    proxy: {
      '/bunny-stream-api': {
        target: 'https://video.bunnycdn.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/bunny-stream-api/, ''),
        configure: proxy => {
          proxy.on('error', err => {
            console.error('[Proxy Error]:', err);
          });
          proxy.on('proxyReq', (proxyReq, req) => {
            console.log('[Proxy Request]:', req.method, req.url);
            const accessKey = req.headers['accesskey'] || req.headers['AccessKey'] || req.headers['access-key'];
            if (accessKey) {
              proxyReq.setHeader('AccessKey', accessKey);
            }
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            console.log('[Proxy Response]:', proxyRes.statusCode, req.url);
          });
        }
      },
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        timeout: 10 * 60 * 1000,
        proxyTimeout: 10 * 60 * 1000
      }
    }
  }
})
