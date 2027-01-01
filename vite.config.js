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
  const isRemoteHttpsTarget = /^https:\/\//i.test(apiProxyTarget)
  const apiProxyConfig = {
    target: apiProxyTarget,
    changeOrigin: isRemoteHttpsTarget,
    secure: isRemoteHttpsTarget,
    xfwd: true,
  }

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
        '/api': apiProxyConfig,
      },
    },
    preview: {
      proxy: {
        '/api': apiProxyConfig,
      },
    },
    build: {
      rollupOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules[\\/](react|react-dom)[\\/]/,
              },
            ],
          },
        },
      },
    },
  }
})
