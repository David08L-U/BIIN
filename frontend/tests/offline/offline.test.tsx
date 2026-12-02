import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import EliminarCopia from '../../src/offline/EliminarCopia'
import { finalizarLimpieza, listarLimpiezasPendientes, marcarLimpiezaPendiente } from '../../src/offline/limpiezaItinerarios'
import {
  BotonGuardarOffline,
  contarElementosOffline,
  eliminarItinerarioOffline,
  eliminarRutaOffline,
  formatearFechaActualizacionOffline,
  guardarItinerarioOffline,
  guardarRutaOffline,
  IndicadorOffline,
  listarItinerariosOffline,
  listarRutasOffline,
  obtenerItinerarioOffline,
  obtenerRutaOffline,
} from '../../src/offline'

vi.mock('../../src/features/auth/useAuth', () => ({ useAuth: () => ({ usuario: { idUsuario: 22 } }) }))

function crearMockIndexedDb() {
  const stores = new Map<string, Map<string, { id: number; idUsuario?: number }>>()

  function obtenerMapa(nombre: string) {
    let mapa = stores.get(nombre)
    if (!mapa) {
      mapa = new Map<string, { id: number; idUsuario?: number }>()
      stores.set(nombre, mapa)
    }
    return mapa
  }

  const dbMock = {
    objectStoreNames: {
      contains: (nombre: string) => stores.has(nombre),
    },
    createObjectStore: (nombre: string) => {
      obtenerMapa(nombre)
      return {}
    },
    close: () => {},
    transaction: (coleccion: string) => {
      const tx: {
        oncomplete: (() => void) | null
        onerror: (() => void) | null
        error: Error | null
        objectStore: () => {
          put: (valor: { id: number }) => unknown
          get: (id: number) => unknown
          getAll: (rango?: { lower: number[] }) => unknown
          delete: (id: number) => unknown
        }
      } = {
        oncomplete: null,
        onerror: null,
        error: null,
        objectStore: () => {
          const mapa = obtenerMapa(coleccion)
          const responder = <T,>(valor: T) => {
            const req: { result: T; onsuccess: (() => void) | null; onerror: (() => void) | null; error: null } = {
              result: valor,
              onsuccess: null,
              onerror: null,
              error: null,
            }
            queueMicrotask(() => {
              req.onsuccess?.()
              tx.oncomplete?.()
            })
            return req
          }
          return {
            put: (valor: { id: number }) => {
              const registro = valor as { id: number; idUsuario?: number }
              mapa.set(String(registro.idUsuario ? [registro.idUsuario, registro.id] : registro.id), registro)
              return responder(valor.id)
            },
            get: (id: number) => responder(mapa.get(String(id))),
            getAll: rango => responder(Array.from(mapa.values()).filter(valor => !rango || valor.idUsuario === rango.lower[0])),
            delete: (id: number) => {
              mapa.delete(String(id))
              return responder(undefined)
            },
          }
        },
      }
      return tx
    },
  }

  return {
    open: () => {
      const req: {
        result: typeof dbMock
        onupgradeneeded: (() => void) | null
        onsuccess: (() => void) | null
        onerror: (() => void) | null
        error: null
      } = {
        result: dbMock,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        error: null,
      }
      queueMicrotask(() => {
        req.onupgradeneeded?.()
        req.onsuccess?.()
      })
      return req
    },
  }
}

describe('Módulo Offline (RF11 / CU-11 / RNF07)', () => {
  const originalIndexedDb = globalThis.indexedDB
  const onLineDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'onLine')

  beforeEach(() => {
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      writable: true,
      value: crearMockIndexedDb(),
    })
    vi.stubGlobal('IDBKeyRange', { bound: (lower: number[]) => ({ lower }) })
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      get: () => true,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      writable: true,
      value: originalIndexedDb,
    })
    if (onLineDescriptor) {
      Object.defineProperty(window.navigator, 'onLine', onLineDescriptor)
    }
  })

  it('guarda, consulta, lista y elimina rutas e itinerarios en IndexedDB con fecha de actualización', async () => {
    const rutaGuardada = await guardarRutaOffline(
      12,
      'Mérida - Homún',
      { idRuta: 12, codigo: 'MER-HOM' },
      '2026-12-01T10:00:00Z',
    )
    expect(rutaGuardada.id).toBe(12)
    expect(rutaGuardada.actualizadoEn).toBe('2026-12-01T10:00:00Z')

    const itinGuardado = await guardarItinerarioOffline(
      22, 5,
      'Escapada a Homún',
      { idItinerario: 5, nombre: 'Escapada a Homún', actividades: [] },
      '2026-12-02T14:30:00Z',
    )
    expect(itinGuardado.id).toBe(5)

    const rutaLeida = await obtenerRutaOffline<{ idRuta: number; codigo: string }>(12)
    expect(rutaLeida?.datos.codigo).toBe('MER-HOM')

    const itinLeido = await obtenerItinerarioOffline<{ idItinerario: number; nombre: string }>(22, 5)
    expect(itinLeido?.datos.nombre).toBe('Escapada a Homún')

    expect(await listarRutasOffline()).toHaveLength(1)
    expect(await listarItinerariosOffline(22)).toHaveLength(1)
    expect(await contarElementosOffline(22)).toEqual({ rutas: 1, itinerarios: 1, recorridos: 0 })

    await eliminarRutaOffline(12)
    await guardarItinerarioOffline(31, 5, 'Otra cuenta', {})
    await eliminarItinerarioOffline(22, 5)
    expect((await obtenerItinerarioOffline(31, 5))?.titulo).toBe('Otra cuenta')
    expect(await contarElementosOffline(22)).toEqual({ rutas: 0, itinerarios: 0, recorridos: 0 })
    expect(formatearFechaActualizacionOffline('2026-12-01T10:00:00Z')).toMatch(/2026/)
  })

  it('oculta la copia pendiente de limpieza solo para la cuenta propietaria', async () => {
    await guardarItinerarioOffline(22, 7, 'Primera cuenta', {})
    await guardarItinerarioOffline(31, 7, 'Otra cuenta', {})
    marcarLimpiezaPendiente(22, 7)
    try {
      expect(listarLimpiezasPendientes(22)).toEqual([7])
      expect(await obtenerItinerarioOffline(22, 7)).toBeNull()
      expect(await listarItinerariosOffline(22)).toEqual([])
      expect((await obtenerItinerarioOffline(31, 7))?.titulo).toBe('Otra cuenta')
      await expect(guardarItinerarioOffline(22, 7, 'Respuesta tardía', {})).rejects.toThrow('eliminado')
      await eliminarItinerarioOffline(22, 7)
    } finally {
      finalizarLimpieza(22, 7)
    }
  })

  it('IndicadorOffline se oculta en línea y muestra conteo al pasar a modo sin conexión', async () => {
    await guardarRutaOffline(1, 'Mérida - Izamal', { idRuta: 1 })
    await guardarItinerarioOffline(22, 2, 'Fin de semana', { idItinerario: 2 })

    render(<IndicadorOffline />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new Event('offline'))
    })

    const banner = await screen.findByRole('status')
    expect(banner).toHaveTextContent(/Modo sin conexión/i)
    await waitFor(() => {
      expect(banner).toHaveTextContent(/1 ruta y 1 itinerario/i)
    })

    act(() => {
      window.dispatchEvent(new Event('online'))
    })

    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
  })

  it('elimina una copia desde la interfaz sin red y actualiza el contador', async () => {
    await guardarRutaOffline(3, 'Ruta guardada', { idRuta: 3 })
    const eliminado = vi.fn()
    render(<><IndicadorOffline /><EliminarCopia eliminar={() => eliminarRutaOffline(3)} alEliminar={eliminado} /></>)
    act(() => { window.dispatchEvent(new Event('offline')) })
    expect(await screen.findByText(/1 ruta y 0 itinerarios/)).toBeInTheDocument()
    const quitar = screen.getByRole('button', { name: 'Quitar copia sin conexión' })
    expect(quitar).toHaveClass('boton', 'boton--primario')
    await userEvent.click(quitar)
    const cancelar = screen.getByRole('button', { name: 'Cancelar' })
    expect(cancelar).toHaveClass('boton', 'boton--secundario')
    await userEvent.click(cancelar)
    expect(eliminado).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Quitar copia sin conexión' }))
    expect(await obtenerRutaOffline(3)).not.toBeNull()
    const confirmar = screen.getByRole('button', { name: 'Eliminar copia de este dispositivo' })
    expect(confirmar).toHaveClass('boton', 'boton--primario')
    await userEvent.click(confirmar)
    await waitFor(() => expect(eliminado).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/0 rutas y 0 itinerarios/)).toBeInTheDocument()
    expect(await obtenerRutaOffline(3)).toBeNull()
  })

  it('BotonGuardarOffline persiste en IndexedDB y muestra la fecha de actualización', async () => {
    const user = userEvent.setup()
    render(
      <BotonGuardarOffline
        coleccion="itinerarios"
        id={9}
        titulo="Ruta Cenotes"
        datos={{ idItinerario: 9, nombre: 'Ruta Cenotes' }}
        actualizadoEn="2026-12-05T15:00:00Z"
      />,
    )

    const boton = screen.getByRole('button', { name: /Guardar para ver sin conexión/i })
    await user.click(boton)

    expect(await screen.findByText(/Guardado · Actualizado el/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Actualizar copia sin conexión/i })).toBeInTheDocument()

    const guardado = await obtenerItinerarioOffline<{ idItinerario: number }>(22, 9)
    expect(guardado?.datos.idItinerario).toBe(9)
  })
})
