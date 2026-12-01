import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError, tokenAlmacenado } from '../../services/api'
import type { AuthResponse, Usuario } from '../../types/auth'
import { authApi } from './api'
import { AuthContext, type AuthContextValor } from './authContextValor'
import { expiracionJwtEnMs } from './expiracionJwt'

const CLAVE_ORIGEN_ACCESO = 'biin.origenAcceso'

function leerAccesoGoogle(): boolean {
  try {
    return localStorage.getItem(CLAVE_ORIGEN_ACCESO) === 'google'
  } catch {
    return false
  }
}

function guardarAccesoGoogle(esGoogle: boolean) {
  try {
    if (esGoogle) localStorage.setItem(CLAVE_ORIGEN_ACCESO, 'google')
    else localStorage.removeItem(CLAVE_ORIGEN_ACCESO)
  } catch {
    // Sin almacenamiento disponible
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [accesoGoogle, setAccesoGoogle] = useState(() => leerAccesoGoogle())
  const [cargando, setCargando] = useState(() => tokenAlmacenado.leer() !== null)
  const [errorRestauracion, setErrorRestauracion] = useState<string | null>(null)

  const reintentarRestauracion = useCallback(async () => {
    const token = tokenAlmacenado.leer()
    if (!token) {
      setUsuario(null)
      setErrorRestauracion(null)
      setCargando(false)
      return
    }

    setCargando(true)
    try {
      setUsuario(await authApi.yo())
      setErrorRestauracion(null)
    } catch (error) {
      if (error instanceof ApiError && error.estado === 401) {
        tokenAlmacenado.borrar()
        setUsuario(null)
        setErrorRestauracion(null)
      } else {
        // Un fallo transitorio no demuestra que la sesión haya caducado.
        setErrorRestauracion('No se pudo validar tu sesión. Comprueba la conexión e inténtalo de nuevo.')
      }
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    if (!tokenAlmacenado.leer()) return
    const timer = window.setTimeout(() => void reintentarRestauracion(), 0)
    return () => window.clearTimeout(timer)
  }, [reintentarRestauracion])

  useEffect(() => {
    const token = tokenAlmacenado.leer()
    if (!token) return
    const expiracion = expiracionJwtEnMs(token)
    if (expiracion === null) return
    // El backend admite un margen de reloj de un minuto; revalida al agotarse.
    const demora = Math.max(0, expiracion + 60_000 - Date.now())
    const timer = window.setTimeout(() => void reintentarRestauracion(), demora)
    return () => window.clearTimeout(timer)
  }, [usuario, reintentarRestauracion])

  const aplicar = useCallback((respuesta: AuthResponse, esGoogle = false): Usuario => {
    tokenAlmacenado.guardar(respuesta.token)
    guardarAccesoGoogle(esGoogle)
    setAccesoGoogle(esGoogle)
    setUsuario(respuesta.usuario)
    setErrorRestauracion(null)
    setCargando(false)
    return respuesta.usuario
  }, [])

  const valor = useMemo<AuthContextValor>(
    () => ({
      usuario,
      accesoGoogle,
      cargando,
      errorRestauracion,
      reintentarRestauracion,
      iniciarSesion: async (datos) => aplicar(await authApi.login(datos), false),
      iniciarSesionConGoogle: async (token) => aplicar(await authApi.loginGoogle(token), true),
      registrarse: (datos) => authApi.registro(datos),
      verificarRegistro: async (datos) => { aplicar(await authApi.verificarRegistro(datos), false) },
      reenviarCodigo: (correo) => authApi.reenviarCodigo(correo),
      actualizarUsuario: (nuevo) => setUsuario(nuevo),
      cerrarSesion: () => {
        if (tokenAlmacenado.leer()) {
          // Revoca el JWT en el backend (RNF04 / CU-01) antes de limpiar el almacenamiento local.
          void authApi.logout().catch(() => {})
        }
        tokenAlmacenado.borrar()
        guardarAccesoGoogle(false)
        setAccesoGoogle(false)
        setUsuario(null)
        setErrorRestauracion(null)
        setCargando(false)
      },
      tieneRol: (rol) => usuario?.roles.includes(rol) ?? false,
    }),
    [usuario, accesoGoogle, cargando, errorRestauracion, reintentarRestauracion, aplicar],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
