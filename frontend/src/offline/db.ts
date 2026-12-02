import { listarLimpiezasPendientes } from './limpiezaItinerarios'
const DB_NOMBRE = 'biin_offline_v1'
const DB_VERSION = 3
const EVENTO_OFFLINE = 'biin:offline'

export type ColeccionOffline = 'rutas' | 'itinerarios' | 'recorridos'

export interface RegistroOffline<T = unknown> {
  id: number
  titulo: string
  actualizadoEn: string
  guardadoEn: string
  datos: T
  idUsuario?: number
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
      if (!db.objectStoreNames.contains('recorridos')) {
        db.createObjectStore('recorridos', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('itinerariosCuenta')) {
        db.createObjectStore('itinerariosCuenta', { keyPath: ['idUsuario', 'id'] })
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
    const nombre = coleccion === 'itinerarios' ? 'itinerariosCuenta' : coleccion
    const tx = db.transaction(nombre, modo)
    const store = tx.objectStore(nombre)
    const req = operacion(store)

    req.onerror = () => reject(req.error ?? new Error('Error en operación de IndexedDB.'))
    tx.oncomplete = () => {
      db.close()
      resolve(req.result)
      if (modo === 'readwrite') window.dispatchEvent(new Event(EVENTO_OFFLINE))
    }
    tx.onabort = () => {
      db.close()
      reject(tx.error ?? new Error('Se interrumpió la transacción de IndexedDB.'))
    }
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
  idUsuario?: number,
): Promise<RegistroOffline<T>> {
  const ahoraIso = new Date().toISOString()
  const registro: RegistroOffline<T> = {
    id,
    titulo,
    actualizadoEn: actualizadoEn || ahoraIso,
    guardadoEn: ahoraIso,
    datos,
    idUsuario,
  }
  await ejecutarTransaccion(coleccion, 'readwrite', (store) => store.put(registro))
  return registro
}

async function obtenerRegistro<T>(
  coleccion: ColeccionOffline,
  id: number,
  idUsuario?: number,
): Promise<RegistroOffline<T> | null> {
  if (!soportaIndexedDb()) return null
  try {
    const resultado = await ejecutarTransaccion<RegistroOffline<T> | undefined>(
      coleccion,
      'readonly',
      (store) => store.get(idUsuario === undefined ? id : [idUsuario, id]),
    )
    return resultado ?? null
  } catch {
    return null
  }
}

async function listarRegistros<T>(coleccion: ColeccionOffline, idUsuario?: number): Promise<RegistroOffline<T>[]> {
  if (!soportaIndexedDb()) return []
  try {
    const lista = await ejecutarTransaccion<RegistroOffline<T>[]>(
      coleccion,
      'readonly',
      (store) => store.getAll(idUsuario === undefined ? undefined : IDBKeyRange.bound([idUsuario, 0], [idUsuario, Number.MAX_SAFE_INTEGER])),
    )
    return lista.sort((a, b) => b.guardadoEn.localeCompare(a.guardadoEn))
  } catch {
    return []
  }
}

async function eliminarRegistro(coleccion: ColeccionOffline, id: number, idUsuario?: number): Promise<void> {
  if (!soportaIndexedDb()) return
  await ejecutarTransaccion(coleccion, 'readwrite', (store) => store.delete(idUsuario === undefined ? id : [idUsuario, id]))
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
  idUsuario: number,
  id: number,
  titulo: string,
  datos: T,
  actualizadoEn?: string | null,
) {
  if (listarLimpiezasPendientes(idUsuario).includes(id)) return Promise.reject(new Error('Este itinerario fue eliminado de tu cuenta.'))
  return guardarRegistro('itinerarios', id, titulo, datos, actualizadoEn, idUsuario)
}

export async function obtenerItinerarioOffline<T>(idUsuario: number, id: number) {
  const copia = await obtenerRegistro<T>('itinerarios', id, idUsuario)
  return listarLimpiezasPendientes(idUsuario).includes(id) ? null : copia
}

export async function listarItinerariosOffline<T>(idUsuario: number) {
  const copias = await listarRegistros<T>('itinerarios', idUsuario)
  const pendientes = new Set(listarLimpiezasPendientes(idUsuario))
  return copias.filter(copia => !pendientes.has(copia.id))
}

export function eliminarItinerarioOffline(idUsuario: number, id: number) {
  return eliminarRegistro('itinerarios', id, idUsuario)
}

export const guardarRecorridoOffline = <T>(id: number, titulo: string, datos: T, actualizadoEn?: string | null) => guardarRegistro('recorridos', id, titulo, datos, actualizadoEn)
export const obtenerRecorridoOffline = <T>(id: number) => obtenerRegistro<T>('recorridos', id)
export const listarRecorridosOffline = <T>() => listarRegistros<T>('recorridos')
export const eliminarRecorridoOffline = (id: number) => eliminarRegistro('recorridos', id)

export async function contarElementosOffline(idUsuario?: number): Promise<{ rutas: number; itinerarios: number; recorridos: number }> {
  const [rutas, itinerarios, recorridos] = await Promise.all([
    listarRegistros('rutas'),
    idUsuario === undefined ? [] : listarItinerariosOffline(idUsuario),
    listarRecorridosOffline(),
  ])
  return { rutas: rutas.length, itinerarios: itinerarios.length, recorridos: recorridos.length }
}

export function observarCopiasOffline(actualizar: () => void) {
  window.addEventListener(EVENTO_OFFLINE, actualizar)
  return () => window.removeEventListener(EVENTO_OFFLINE, actualizar)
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
