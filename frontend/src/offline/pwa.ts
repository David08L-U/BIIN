import { useCallback, useEffect, useState } from 'react'

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
  prompt: () => Promise<void>
}

interface NavigatorConStandalone extends Navigator {
  standalone?: boolean
}

function estaEnModoInstalado(): boolean {
  if (typeof window === 'undefined') return false
  const porMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  const porIos = Boolean((window.navigator as NavigatorConStandalone).standalone)
  return porMedia || porIos
}

function esDispositivoIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const iosClasico = /iPad|iPhone|iPod/i.test(ua)
  const ipadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return iosClasico || ipadOs
}

/**
 * Registra el Service Worker de BIIN en compilaciones de producción
 * para habilitar instalación PWA y apertura del shell sin conexión.
 */
export function registrarServiceWorker(forzar = false): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  if (!forzar && !import.meta.env.PROD) return

  const registrar = () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Silencioso en entornos sin soporte completo o bloqueados por navegador.
    })
  }

  if (document.readyState === 'complete') {
    registrar()
  } else {
    window.addEventListener('load', registrar, { once: true })
  }
}

/**
 * Hook para exponer la instalación nativa de la PWA (Android / Chrome / Edge)
 * únicamente cuando el navegador anuncia que la app es instalable.
 */
export function useInstalacionPwa() {
  const [eventoInstalacion, setEventoInstalacion] = useState<BeforeInstallPromptEvent | null>(null)
  const [instalada, setInstalada] = useState<boolean>(estaEnModoInstalado)
  const [instalando, setInstalando] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const alPoderInstalar = (event: Event) => {
      event.preventDefault()
      setEventoInstalacion(event as BeforeInstallPromptEvent)
    }

    const alInstalar = () => {
      setEventoInstalacion(null)
      setInstalada(true)
    }

    window.addEventListener('beforeinstallprompt', alPoderInstalar)
    window.addEventListener('appinstalled', alInstalar)
    return () => {
      window.removeEventListener('beforeinstallprompt', alPoderInstalar)
      window.removeEventListener('appinstalled', alInstalar)
    }
  }, [])

  const instalar = useCallback(async () => {
    if (!eventoInstalacion || instalando) return false
    setInstalando(true)
    try {
      await eventoInstalacion.prompt()
      const eleccion = await eventoInstalacion.userChoice
      if (eleccion.outcome === 'accepted') {
        setEventoInstalacion(null)
        return true
      }
      return false
    } finally {
      setInstalando(false)
    }
  }, [eventoInstalacion, instalando])

  return {
    puedeInstalar: !instalada && eventoInstalacion !== null,
    mostrarGuiaIos: !instalada && eventoInstalacion === null && esDispositivoIos(),
    instalada,
    instalando,
    instalar,
  }
}
