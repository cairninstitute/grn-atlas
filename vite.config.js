import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const cairnStaticDeploy = process.env.CAIRN_STATIC_DEPLOY === 'true'

export default defineConfig({
  plugins: [react()],
  // Keep the standalone app beneath the existing CAIRN Darwin landing page.
  base: cairnStaticDeploy ? '/Darwin/app/' : '/',
  publicDir: cairnStaticDeploy ? '.cairn-static-public' : 'public',
  build: { outDir: cairnStaticDeploy ? 'dist-cairn' : 'dist' },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.{test,spec}.{js,jsx,ts,tsx}'],
    exclude: ['e2e/**'],
  },
  server: {
    host: '0.0.0.0',
    port: 3001,
    watch: { ignored: ['**/backend/venv/**', '**/venv/**'] },
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
