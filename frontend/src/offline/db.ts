const DB_NOMBRE = 'biin_offline_v1'
const DB_VERSION = 1

export type ColeccionOffline = 'rutas' | 'itinerarios'

export interface RegistroOffline<T = unknown> {
  id: number
  titulo: string
  actualizadoEn: string
  guardadoEn: string
  datos: T
}

function soportaIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined'
}

function abrirBaseDatos(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!soportaIndexedDb()) {
      reject(new Error('IndexedDB no está disponible en este navegador.'))
      return
    }

    const solicitud = indexedDB.open(DB_NOMBRE, DB_VERSION)

    solicitud.onupgradeneeded = () => {
      const db = solicitud.result
      if (!db.objectStoreNames.contains('rutas')) {
        db.createObjectStore('rutas', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('itinerarios')) {
        db.createObjectStore('itinerarios', { keyPath: 'id' })
      }
    }

    solicitud.onsuccess = () => resolve(solicitud.result)
    solicitud.onerror = () => reject(solicitud.error ?? new Error('No se pudo abrir IndexedDB.'))
  })
}

async function ejecutarTransaccion<T>(
  coleccion: ColeccionOffline,
  modo: IDBTransactionMode,
  operacion: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await abrirBaseDatos()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(coleccion, modo)
    const store = tx.objectStore(coleccion)
    const req = operacion(store)

    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Error en operación de IndexedDB.'))
    tx.oncomplete = () => db.close()
    tx.onerror = () => {
      db.close()
      reject(tx.error ?? new Error('Error en transacción de IndexedDB.'))
    }
  })
}

async function guardarRegistro<T>(
  coleccion: ColeccionOffline,
  id: number,
  titulo: string,
  datos: T,
  actualizadoEn?: string | null,
): Promise<RegistroOffline<T>> {
  const ahoraIso = new Date().toISOString()
  const registro: RegistroOffline<T> = {
    id,
    titulo,
    actualizadoEn: actualizadoEn || ahoraIso,
    guardadoEn: ahoraIso,
    datos,
  }
  await ejecutarTransaccion(coleccion, 'readwrite', (store) => store.put(registro))
  return registro
}

async function obtenerRegistro<T>(
  coleccion: ColeccionOffline,
  id: number,
): Promise<RegistroOffline<T> | null> {
  if (!soportaIndexedDb()) return null
  try {
    const resultado = await ejecutarTransaccion<RegistroOffline<T> | undefined>(
      coleccion,
      'readonly',
      (store) => store.get(id),
    )
    return resultado ?? null
  } catch {
    return null
  }
}

async function listarRegistros<T>(coleccion: ColeccionOffline): Promise<RegistroOffline<T>[]> {
  if (!soportaIndexedDb()) return []
  try {
    const lista = await ejecutarTransaccion<RegistroOffline<T>[]>(
      coleccion,
      'readonly',
      (store) => store.getAll(),
    )
    return lista.sort((a, b) => b.guardadoEn.localeCompare(a.guardadoEn))
  } catch {
    return []
  }
}

async function eliminarRegistro(coleccion: ColeccionOffline, id: number): Promise<void> {
  if (!soportaIndexedDb()) return
  await ejecutarTransaccion(coleccion, 'readwrite', (store) => store.delete(id))
}

export function guardarRutaOffline<T>(
  id: number,
  titulo: string,
  datos: T,
  actualizadoEn?: string | null,
) {
  return guardarRegistro('rutas', id, titulo, datos, actualizadoEn)
}

export function obtenerRutaOffline<T>(id: number) {
  return obtenerRegistro<T>('rutas', id)
}

export function listarRutasOffline<T>() {
  return listarRegistros<T>('rutas')
}

export function eliminarRutaOffline(id: number) {
  return eliminarRegistro('rutas', id)
}

export function guardarItinerarioOffline<T>(
  id: number,
  titulo: string,
  datos: T,
  actualizadoEn?: string | null,
) {
  return guardarRegistro('itinerarios', id, titulo, datos, actualizadoEn)
}

export function obtenerItinerarioOffline<T>(id: number) {
  return obtenerRegistro<T>('itinerarios', id)
}

export function listarItinerariosOffline<T>() {
  return listarRegistros<T>('itinerarios')
}

export function eliminarItinerarioOffline(id: number) {
  return eliminarRegistro('itinerarios', id)
}

export async function contarElementosOffline(): Promise<{ rutas: number; itinerarios: number }> {
  const [rutas, itinerarios] = await Promise.all([
    listarRegistros('rutas'),
    listarRegistros('itinerarios'),
  ])
  return { rutas: rutas.length, itinerarios: itinerarios.length }
}

export function formatearFechaActualizacionOffline(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return iso
  return fecha.toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
