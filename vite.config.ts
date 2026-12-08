import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_DEV_API_TARGET
  const authHeader =
    env.VITE_DEV_API_USER && env.VITE_DEV_API_PASS
      ? 'Basic ' + Buffer.from(`${env.VITE_DEV_API_USER}:${env.VITE_DEV_API_PASS}`).toString('base64')
      : undefined

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: target
        ? {
            '/api': {
              target,
              changeOrigin: true,
              headers: authHeader ? { Authorization: authHeader } : undefined,
            },
          }
        : undefined,
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})
