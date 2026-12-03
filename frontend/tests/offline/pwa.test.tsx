import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registrarServiceWorker, useInstalacionPwa } from '../../src/offline'

const PUBLIC_DIR = resolve(process.cwd(), 'public')

function PruebaInstalacion() {
  const { puedeInstalar, mostrarGuiaIos, instalada, instalar } = useInstalacionPwa()
  return (
    <div>
      <span>{instalada ? 'instalada' : 'navegador'}</span>
      {puedeInstalar && (
        <button type="button" onClick={() => void instalar()}>
          Instalar app BIIN
        </button>
      )}
      {mostrarGuiaIos && <p>Agregar a pantalla de inicio</p>}
    </div>
  )
}

describe('Configuración PWA de BIIN', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('incluye manifest.webmanifest válido con iconos existentes en public/', () => {
    const rutaManifest = resolve(PUBLIC_DIR, 'manifest.webmanifest')
    expect(existsSync(rutaManifest)).toBe(true)

    const manifest = JSON.parse(readFileSync(rutaManifest, 'utf8')) as {
      name: string
      short_name: string
      start_url: string
      display: string
      icons: Array<{ src: string; sizes: string; purpose?: string }>
    }

    expect(manifest.short_name).toBe('BIIN')
    expect(manifest.start_url).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3)

    for (const icono of manifest.icons) {
      const archivo = resolve(PUBLIC_DIR, icono.src.replace(/^\//, ''))
      expect(existsSync(archivo)).toBe(true)
    }
  })

  it('incluye Service Worker sw.js que cachea Google Fonts y excluye /api/ del caché', () => {
    const rutaSw = resolve(PUBLIC_DIR, 'sw.js')
    expect(existsSync(rutaSw)).toBe(true)

    const codigo = readFileSync(rutaSw, 'utf8')
    expect(codigo).toContain("url.pathname.startsWith('/api/')")
    expect(codigo).toContain("request.mode === 'navigate'")
    expect(codigo).toContain('https://fonts.googleapis.com')
    expect(codigo).toContain('https://fonts.gstatic.com')
    expect(codigo).toContain('BUILD_ASSETS')
    expect(codigo).toContain('ignoreVary: true')
  })

  it('muestra guía de instalación manual en iPhone/iPad cuando no hay beforeinstallprompt', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    )
    render(<PruebaInstalacion />)
    expect(screen.getByText(/Agregar a pantalla de inicio/i)).toBeInTheDocument()
  })

  it('registra /sw.js cuando se invoca registrarServiceWorker(true)', () => {
    const register = vi.fn().mockResolvedValue({})
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register },
    })

    registrarServiceWorker(true)
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' })
  })

  it('expone el botón de instalación al recibir beforeinstallprompt y lo oculta al aceptar', async () => {
    const user = userEvent.setup()
    render(<PruebaInstalacion />)

    expect(screen.queryByRole('button', { name: /Instalar app BIIN/i })).not.toBeInTheDocument()

    const prompt = vi.fn().mockResolvedValue(undefined)
    const evento = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
      platforms: string[]
    }
    evento.prompt = prompt
    evento.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' })
    evento.platforms = ['web']

    act(() => {
      window.dispatchEvent(evento)
    })

    const boton = screen.getByRole('button', { name: /Instalar app BIIN/i })
    await user.click(boton)

    expect(prompt).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: /Instalar app BIIN/i })).not.toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new Event('appinstalled'))
    })
    expect(screen.getByText('instalada')).toBeInTheDocument()
  })
})
