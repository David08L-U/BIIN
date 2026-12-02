import { useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import { idPositivo } from '../../../utils/consultaApi'
import MapaRecorrido from '../../../maps/MapaRecorrido'
import {
  BotonGuardarOffline,
  formatearFechaActualizacionOffline,
  guardarItinerarioOffline,
  obtenerItinerarioOffline,
} from '../../../offline'
import { ApiError } from '../../../services/api'
import { itinerariosApi, type ItinerarioDetalleDto } from '../api'
import { useOperacionItinerarioApi } from '../hooks/useOperacionItinerarioApi'
import FormularioPlanApi from '../components/FormularioPlanApi'
import ActividadEditableApi from '../components/ActividadEditableApi'
import AgregarActividadApi from '../components/AgregarActividadApi'
import { configuracionInicial, datosCrearPlan, validarPlanApi } from '../plan/planApi'
import { fechaHora } from '../../../utils/formatoDatos'
import '../../../styles/planificador.css'

interface ItinerarioCargado {
  itinerario: ItinerarioDetalleDto
  origenOffline: { guardadoEn: string; actualizadoEn: string } | null
}

async function obtenerItinerarioConRespaldoOffline(
  id: number,
  signal?: AbortSignal,
): Promise<ItinerarioCargado> {
  try {
    const detalle = await itinerariosApi.obtener(id, signal)
    void guardarItinerarioOffline(id, detalle.nombre, detalle, detalle.fechaCreacion).catch(() => {})
    return { itinerario: detalle, origenOffline: null }
  } catch (error) {
    if (error instanceof ApiError && error.estado === 0) {
      const respaldo = await obtenerItinerarioOffline<ItinerarioDetalleDto>(id)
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
    return obtenerItinerarioConRespaldoOffline(id, signal)
  })
  return (
    <section className="plan plan-itinerario">
      <Link to="/mi-viaje">← Mis itinerarios</Link>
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

function escaparHtml(valor: string) {
  return valor
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function generarHtmlItinerario(itinerario: ItinerarioDetalleDto) {
  const actividades = [...itinerario.actividades].sort((a, b) => a.orden - b.orden)
  const presupuesto = itinerario.presupuestoEstimado != null
    ? `$${itinerario.presupuestoEstimado.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`
    : 'Sin definir'
  const filas = actividades.map((a, idx) => {
    const tipo = ETIQUETAS_TIPO_ACTIVIDAD[a.tipo] ?? a.tipo
    const horario = a.inicioPrevisto
      ? `${fechaHora(a.inicioPrevisto)}${a.finPrevisto ? ` → ${fechaHora(a.finPrevisto)}` : ''}`
      : 'Horario por definir'
    const traslado = a.trasladoDesdeAnterior
      ? `<p class="meta">Traslado estimado: ${a.trasladoDesdeAnterior.minutosEstimados < 1 ? 'Menos de 1 min' : `${a.trasladoDesdeAnterior.minutosEstimados} min`} · ${a.trasladoDesdeAnterior.distanciaKm.toFixed(1)} km</p>`
      : ''
    const notas = a.notas ? `<p><strong>Notas:</strong> ${escaparHtml(a.notas)}</p>` : ''
    return `<li class="card"><h3>${idx + 1}. ${escaparHtml(a.titulo)}</h3><p class="meta">${escaparHtml(tipo)}${a.localidad ? ` · ${escaparHtml(a.localidad)}` : ''}</p><p><strong>Horario (Yucatán):</strong> ${escaparHtml(horario)}</p>${traslado}${notas}</li>`
  }).join('')
  const avisos = itinerario.advertencias.length
    ? `<section class="avisos"><h2>Avisos del itinerario</h2><ul>${itinerario.advertencias.map(a => `<li>${escaparHtml(a.mensaje)}</li>`).join('')}</ul></section>`
    : ''
  return `<!doctype html><html lang="es"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escaparHtml(itinerario.nombre)} — BIIN Yucatán</title><style>body{font-family:system-ui,-apple-system,sans-serif;color:#352219;background:#fafaf8;margin:0;padding:24px;line-height:1.5}main{max-width:760px;margin:0 auto}h1{margin:0 0 6px}h2{margin:24px 0 12px;font-size:18px}.meta{color:#66554b;font-size:14px;margin:4px 0}.acciones{margin:16px 0}button{background:#352219;color:#fff;border:0;border-radius:8px;padding:10px 16px;font:inherit;font-weight:700;cursor:pointer}ol{list-style:none;padding:0;display:grid;gap:12px}.card{background:#fff;border:1px solid #e8ddd2;border-radius:12px;padding:16px}.card h3{margin:0 0 6px}.avisos{background:#fff0ed;border:1px solid #f7e4da;border-radius:12px;padding:14px;margin:16px 0}@media print{.acciones{display:none}body{background:#fff;padding:0}}</style></head><body><main><p class="meta">BIIN Yucatán · Resumen de itinerario</p><h1>${escaparHtml(itinerario.nombre)}</h1><p class="meta">${escaparHtml(fechaCalendario(itinerario.inicio))} → ${escaparHtml(fechaCalendario(itinerario.fin))} · Presupuesto estimado: ${escaparHtml(presupuesto)}</p><p class="meta">Generado el ${escaparHtml(fechaHora(new Date().toISOString()))} (hora de Yucatán). Los horarios y el cupo pueden cambiar.</p><div class="acciones"><button type="button" onclick="window.print()">Imprimir / Guardar como PDF</button></div>${avisos}<h2>Actividades (${actividades.length})</h2><ol>${filas || '<li class="card">Este itinerario aún no tiene actividades.</li>'}</ol></main></body></html>`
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
  const [params, setParams] = useSearchParams()
  const [config, setConfig] = useState(() => configuracionInicial(new URLSearchParams({ nombre: inicial.nombre, inicio: inicial.inicio, fin: inicial.fin, presupuesto: inicial.presupuestoEstimado?.toString() ?? '', ...(params.has('tiempo') ? { tiempo: params.get('tiempo')! } : {}) }), inicial.nombre))
  const [errores, setErrores] = useState<string[]>([])
  const [quitar, setQuitar] = useState<number | null>(null)
  const actualizarConCache = (nuevo: ItinerarioDetalleDto) => {
    setItinerario(nuevo)
    void guardarItinerarioOffline(nuevo.idItinerario, nuevo.nombre, nuevo, nuevo.fechaCreacion).catch(() => {})
  }
  const operacion = useOperacionItinerarioApi(actualizarConCache)
  const actividades = [...itinerario.actividades].sort((a, b) => a.orden - b.orden)
  const id = itinerario.idItinerario
  function guardar(e: FormEvent) {
    e.preventDefault(); const mensajes = validarPlanApi(config); setErrores(mensajes)
    if (!mensajes.length) void operacion.ejecutar(() => itinerariosApi.actualizar(id, datosCrearPlan(config)))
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
    <form onSubmit={guardar} noValidate><FormularioPlanApi config={config} cambiar={c => { setConfig(c); const nuevos = new URLSearchParams(params); if (c.tiempo) nuevos.set('tiempo', c.tiempo); setParams(nuevos, { replace: true }) }} personalizado guardado disabled={operacion.ocupado} /><button type="submit" className="plan-primario" disabled={operacion.ocupado}>Guardar datos del viaje</button></form>
    {!!errores.length && <div role="alert">{errores.map(e => <p key={e}>{e}</p>)}</div>}
    {operacion.error && <div role="alert" className="plan-error"><p>{operacion.error}</p>{operacion.incierto && <button type="button" onClick={recargar}>Recargar itinerario</button>}</div>}
    {operacion.ocupado && !operacion.incierto && <p role="status">Guardando cambio…</p>}
    {!!itinerario.advertencias.length && <section className="plan-tarjeta" aria-labelledby="advertencias-plan"><h2 id="advertencias-plan">Avisos del itinerario</h2><ul>{itinerario.advertencias.map((a, i) => <li key={`${a.tipo}:${i}`}>{a.mensaje}</li>)}</ul></section>}
    <h2>Actividades del itinerario</h2>{!actividades.length && <p role="status">Este itinerario aún no tiene actividades.</p>}
    <ol className="plan-linea">{actividades.map((a, i) => <li key={a.idActividad}><span className="plan-orden">{i + 1}</span><article className="plan-paso plan-tarjeta"><h3>{a.titulo}</h3><p className="explorar-meta">{ETIQUETAS_TIPO_ACTIVIDAD[a.tipo] ?? a.tipo}{a.localidad ? ` · ${a.localidad}` : ''}</p>{!a.disponible && <p role="status">Este contenido ya no está disponible.</p>}
      {a.trasladoDesdeAnterior && (
        <p>
          Traslado estimado:{' '}
          {a.trasladoDesdeAnterior.minutosEstimados < 1
            ? 'Menos de 1 min'
            : `${a.trasladoDesdeAnterior.minutosEstimados} min`}{' '}
          · {a.trasladoDesdeAnterior.distanciaKm.toFixed(1)} km. Confirma el transporte.
        </p>
      )}
      <ActividadEditableApi key={`${a.idActividad}:${a.inicioPrevisto}:${a.finPrevisto}:${a.notas}`} actividad={a} disabled={operacion.ocupado} guardar={datos => void operacion.ejecutar(() => itinerariosApi.actualizarActividad(id, a.idActividad, datos))} />
      <div className="plan-acciones"><button type="button" aria-label={`Subir ${a.titulo}`} disabled={operacion.ocupado || i === 0} onClick={() => mover(i, -1)}>↑ Subir</button><button type="button" aria-label={`Bajar ${a.titulo}`} disabled={operacion.ocupado || i === actividades.length - 1} onClick={() => mover(i, 1)}>↓ Bajar</button><button type="button" disabled={operacion.ocupado} onClick={() => setQuitar(a.idActividad)}>Quitar actividad</button></div>
      {quitar === a.idActividad && <div role="group" aria-label={`Confirmar quitar ${a.titulo}`}><p>¿Quitar {a.titulo} de este itinerario?</p><button type="button" disabled={operacion.ocupado} onClick={() => setQuitar(null)}>Cancelar</button><button type="button" disabled={operacion.ocupado} onClick={() => { void operacion.ejecutar(() => itinerariosApi.quitarActividad(id, a.idActividad)); setQuitar(null) }}>Confirmar quitar</button></div>}
    </article></li>)}</ol>
    <AgregarActividadApi disabled={operacion.ocupado || actividades.length >= 50} usados={actividades.map(a => a.idRecurso)} agregar={idRecurso => void operacion.ejecutar(() => itinerariosApi.agregarActividad(id, { idRecurso }))} />
    <section className="plan-tarjeta"><h2>Ubicaciones del itinerario</h2><MapaRecorrido paradas={actividades.flatMap(a => a.latitud !== null && a.longitud !== null ? [{ latitud: a.latitud, longitud: a.longitud, nombre: a.titulo }] : [])} /></section>
    <button type="button" className="viaje-abrir" disabled={operacion.ocupado} onClick={() => {
      const html = generarHtmlItinerario(itinerario)
      const archivo = new Blob([html], { type: 'text/html;charset=utf-8' })
      const url = URL.createObjectURL(archivo)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = `BIIN-itinerario-${id}.html`
      enlace.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }}>Descargar itinerario</button><p className="plan-nota">Descarga un resumen legible listo para consultar sin conexión o imprimir como PDF. Los horarios y el cupo pueden cambiar.</p>
  </>
}
