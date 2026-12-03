import { useEffect, useRef, useState } from 'react'
import { Link, useInRouterContext } from 'react-router'
import { useAuth } from '../features/auth/useAuth'
import {
  contarElementosOffline,
  formatearFechaActualizacionOffline,
  guardarItinerarioOffline,
  guardarRutaOffline,
  guardarRecorridoOffline,
  obtenerRecorridoOffline,
  obtenerItinerarioOffline,
  obtenerRutaOffline,
  observarCopiasOffline,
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
  const { usuario } = useAuth()
  const enRouter = useInRouterContext()
  const idUsuario = usuario?.idUsuario
  const [resumen, setResumen] = useState<{ rutas: number; itinerarios: number; recorridos: number } | null>(null)

  useEffect(() => {
    if (!sinConexion) return
    let activo = true
    const actualizar = () => void contarElementosOffline(idUsuario).then(conteo => {
      if (activo) setResumen(conteo)
    })
    actualizar()
    const dejar = observarCopiasOffline(actualizar)
    return () => {
      activo = false
      dejar()
    }
  }, [sinConexion, idUsuario])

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
                {resumen.itinerarios} {resumen.itinerarios === 1 ? 'itinerario' : 'itinerarios'}, además de {resumen.recorridos} {resumen.recorridos === 1 ? 'recorrido' : 'recorridos'}.
              </>
            )}{' '}
            El cupo en vivo no se actualiza sin internet.
          </span>
        </div>
        {enRouter ? (
          <Link className="offline-ir" to="/mi-viaje">
            Ver copias guardadas
          </Link>
        ) : (
          <a className="offline-ir" href="/mi-viaje">
            Ver copias guardadas
          </a>
        )}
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
  const { usuario } = useAuth()
  const idUsuario = usuario?.idUsuario
  const bloqueo = useRef(false)
  const [error, setError] = useState('')
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let activo = true
    const actualizar = () => {
      const consulta = coleccion === 'rutas' ? obtenerRutaOffline<T>(id)
        : coleccion === 'recorridos' ? obtenerRecorridoOffline<T>(id)
        : idUsuario === undefined ? Promise.resolve(null) : obtenerItinerarioOffline<T>(idUsuario, id)
      void consulta.then(reg => { if (activo) setGuardadoEn(reg?.guardadoEn ?? null) })
    }
    actualizar()
    const dejar = observarCopiasOffline(actualizar)
    return () => {
      activo = false
      dejar()
    }
  }, [coleccion, id, idUsuario])

  async function manejarGuardar() {
    if (bloqueo.current || (coleccion === 'itinerarios' && idUsuario === undefined)) return
    bloqueo.current = true
    setGuardando(true)
    setError('')
    try {
      const reg =
        coleccion === 'rutas'
          ? await guardarRutaOffline(id, titulo, datos, actualizadoEn)
          : coleccion === 'recorridos' ? await guardarRecorridoOffline(id, titulo, datos, actualizadoEn)
          : await guardarItinerarioOffline(idUsuario!, id, titulo, datos, actualizadoEn)
      setGuardadoEn(reg.guardadoEn)
    } catch {
      setError('No se pudo guardar la copia en este dispositivo.')
    } finally {
      bloqueo.current = false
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
      {error && <p role="alert">{error}</p>}
      {guardadoEn && (
        <span className="offline-fecha" role="status" aria-live="polite">
          Guardado · Actualizado el {formatearFechaActualizacionOffline(guardadoEn)}
        </span>
      )}
    </div>
  )
}
