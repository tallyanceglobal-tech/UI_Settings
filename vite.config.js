import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// No host/port/path hardcoding — set via .env.local (local) or CI/server env (build).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const port = env.VITE_DEV_SERVER_PORT
  const proxyTarget = env.VITE_API_PROXY_TARGET
  const proxyPath = env.VITE_API_PROXY_PATH

  if (!port) {
    throw new Error('VITE_DEV_SERVER_PORT is required (set in .env.local or environment)')
  }
  if (!proxyTarget) {
    throw new Error('VITE_API_PROXY_TARGET is required (set in .env.local or environment)')
  }
  if (!proxyPath) {
    throw new Error('VITE_API_PROXY_PATH is required (set in .env.local or environment)')
  }

  return {
    plugins: [react()],
    build: {
      chunkSizeWarningLimit: 1500,
    },
    server: {
      port: Number(port),
      proxy: {
        [proxyPath]: {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
