import Volver from '../../../components/ui/Volver'
import { useRef, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import { idPositivo } from '../../../utils/consultaApi'
import MapaRecorrido from '../../../maps/MapaRecorrido'
import {
  BotonGuardarOffline,
  formatearFechaActualizacionOffline,
  obtenerItinerarioOffline,
} from '../../../offline'
import { ApiError } from '../../../services/api'
import { itinerariosApi, type ItinerarioDetalleDto } from '../api'
import { useOperacionItinerarioApi } from '../hooks/useOperacionItinerarioApi'
import FormularioPlanApi from '../components/FormularioPlanApi'
import ActividadEditableApi from '../components/ActividadEditableApi'
import AgregarActividadApi from '../components/AgregarActividadApi'
import ConsejosBiin from '../components/ConsejosBiin'
import { incluyeCenote } from '../plan/consejos'
import { datosCrearPlan, horarioDentroDelViaje, validarPlanApi } from '../plan/planApi'
import { fechaHora } from '../../../utils/formatoDatos'
import { puntosVisita } from '../pdf/puntosItinerario'
import '../../../styles/planificador.css'

interface ItinerarioCargado {
  itinerario: ItinerarioDetalleDto
  origenOffline: { guardadoEn: string; actualizadoEn: string } | null
}

async function obtenerItinerarioConRespaldoOffline(
  idUsuario: number,
  id: number,
  signal?: AbortSignal,
): Promise<ItinerarioCargado> {
  try {
    const detalle = await itinerariosApi.obtener(id, signal)
    return { itinerario: detalle, origenOffline: null }
  } catch (error) {
    if (error instanceof ApiError && error.estado === 0) {
      const respaldo = await obtenerItinerarioOffline<ItinerarioDetalleDto>(idUsuario, id)
      if (respaldo) {
        return {
          itinerario: respaldo.datos,
          origenOffline: {
            guardadoEn: respaldo.guardadoEn,
            actualizadoEn: respaldo.actualizadoEn,
          },
        }
      }
    }
    throw error
  }
}

/** RF09 / RF11: detalle y edición de cualquier itinerario de la cuenta actual con respaldo offline. */
export default function ItinerarioGuardadoPage() {
  const { idItinerario = '' } = useParams()
  const { usuario } = useAuth()
  if (!usuario) return null
  return <CargarItinerario key={`${usuario.idUsuario}:${idItinerario}`} referencia={idItinerario} idUsuario={usuario.idUsuario} />
}
function CargarItinerario({ referencia, idUsuario }: { referencia: string; idUsuario: number }) {
  const id = idPositivo(referencia)
  const consulta = useConsultaApi(`guardado:${idUsuario}:${referencia}`, signal => {
    if (id === null) throw new Error('El identificador del itinerario no es válido.')
    return obtenerItinerarioConRespaldoOffline(idUsuario, id, signal)
  })
  return (
    <section className="plan plan-itinerario">
      <Volver to="/mi-viaje" nombre="Volver a Mis itinerarios" />
      <EstadoConsulta consulta={consulta} />
      {consulta.datos && (
        <EditarItinerario
          inicial={consulta.datos.itinerario}
          origenOffline={consulta.datos.origenOffline}
          recargar={consulta.reintentar}
        />
      )}
    </section>
  )
}
const ETIQUETAS_TIPO_ACTIVIDAD: Record<string, string> = {
  ruta: 'Ruta',
  lugar: 'Lugar',
  negocio: 'Gastronomía',
  evento: 'Evento',
}

function fechaCalendario(valor: string) {
  return new Date(`${valor}T12:00:00Z`).toLocaleDateString('es-MX', { dateStyle: 'long', timeZone: 'UTC' })
}

function EditarItinerario({
  inicial,
  origenOffline,
  recargar,
}: {
  inicial: ItinerarioDetalleDto
  origenOffline: { guardadoEn: string; actualizadoEn: string } | null
  recargar: () => void
}) {
  const [itinerario, setItinerario] = useState(inicial)
  const [config, setConfig] = useState({ nombre: inicial.nombre, inicio: inicial.inicio, fin: inicial.fin, horaInicio: '09:00' })
  const [errores, setErrores] = useState<string[]>([])
  const [quitar, setQuitar] = useState<number | null>(null)
  const [actividadesSinGuardar, setActividadesSinGuardar] = useState<Set<number>>(() => new Set())
  const [generandoPdf, setGenerandoPdf] = useState(false)
  const [errorPdf, setErrorPdf] = useState('')
  const descargaEnCurso = useRef(false)
  const actualizarConCache = (nuevo: ItinerarioDetalleDto) => {
    setItinerario(nuevo)
    setActividadesSinGuardar(new Set())
  }
  const operacion = useOperacionItinerarioApi(actualizarConCache)
  const actividades = [...itinerario.actividades].sort((a, b) => a.orden - b.orden)
  const id = itinerario.idItinerario
  const puntos = puntosVisita(itinerario.actividades)
  const datosSinGuardar = config.nombre !== itinerario.nombre || config.inicio !== itinerario.inicio || config.fin !== itinerario.fin || actividadesSinGuardar.size > 0
  async function descargarPdf() {
    if (descargaEnCurso.current) return
    descargaEnCurso.current = true
    setGenerandoPdf(true); setErrorPdf('')
    try {
      const { generarPdfItinerario } = await import('../pdf/generarPdfItinerario')
      const archivo = await generarPdfItinerario(itinerario)
      const url = URL.createObjectURL(archivo)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `BIIN-itinerario-${id}.pdf`
      enlace.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setErrorPdf('No se pudo generar el PDF. Inténtalo de nuevo; el itinerario sigue disponible.')
    } finally {
      descargaEnCurso.current = false
      setGenerandoPdf(false)
    }
  }
  function guardar(e: FormEvent) {
    e.preventDefault()
    const mensajes = validarPlanApi(config, { usaHora: false, fechasGuardadas: itinerario })
    const cambianFechas = config.inicio !== itinerario.inicio || config.fin !== itinerario.fin
    if (!mensajes.length && cambianFechas && actividades.some(a =>
      !horarioDentroDelViaje(a.inicioPrevisto, config) || !horarioDentroDelViaje(a.finPrevisto, config)
    )) mensajes.push('Ajusta los horarios de las actividades antes de cambiar las fechas del viaje.')
    setErrores(mensajes)
    if (!mensajes.length) void operacion.ejecutar(() => itinerariosApi.actualizar(id, {
      ...datosCrearPlan(config),
      presupuestoEstimado: itinerario.presupuestoEstimado,
    }))
  }
  function mover(indice: number, paso: number) {
    const ids = actividades.map(a => a.idActividad); [ids[indice], ids[indice + paso]] = [ids[indice + paso], ids[indice]]
    void operacion.ejecutar(() => itinerariosApi.reordenarActividades(id, { idActividades: ids }))
  }
  return <>
    {origenOffline && (
      <div className="offline-copia-aviso" role="status">
        <strong>Mostrando copia guardada sin conexión</strong>
        Guardado el {formatearFechaActualizacionOffline(origenOffline.guardadoEn)}. Puedes consultarlo sin internet; para guardar cambios necesitas conexión.
      </div>
    )}
    <header className="plan-cabecera"><div><p className="plan-ceja">Guardado en tu cuenta</p><h1>{itinerario.nombre}</h1></div></header><p className="viaje-fechas"><time dateTime={itinerario.inicio}>{fechaCalendario(itinerario.inicio)}</time> → <time dateTime={itinerario.fin}>{fechaCalendario(itinerario.fin)}</time></p><p className="plan-nota">Creado: {fechaHora(itinerario.fechaCreacion)} · Horarios de Yucatán.</p>
    <BotonGuardarOffline coleccion="itinerarios" id={id} titulo={itinerario.nombre} datos={itinerario} actualizadoEn={itinerario.fechaCreacion} />
    <form id="datos-viaje" onSubmit={guardar} noValidate><FormularioPlanApi config={config} cambiar={setConfig} personalizado fechaInicialGuardada={itinerario.inicio} disabled={operacion.ocupado} /></form>
    {!!errores.length && <div role="alert">{errores.map(e => <p key={e}>{e}</p>)}</div>}
    {operacion.error && <div role="alert" className="plan-error"><p>{operacion.error}</p>{operacion.incierto && <button type="button" onClick={recargar}>Recargar itinerario</button>}</div>}
    {operacion.ocupado && !operacion.incierto && <p role="status">Guardando cambio…</p>}
    {!!itinerario.advertencias.length && <section className="plan-tarjeta" aria-labelledby="advertencias-plan"><h2 id="advertencias-plan">Avisos del itinerario</h2><ul>{itinerario.advertencias.map((a, i) => <li key={`${a.tipo}:${i}`}>{a.mensaje}</li>)}</ul></section>}
    <h2>Actividades del itinerario</h2>{!actividades.length && <p role="status">Este itinerario aún no tiene actividades.</p>}
    <ol className="plan-linea">{actividades.map((a, i) => <li key={a.idActividad}><span className="plan-orden">{puntos[i].etiqueta}</span><article className="plan-paso plan-tarjeta"><h3>{a.titulo}</h3><p className="explorar-meta">{ETIQUETAS_TIPO_ACTIVIDAD[a.tipo] ?? a.tipo}{a.localidad ? ` · ${a.localidad}` : ''}</p>{!a.disponible && <p role="status">Este contenido ya no está disponible.</p>}
      {a.trasladoDesdeAnterior && (
        <p>
          Traslado estimado:{' '}
          {a.trasladoDesdeAnterior.minutosEstimados < 1
            ? 'Menos de 1 min'
            : `${a.trasladoDesdeAnterior.minutosEstimados} min`}{' '}
          · {a.trasladoDesdeAnterior.distanciaKm.toFixed(1)} km. Confirma el transporte.
        </p>
      )}
      <ActividadEditableApi key={`${a.idActividad}:${a.inicioPrevisto}:${a.finPrevisto}:${a.notas}`} actividad={a} viaje={itinerario} disabled={operacion.ocupado} guardar={datos => void operacion.ejecutar(() => itinerariosApi.actualizarActividad(id, a.idActividad, datos))} alCambiarBorrador={sucio => setActividadesSinGuardar(actual => { const siguiente = new Set(actual); if (sucio) siguiente.add(a.idActividad); else siguiente.delete(a.idActividad); return siguiente })} />
      <div className="plan-acciones"><button type="button" aria-label={`Subir ${a.titulo}`} disabled={operacion.ocupado || i === 0} onClick={() => mover(i, -1)}>↑ Subir</button><button type="button" aria-label={`Bajar ${a.titulo}`} disabled={operacion.ocupado || i === actividades.length - 1} onClick={() => mover(i, 1)}>↓ Bajar</button><button type="button" disabled={operacion.ocupado} onClick={() => setQuitar(a.idActividad)}>Quitar actividad</button></div>
      {quitar === a.idActividad && <div role="group" aria-label={`Confirmar quitar ${a.titulo}`}><p>¿Quitar {a.titulo} de este itinerario?</p><button type="button" disabled={operacion.ocupado} onClick={() => setQuitar(null)}>Cancelar</button><button type="button" disabled={operacion.ocupado} onClick={() => { void operacion.ejecutar(() => itinerariosApi.quitarActividad(id, a.idActividad)); setQuitar(null) }}>Confirmar quitar</button></div>}
    </article></li>)}</ol>
    <AgregarActividadApi disabled={operacion.ocupado || actividades.length >= 50} usados={actividades.map(a => a.idRecurso)} agregar={idRecurso => void operacion.ejecutar(() => itinerariosApi.agregarActividad(id, { idRecurso }))} />
    <section className="plan-tarjeta"><h2>Ubicaciones del itinerario</h2><MapaRecorrido etiquetasVisita paradas={puntos.filter(p => p.valida).map(p => ({ latitud: p.actividad.latitud!, longitud: p.actividad.longitud!, nombre: p.actividad.titulo, etiqueta: p.etiqueta }))} /><ol>{puntos.map(p => <li key={p.actividad.idActividad}>{p.etiqueta} · {p.actividad.titulo} · {p.actividad.localidad || 'Localidad no disponible'}{!p.valida && ' · Ubicación no disponible'}</li>)}</ol></section>
    <ConsejosBiin cenote={incluyeCenote(actividades)} />
    <button type="submit" form="datos-viaje" className="plan-primario" disabled={operacion.ocupado}>Guardar datos del viaje</button>
    <button type="button" className="viaje-abrir" disabled={operacion.ocupado || generandoPdf} onClick={() => void descargarPdf()}>{generandoPdf ? 'Generando PDF…' : 'Descargar itinerario'}</button>
    {errorPdf && <p role="alert" className="plan-error">{errorPdf}</p>}
    {datosSinGuardar && <p role="status" className="plan-nota">Hay datos sin guardar. El PDF incluirá el nombre, las fechas, los horarios y las notas confirmados que se muestran en el itinerario.</p>}
    <p className="plan-nota">Se descargará un PDF del itinerario confirmado. Los horarios y la disponibilidad pueden cambiar.</p>
  </>
}
