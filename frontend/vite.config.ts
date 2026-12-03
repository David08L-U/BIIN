/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, posix, relative, sep } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

function listarArchivosRecursivos(directorio: string): string[] {
  const resultado: string[] = []
  for (const entrada of readdirSync(directorio)) {
    const ruta = join(directorio, entrada)
    if (statSync(ruta).isDirectory()) {
      resultado.push(...listarArchivosRecursivos(ruta))
    } else {
      resultado.push(ruta)
    }
  }
  return resultado
}

/**
 * Inyecta en dist/sw.js todos los bundles JS/CSS/logo generados por Vite y un hash de versión
 * para que las vistas diferidas (React.lazy) abran sin conexión desde la primera visita (RF11 / RNF07).
 */
function pwaPrecachePlugin(): Plugin {
  let outDirAbs = ''
  return {
    name: 'biin-pwa-precache',
    apply: 'build',
    configResolved(config) {
      outDirAbs = join(config.root, config.build.outDir)
    },
    closeBundle() {
      const rutaSw = join(outDirAbs, 'sw.js')
      if (!existsSync(rutaSw)) return

      const archivos = listarArchivosRecursivos(outDirAbs)
        .map(ruta => '/' + relative(outDirAbs, ruta).split(sep).join(posix.sep))
        .filter(
          url =>
            url !== '/sw.js' &&
            !url.split('/').some(seg => seg.startsWith('.')) &&
            (/\.(?:js|css|webmanifest|svg)$/i.test(url) ||
              (url.startsWith('/icons/') && /\.png$/i.test(url)) ||
              /\/biin-logo-[^/]+\.png$/i.test(url)),
        )
        .sort()

      const swOriginal = readFileSync(rutaSw, 'utf8')
      const hash = createHash('sha256')
        .update(archivos.join('\n') + '\n' + swOriginal)
        .digest('hex')
        .slice(0, 10)
      const swActualizado = swOriginal
        .replace("const CACHE_VERSION = 'biin-pwa-v1'", `const CACHE_VERSION = 'biin-pwa-${hash}'`)
        .replace('const BUILD_ASSETS = []', `const BUILD_ASSETS = ${JSON.stringify(archivos)}`)

      writeFileSync(rutaSw, swActualizado, 'utf8')
    },
  }
}

export default defineConfig(({ mode }) => {
  const entorno = loadEnv(mode, process.cwd(), 'BIIN_')
  const apiDesarrollo = {
    target: entorno.BIIN_API_TARGET || 'http://localhost:5080',
    changeOrigin: true,
  }

  return {
    plugins: [react(), pwaPrecachePlugin()],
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
