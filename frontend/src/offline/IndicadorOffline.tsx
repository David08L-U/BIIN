import { useEffect, useState } from 'react'
import {
  contarElementosOffline,
  formatearFechaActualizacionOffline,
  guardarItinerarioOffline,
  guardarRutaOffline,
  obtenerItinerarioOffline,
  obtenerRutaOffline,
  type ColeccionOffline,
} from './db'
import { useEstadoConexion } from './useEstadoConexion'
import '../styles/offline.css'

/**
 * Indicador global visible de modo sin conexión (RF11 / CU-11 / RNF07 / 16.3.4).
 * Aparece automáticamente cuando el dispositivo pierde conexión a internet.
 */
export function IndicadorOffline() {
  const { sinConexion } = useEstadoConexion()
  const [resumen, setResumen] = useState<{ rutas: number; itinerarios: number } | null>(null)

  useEffect(() => {
    if (!sinConexion) return
    let activo = true
    void contarElementosOffline().then((conteo) => {
      if (activo) setResumen(conteo)
    })
    return () => {
      activo = false
    }
  }, [sinConexion])

  if (!sinConexion) return null

  return (
    <div className="offline-banner" role="status" aria-live="polite">
      <div className="offline-banner-contenido">
        <span className="offline-punto" aria-hidden="true" />
        <div className="offline-texto">
          <strong>Modo sin conexión</strong>
          <span>
            Consultando información guardada localmente.
            {resumen && (
              <>
                {' '}
                Disponible: {resumen.rutas} {resumen.rutas === 1 ? 'ruta' : 'rutas'} y{' '}
                {resumen.itinerarios} {resumen.itinerarios === 1 ? 'itinerario' : 'itinerarios'}.
              </>
            )}{' '}
            El cupo en vivo no se actualiza sin internet.
          </span>
        </div>
      </div>
    </div>
  )
}

interface BotonGuardarOfflineProps<T> {
  coleccion: ColeccionOffline
  id: number
  titulo: string
  datos: T
  actualizadoEn?: string | null
}

/**
 * Botón reutilizable para descargar y mantener disponible una ruta o itinerario en IndexedDB
 * mostrando su fecha de última actualización (RNF07).
 */
export function BotonGuardarOffline<T>({
  coleccion,
  id,
  titulo,
  datos,
  actualizadoEn,
}: BotonGuardarOfflineProps<T>) {
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let activo = true
    const consulta =
      coleccion === 'rutas' ? obtenerRutaOffline<T>(id) : obtenerItinerarioOffline<T>(id)
    void consulta.then((reg) => {
      if (activo && reg) setGuardadoEn(reg.guardadoEn)
    })
    return () => {
      activo = false
    }
  }, [coleccion, id])

  async function manejarGuardar() {
    setGuardando(true)
    try {
      const reg =
        coleccion === 'rutas'
          ? await guardarRutaOffline(id, titulo, datos, actualizadoEn)
          : await guardarItinerarioOffline(id, titulo, datos, actualizadoEn)
      setGuardadoEn(reg.guardadoEn)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="offline-accion">
      <button
        type="button"
        className={`offline-btn ${guardadoEn ? 'guardado' : ''}`}
        onClick={() => void manejarGuardar()}
        disabled={guardando}
      >
        {guardando
          ? 'Guardando…'
          : guardadoEn
            ? 'Actualizar copia sin conexión'
            : 'Guardar para ver sin conexión'}
      </button>
      {guardadoEn && (
        <span className="offline-fecha" role="status" aria-live="polite">
          Guardado · Actualizado el {formatearFechaActualizacionOffline(guardadoEn)}
        </span>
      )}
    </div>
  )
}
