/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const entorno = loadEnv(mode, process.cwd(), 'BIIN_')
  const apiDesarrollo = {
    target: entorno.BIIN_API_TARGET || 'http://localhost:5080',
    changeOrigin: true,
  }

  return {
    plugins: [react()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'leaflet',
                test: /node_modules[\\/](leaflet|react-leaflet|@react-leaflet)/,
                priority: 20,
              },
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|react-router)/,
                priority: 10,
              },
            ],
          },
        },
      },
    },
    server: {
      port: 5173,
      // Desarrollo local: usa la misma API y base de datos que los scripts de database/.
      proxy: {
        '/api': apiDesarrollo,
        '/uploads': apiDesarrollo,
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
    },
  }
})
