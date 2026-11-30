import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { duracionPlan } from '../plan/duracion'
import { calcularPlan } from '../plan/itinerarioIzamal'
import { urlBorrador } from '../plan/borradorIzamal'
import { calcularPlanValladolid } from '../plan/itinerarioValladolid'
import { urlBorradorValladolid } from '../plan/borradorValladolid'
import { calcularPlanTekit } from '../plan/itinerarioTekit'
import { urlBorradorTekit } from '../plan/borradorTekit'
import { calcularPlanHomun } from '../plan/itinerarioHomun'
import { urlBorradorHomun } from '../plan/borradorHomun'
import { calcularPlanTicul } from '../plan/itinerarioTicul'
import { urlBorradorTicul } from '../plan/borradorTicul'
import {
  eliminarItinerarioLocal,
  leerItinerariosLocales,
  type ItinerarioGuardado,
} from '../storage/itinerariosLocales'

interface DatosItinerario {
  resumen: string[]
  url: string
  urlEditar: string
  error?: string
}

function nombreDestino(item: ItinerarioGuardado) {
  if (item.destino === 'valladolid') return 'Valladolid'
  if (item.destino === 'tekit') return 'Tekit'
  if (item.destino === 'homun') return 'Homún'
  if (item.destino === 'ticul') return 'Ticul'
  return 'Izamal'
}

function obtenerDatos(item: ItinerarioGuardado): DatosItinerario {
  if (item.destino === 'ticul') {
    const resultado = calcularPlanTicul(item.borrador)
    if (!resultado.plan) {
      return {
        resumen: [],
        error: 'No se pudo reconstruir el itinerario guardado de Ticul.',
        url: urlBorradorTicul('itinerario', item.borrador),
        urlEditar: urlBorradorTicul('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
      }
    }
    return {
      resumen: [`${item.borrador.configuracion.fecha} · ${item.borrador.configuracion.horaInicio} · ${resultado.plan.seleccion.length} lugares · ${duracionPlan(resultado.plan.totalMinutos)}`],
      url: urlBorradorTicul('itinerario', item.borrador),
      urlEditar: urlBorradorTicul('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
    }
  }

  if (item.destino === 'homun') {
    const resultado = calcularPlanHomun(item.borrador)
    if (!resultado.plan) {
      return {
        resumen: [],
        error: 'No se pudo reconstruir el itinerario guardado de Homún.',
        url: urlBorradorHomun('itinerario', item.borrador),
        urlEditar: urlBorradorHomun('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
      }
    }
    return {
      resumen: resultado.plan.jornadas.map(dia => `Día ${dia.dia} · ${dia.fecha} · ${dia.horaInicio} · ${dia.seleccion.length} lugares · ${duracionPlan(dia.totalMinutos)}`),
      url: urlBorradorHomun('itinerario', item.borrador),
      urlEditar: urlBorradorHomun('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
    }
  }

  if (item.destino === 'tekit') {
    const resultado = calcularPlanTekit(item.borrador)
    if (!resultado.plan) {
      return {
        resumen: [],
        error: 'No se pudo reconstruir el itinerario guardado de Tekit.',
        url: urlBorradorTekit('itinerario', item.borrador),
        urlEditar: urlBorradorTekit('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
      }
    }
    return {
      resumen: [`${item.borrador.configuracion.fecha} · ${item.borrador.configuracion.horaInicio} · ${resultado.plan.seleccion.length} lugares · ${duracionPlan(resultado.plan.totalMinutos)}`],
      url: urlBorradorTekit('itinerario', item.borrador),
      urlEditar: urlBorradorTekit('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
    }
  }

  if (item.destino === 'valladolid') {
    const resultado = calcularPlanValladolid(item.borrador)
    if (!resultado.plan) {
      return {
        resumen: [],
        error: 'No se pudo reconstruir el itinerario guardado de Valladolid.',
        url: urlBorradorValladolid('itinerario', item.borrador),
        urlEditar: urlBorradorValladolid('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
      }
    }
    return {
      resumen: resultado.plan.jornadas.map(dia => `Día ${dia.dia} · ${dia.fecha} · ${dia.horaInicio} · ${dia.seleccion.length} lugares · ${duracionPlan(dia.totalMinutos)}`),
      url: urlBorradorValladolid('itinerario', item.borrador),
      urlEditar: urlBorradorValladolid('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
    }
  }

  const resultado = calcularPlan(item.borrador)
  if (!resultado.plan) {
    return {
      resumen: [],
      error: 'No se pudo reconstruir el itinerario guardado de Izamal.',
      url: urlBorrador('itinerario', item.borrador),
      urlEditar: urlBorrador('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
    }
  }
  return {
    resumen: [`${item.borrador.configuracion.fecha} · ${item.borrador.configuracion.horaInicio} · ${resultado.plan.seleccion.length} lugares · ${duracionPlan(resultado.plan.totalMinutos)}`],
    url: urlBorrador('itinerario', item.borrador),
    urlEditar: urlBorrador('personalizar', { ...item.borrador, modo: 'personalizado', generado: false, editarId: item.id }),
  }
}

function EliminarViaje({
  item,
  idUsuario,
  onDeleted,
}: {
  item: ItinerarioGuardado
  idUsuario: number
  onDeleted: () => void
}) {
  const [confirmar, setConfirmar] = useState(false)
  const [error, setError] = useState('')
  const botonRef = useRef<HTMLButtonElement>(null)
  const cancelarRef = useRef<HTMLButtonElement>(null)
  const nombre = nombreDestino(item)

  useEffect(() => {
    if (confirmar) cancelarRef.current?.focus()
  }, [confirmar])

  function cancelar() {
    setConfirmar(false)
    setError('')
    requestAnimationFrame(() => botonRef.current?.focus())
  }

  function eliminar() {
    const resultado = eliminarItinerarioLocal(idUsuario, item.id)
    if (!resultado.eliminado) {
      setError(resultado.error ?? 'No se pudo eliminar el itinerario.')
      return
    }
    setConfirmar(false)
    onDeleted()
  }

  return (
    <>
      <button
        ref={botonRef}
        type="button"
        className="iz-plan-restablecer"
        onClick={() => {
          setError('')
          setConfirmar(true)
        }}
      >
        Eliminar viaje
      </button>
      {confirmar && (
        <div
          className="iz-dialogo-fondo"
          onMouseDown={evento => {
            if (evento.target === evento.currentTarget) cancelar()
          }}
        >
          <section
            className="iz-plan-tarjeta iz-dialogo"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`eliminar-${item.id}`}
            onKeyDown={evento => {
              if (evento.key === 'Escape') {
                evento.preventDefault()
                cancelar()
                return
              }
              if (evento.key === 'Tab') {
                const controles = [...evento.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')]
                const primero = controles[0]
                const ultimo = controles.at(-1)
                if (evento.shiftKey && document.activeElement === primero) {
                  evento.preventDefault()
                  ultimo?.focus()
                } else if (!evento.shiftKey && document.activeElement === ultimo) {
                  evento.preventDefault()
                  primero?.focus()
                }
              }
            }}
          >
            <h2 id={`eliminar-${item.id}`}>¿Eliminar este viaje?</h2>
            <p>
              <strong>
                Itinerario {item.borrador.modo === 'personalizado' ? 'personalizado' : 'recomendado'} · {nombre}
              </strong>
            </p>
            <p>{item.borrador.configuracion.fecha || 'Fecha sin confirmar'}</p>
            <p>Esta acción quitará únicamente este itinerario guardado de la cuenta actual.</p>
            {error && <p role="alert" className="iz-plan-error">{error}</p>}
            <div className="iz-dialogo-acciones">
              <button ref={cancelarRef} type="button" onClick={cancelar}>Cancelar</button>
              <button type="button" className="iz-plan-primario" onClick={eliminar}>
                Confirmar eliminación
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}

function MiViajeContenido({
  idUsuario,
  nombreUsuario,
}: {
  idUsuario: number
  nombreUsuario: string
}) {
  const [lectura, setLectura] = useState(() => leerItinerariosLocales(idUsuario))
  const headingRef = useRef<HTMLHeadingElement>(null)

  function actualizarLista() {
    setLectura(leerItinerariosLocales(idUsuario))
    requestAnimationFrame(() => headingRef.current?.focus())
  }

  return (
    <section className="iz-plan iz-plan-mis-viajes" aria-labelledby="mis-viajes-titulo">
      <h1 ref={headingRef} id="mis-viajes-titulo" tabIndex={-1}>Mis itinerarios</h1>
      <p>Guardados en este navegador para {nombreUsuario}. Sin sincronización con una cuenta en el servidor.</p>
      {lectura.error && <p role="alert" className="iz-plan-error">{lectura.error}</p>}
      {!lectura.itinerarios.length && (
        <p role="status">Todavía no hay itinerarios guardados para esta cuenta en este navegador.</p>
      )}
      <ul>
        {lectura.itinerarios.map(item => {
          const nombre = nombreDestino(item)
          const datos = obtenerDatos(item)
          return (
            <li key={item.id} className="iz-plan-tarjeta">
              <h2>{nombre} · {item.borrador.modo}</h2>
              {datos.resumen.map(linea => <p key={linea}>{linea}</p>)}
              {datos.error && <p role="alert" className="iz-plan-error">{datos.error}</p>}
              <p>Guardado en este navegador: {new Date(item.guardadoEn).toLocaleString()}</p>
              <Link to={datos.url}>Abrir itinerario de {nombre}</Link>
              <Link to={datos.urlEditar}>Editar itinerario</Link>
              <EliminarViaje item={item} idUsuario={idUsuario} onDeleted={actualizarLista} />
            </li>
          )
        })}
      </ul>
      <div className="iz-plan-acciones">
        <Link className="iz-plan-primario" to="/rutas/izamal">Preparar otro itinerario en Izamal</Link>
        <Link className="iz-plan-primario" to="/rutas/valladolid">Preparar otro itinerario en Valladolid</Link>
        <Link className="iz-plan-primario" to="/rutas/tekit">Preparar otro itinerario en Tekit</Link>
        <Link className="iz-plan-primario" to="/rutas/homun">Preparar otro itinerario en Homún</Link>
        <Link className="iz-plan-primario" to="/rutas/ticul">Preparar otro itinerario en Ticul</Link>
      </div>
    </section>
  )
}

/** CU-09: la ruta protegida conserva el acceso a la cuenta actual. */
export default function MiViajePage() {
  const { usuario } = useAuth()
  if (!usuario) return null
  return (
    <MiViajeContenido
      key={usuario.idUsuario}
      idUsuario={usuario.idUsuario}
      nombreUsuario={usuario.nombre}
    />
  )
}
