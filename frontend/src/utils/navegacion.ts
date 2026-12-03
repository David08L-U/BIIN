import type { NavigateFunction } from 'react-router'

/** Accepts only local absolute paths so return state cannot leave BIIN. */
export function destinoInterno(destino: unknown, respaldo: string): string {
  const esLocal = (valor: unknown): valor is string =>
    typeof valor === 'string' && valor.startsWith('/') && !valor.startsWith('//')

  if (esLocal(destino)) return destino
  return esLocal(respaldo) ? respaldo : '/'
}

/** Keeps auth routes from becoming their own post-login return destination. */
export function destinoTrasAcceso(destino: unknown, respaldo = '/'): string {
  const local = destinoInterno(destino, respaldo)
  const ruta = local.split(/[?#]/, 1)[0].replace(/\/$/, '')
  return ruta === '/login' || ruta === '/registro' ? respaldo : local
}

function normalizarRuta(destino: string): string {
  const sinQueryNiHash = destino.split(/[?#]/, 1)[0]
  return sinQueryNiHash.length > 1 ? sinQueryNiHash.replace(/\/+$/, '') : sinQueryNiHash
}

/** Verifica si los roles de una cuenta pueden abrir la ruta interna solicitada. */
export function puedeAccederADestino(roles: readonly string[], destino: string): boolean {
  const ruta = normalizarRuta(destino)
  if (ruta === '/admin' || ruta.startsWith('/admin/')) {
    return roles.includes('administrador')
  }
  if (ruta === '/cupo' || ruta.startsWith('/cupo/')) {
    return roles.includes('operador')
  }
  if (ruta === '/mi-negocio' || ruta.startsWith('/mi-negocio/')) {
    return roles.includes('colaborador') || roles.includes('administrador')
  }
  return true
}

/**
 * Redirección inteligente tras iniciar sesión según rol (RF01 / CU-01):
 * respeta una ruta de retorno específica solo si la cuenta tiene permiso para abrirla;
 * en caso contrario envía al inicio de su rol (/admin, /cupo, /mi-negocio o /).
 */
export function destinoInicialPorRol(roles: readonly string[], destinoExplicito?: unknown): string {
  const retorno = destinoTrasAcceso(destinoExplicito, '')
  if (retorno && retorno !== '/' && puedeAccederADestino(roles, retorno)) {
    return retorno
  }
  if (roles.includes('administrador')) return '/admin'
  if (roles.includes('operador')) return '/cupo'
  if (roles.includes('colaborador')) return '/mi-negocio'
  return '/'
}

/** Uses browser Back only when the browser has an in-app entry to return to. */
export function regresarEnBIIN(
  navegar: NavigateFunction,
  contexto: unknown,
  respaldo: string,
  indiceHistorial: unknown = window.history.state?.idx,
) {
  const destino = destinoInterno(contexto, respaldo)

  if (typeof indiceHistorial === 'number' && indiceHistorial > 0) {
    navegar(-1)
    return
  }

  navegar(destino, { replace: true })
}
