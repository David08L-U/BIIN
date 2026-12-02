const prefijo = 'biin:limpieza-itinerario:'
const pendientesEnMemoria = new Set<string>()
const cuenta = (idUsuario: number) => `${prefijo}${idUsuario}:`

export function listarLimpiezasPendientes(idUsuario: number) {
  const inicio = cuenta(idUsuario)
  const claves = new Set(pendientesEnMemoria)
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const clave = localStorage.key(i)
      if (clave?.startsWith(inicio)) claves.add(clave)
    }
  } catch {
    // Si el navegador bloquea el almacenamiento, la marca dura en esta sesión.
  }
  return [...claves].filter(clave => clave.startsWith(inicio)).map(clave => Number(clave.slice(inicio.length)))
}

export function marcarLimpiezaPendiente(idUsuario: number, id: number) {
  const clave = cuenta(idUsuario) + id
  pendientesEnMemoria.add(clave)
  try { localStorage.setItem(clave, '1') } catch { /* Conserva la marca en memoria. */ }
}

export function finalizarLimpieza(idUsuario: number, id: number) {
  const clave = cuenta(idUsuario) + id
  pendientesEnMemoria.delete(clave)
  try { localStorage.removeItem(clave) } catch { /* La limpieza de IndexedDB ya terminó. */ }
}
