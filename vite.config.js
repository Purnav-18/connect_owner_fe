import os from 'node:os'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

function getLocalDomains() {
  const domains = new Set(['localhost', '127.0.0.1'])
  const interfaces = os.networkInterfaces()
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry && entry.family === 'IPv4' && !entry.internal) {
        domains.add(entry.address)
      }
    }
  }
  return Array.from(domains)
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const enableHttps = mode === 'https'
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:3000'

  return {
    plugins: [
      react(),
      enableHttps
        ? basicSsl({
            name: 'connect-local-dev',
            domains: getLocalDomains(),
          })
        : null,
    ].filter(Boolean),
    server: {
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: false,
          secure: false,
          xfwd: true,
        },
      },
    },
    preview: {
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: false,
          secure: false,
          xfwd: true,
        },
      },
    },
  }
})
