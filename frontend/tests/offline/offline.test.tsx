import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

function crearMockIndexedDb() {
  const stores = new Map<string, Map<number, unknown>>()

  function obtenerMapa(nombre: string) {
    let mapa = stores.get(nombre)
    if (!mapa) {
      mapa = new Map<number, unknown>()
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
          getAll: () => unknown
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
              mapa.set(valor.id, valor)
              return responder(valor.id)
            },
            get: (id: number) => responder(mapa.get(id)),
            getAll: () => responder(Array.from(mapa.values())),
            delete: (id: number) => {
              mapa.delete(id)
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
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      get: () => true,
    })
  })

  afterEach(() => {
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
      5,
      'Escapada a Homún',
      { idItinerario: 5, nombre: 'Escapada a Homún', actividades: [] },
      '2026-12-02T14:30:00Z',
    )
    expect(itinGuardado.id).toBe(5)

    const rutaLeida = await obtenerRutaOffline<{ idRuta: number; codigo: string }>(12)
    expect(rutaLeida?.datos.codigo).toBe('MER-HOM')

    const itinLeido = await obtenerItinerarioOffline<{ idItinerario: number; nombre: string }>(5)
    expect(itinLeido?.datos.nombre).toBe('Escapada a Homún')

    expect(await listarRutasOffline()).toHaveLength(1)
    expect(await listarItinerariosOffline()).toHaveLength(1)
    expect(await contarElementosOffline()).toEqual({ rutas: 1, itinerarios: 1 })

    await eliminarRutaOffline(12)
    await eliminarItinerarioOffline(5)
    expect(await contarElementosOffline()).toEqual({ rutas: 0, itinerarios: 0 })
    expect(formatearFechaActualizacionOffline('2026-12-01T10:00:00Z')).toMatch(/2026/)
  })

  it('IndicadorOffline se oculta en línea y muestra conteo al pasar a modo sin conexión', async () => {
    await guardarRutaOffline(1, 'Mérida - Izamal', { idRuta: 1 })
    await guardarItinerarioOffline(2, 'Fin de semana', { idItinerario: 2 })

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

    const guardado = await obtenerItinerarioOffline<{ idItinerario: number }>(9)
    expect(guardado?.datos.idItinerario).toBe(9)
  })
})
