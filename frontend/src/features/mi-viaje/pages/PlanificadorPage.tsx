import Volver from '../../../components/ui/Volver'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { BotonGuardarOffline } from '../../../offline'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import MapaRecorrido from '../../../maps/MapaRecorrido'
import { fechaHora } from '../../../utils/formatoDatos'
import { useAuth } from '../../auth/useAuth'
import type { RecorridoDetalle, RecorridoResumen } from '../../recorridos/types'
import { useContextoPlanApi } from '../hooks/useContextoPlanApi'
import { useGuardarPlanApi } from '../hooks/useGuardarPlanApi'
import { configuracionInicial, parametrosPlanApi, validarPlanApi } from '../plan/planApi'
import FormularioPlanApi from '../components/FormularioPlanApi'
import EtapasRecorridoApi from '../components/EtapasRecorridoApi'
import ConsejosBiin from '../components/ConsejosBiin'
import { incluyeCenote } from '../plan/consejos'
import ModosPlan from '../components/ModosPlan'
import { cabeVentana, leerModalidad, leerModalidadEnlace, modalidadPredeterminada, modalidadesVisita, proyectarVisita, sumarDias } from '../plan/modalidadVisita'
import { duracionPlan } from '../plan/duracion'
import { itinerariosApi } from '../api'
import '../../../styles/planificador.css'

/** Una misma pantalla de itinerario/personalización para cualquier destino de la API. RF09 / CU-13. */
export default function PlanificadorPage({ modo }: { modo: 'recomendado' | 'personalizado' }) {
  const { id, idRecorrido } = useParams()
  const [params] = useSearchParams()
  const { usuario } = useAuth()
  const consulta = useContextoPlanApi(id, idRecorrido, params.get('recorrido'))
  const contexto = consulta.datos
  if (!contexto?.recorrido) return <section className="plan"><h1>Planifica tu visita</h1><EstadoConsulta consulta={consulta} />{contexto && <p role="status">No hay recorridos publicados para este destino.</p>}<Volver to="/rutas" nombre="Volver al catálogo de rutas" /></section>
  const base = contexto.ruta ? `/rutas/${contexto.ruta.idRuta}` : `/recorridos/${contexto.recorrido.idRecorrido}`
  return <PlanificadorContenido key={`${base}:${contexto.recorrido.idRecorrido}:${modo}:${usuario?.idUsuario ?? 'visitante'}`} recorrido={contexto.recorrido} opciones={contexto.opciones} base={base} idRuta={contexto.ruta?.idRuta} modo={modo} />
}

function PlanificadorContenido({ recorrido, opciones, base, idRuta, modo }: { recorrido: RecorridoDetalle; opciones: RecorridoResumen[]; base: string; idRuta?: number; modo: 'recomendado' | 'personalizado' }) {
  const [params, setParams] = useSearchParams()
  const modalidad = leerModalidadEnlace(params) ??
    (!params.has('duracion') && !params.has('inicio') ? modalidadPredeterminada : undefined)
  const regla = modalidad ? modalidadesVisita[modalidad] : undefined
  const [config, setConfig] = useState(() => {
    const inicial = configuracionInicial(params, recorrido.titulo, regla?.minutos)
    return regla ? { ...inicial, fin: sumarDias(inicial.inicio, regla.dias - 1) } : inicial
  })
  const disponibles = [...recorrido.etapas].sort((a, b) => a.orden - b.orden).filter(e => e.disponible).map(e => e.orden)
  const [seleccion, setSeleccion] = useState<number[]>(() => params.has('seleccion') ? [...new Set((params.get('seleccion') ?? '').split(',').map(Number))].filter(id => disponibles.includes(id)) : disponibles)
  const [errores, setErrores] = useState<string[]>([])
  const [borradorGenerado, setBorradorGenerado] = useState<string>()
  const resultadoRef = useRef<HTMLElement>(null)
  useEffect(() => { if (borradorGenerado) resultadoRef.current?.focus() }, [borradorGenerado])
  const personalizado = modo === 'personalizado'
  const { usuario, cargando } = useAuth()
  const navegar = useNavigate()
  const location = useLocation()
  const guardado = useGuardarPlanApi()
  const capacidad = useConsultaApi(`guardar-por-jornadas:${!!modalidad}`, signal => modalidad ? itinerariosApi.capacidadPorJornadas(signal) : Promise.resolve(null))
  const admiteGuardado = capacidad.datos?.version === 1
  const elegidas = personalizado ? seleccion : disponibles
  const bloqueado = guardado.guardando || guardado.parcial !== null || guardado.incierto
  const etapas = elegidas.map(orden => recorrido.etapas.find(e => e.orden === orden)!)
  const claveBorrador = `${modalidad}:${parametrosPlanApi(config, elegidas)}`
  const proyeccion = modalidad && borradorGenerado === claveBorrador
    ? proyectarVisita(modalidad, config.inicio, config.horaInicio, etapas)
    : null
  function sincronizar(siguiente = config, ids = seleccion) {
    const nuevos = parametrosPlanApi(siguiente, ids)
    if (modalidad) nuevos.set('duracion', modalidad)
    if (params.has('recorrido')) nuevos.set('recorrido', String(recorrido.idRecorrido))
    setParams(nuevos, { replace: true })
  }
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const guardarFijo = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'guardar'
    const mensajes = validarPlanApi(config)
    if (!mensajes.length && regla && !cabeVentana(config.horaInicio, regla.minutos)) {
      mensajes.push('Elige una hora que permita terminar la jornada antes de la medianoche en Yucatán.')
    }
    if (!elegidas.length) mensajes.push('Elige al menos una actividad disponible.')
    if (elegidas.length > 50) mensajes.push('Un itinerario puede tener como máximo 50 actividades.')
    setErrores(mensajes)
    if (mensajes.length || bloqueado) {
      setBorradorGenerado(undefined)
      return
    }
    if (modalidad && !guardarFijo) {
      sincronizar()
      setBorradorGenerado(claveBorrador)
      return
    }
    if (modalidad && (!admiteGuardado || !proyeccion || proyeccion.conflictos.length > 0)) return
    if (cargando) return
    if (!usuario) { navegar('/login', { state: { desde: `${location.pathname}${query}` } }); return }
    const resultado = await guardado.guardar(recorrido, config, elegidas, personalizado, modalidad ? { modalidad, idRuta } : undefined)
    if (resultado) navegar(`/mi-viaje/${resultado.idItinerario}`, { replace: true })
  }
  const parametrosModo = parametrosPlanApi(config, seleccion)
  if (modalidad) parametrosModo.set('duracion', modalidad)
  if (params.has('recorrido')) parametrosModo.set('recorrido', String(recorrido.idRecorrido))
  const query = `?${parametrosModo}`
  return <article className="plan plan-itinerario" aria-labelledby="plan-titulo">
    <header className="plan-cabecera"><Volver to={base.startsWith('/rutas/') ? { pathname: base, search: `?${new URLSearchParams({ recorrido: String(recorrido.idRecorrido), ...(modalidad ? { duracion: modalidad } : {}) })}` } : '/recorridos'} nombre="Volver al destino" /><div className="plan-titulo"><p className="plan-ceja">{recorrido.localidadBase}</p><h1 id="plan-titulo">{personalizado ? 'Personalizar itinerario' : 'Tu itinerario recomendado'}</h1></div></header>
    <ModosPlan disabled={bloqueado} modo={modo} recomendado={`${base}/itinerario${query}`} personalizado={`${base}/personalizar${query}`} />
    {opciones.length > 1 && <label className="selector-recorrido">Recorrido sugerido
      <select disabled={bloqueado} value={recorrido.idRecorrido} onChange={e => {
        const nuevos = new URLSearchParams(parametrosModo)
        nuevos.set('recorrido', e.target.value)
        nuevos.delete('seleccion')
        setParams(nuevos, { replace: true })
      }}>
        {opciones.map(r => <option key={r.idRecorrido} value={r.idRecorrido}>{r.titulo}</option>)}
      </select>
    </label>}
    <h2>{recorrido.titulo}</h2><p>{recorrido.descripcion}</p><p className="plan-nota">Información publicada · Actualizada: {fechaHora(recorrido.actualizadoEn)}</p>
    <form onSubmit={e => void guardar(e)} noValidate>
      <div className="plan-distribucion">
      <FormularioPlanApi config={config} fechaFinalFija={!!modalidad} disabled={bloqueado} cambiar={c => {
        const siguiente = regla ? { ...c, fin: sumarDias(c.inicio, regla.dias - 1) } : c
        setConfig(siguiente); setErrores([]); setBorradorGenerado(undefined); sincronizar(siguiente)
      }}>
        <label>Duración de la visita<select value={modalidad ?? ''} onChange={e => {
          const siguiente = leerModalidad(e.target.value)
          const actualizada = { ...config, fin: siguiente ? sumarDias(config.inicio, modalidadesVisita[siguiente].dias - 1) : config.inicio }
          const nuevos = parametrosPlanApi(actualizada, seleccion)
          if (params.has('recorrido')) nuevos.set('recorrido', String(recorrido.idRecorrido))
          if (siguiente) nuevos.set('duracion', siguiente)
          setConfig(actualizada)
          setErrores([])
          setBorradorGenerado(undefined)
          setParams(nuevos, { replace: true })
        }}>
          <option value="">Sin duración fija</option>
          {Object.entries(modalidadesVisita).map(([clave, valor]) => <option key={clave} value={clave}>{valor.etiqueta}</option>)}
        </select></label>
        <p>Tiempo disponible {regla ? `${regla.minutos / 60} horas${regla.dias === 2 ? ' por jornada · 2 jornadas consecutivas' : ''}` : 'sin límite fijo por jornada'}</p>
      </FormularioPlanApi>
      <EtapasRecorridoApi etapas={recorrido.etapas} seleccion={seleccion} personalizado={personalizado} disabled={bloqueado} cambiar={ids => { setSeleccion(ids); setErrores([]); sincronizar(config, ids) }} />
      </div>
      <section className="plan-tarjeta"><h2>Resumen de tu visita</h2><p>{elegidas.length} actividades seleccionadas</p><p>{duracionPlan(etapas.reduce((total, etapa) => total + (etapa.duracionSugeridaMin ?? 0), 0))} de visitas con duración publicada; no incluye traslados.</p>{etapas.some(etapa => etapa.duracionSugeridaMin === null) && <p>Hay actividades con duración sin confirmar.</p>}<p>{modalidad ? 'La vista previa no reserva transporte ni comprueba aperturas.' : personalizado ? 'Podrás editar los horarios después de guardar.' : 'Al guardar, el servidor asignará horarios y traslados estimados. Una actividad sin duración publicada usará la estimación de 60 minutos del planificador.'} Confirma aperturas, transporte y costos antes de viajar.</p></section>
      {regla && proyeccion && <section className="plan-tarjeta plan-resultado" tabIndex={-1} ref={resultadoRef} aria-labelledby="resultado-plan-titulo">
        <h2 id="resultado-plan-titulo">Vista previa del itinerario</h2>
        <p>Hora de Yucatán. Las visitas se calculan con duraciones publicadas y traslados locales estimados. Los eventos muestran su horario publicado cuando está disponible.</p>
        {proyeccion.jornadas.map((jornada, dia) => <div key={jornada.fecha}>
          <h3>Jornada {dia + 1} · {jornada.fecha}</h3>
          <p>{duracionPlan(jornada.minutos)} desde el inicio de la jornada.</p>
          {jornada.etapas.length > 0 && <ol>{jornada.etapas.map((etapa, indice) => {
            const horario = jornada.horarios[indice]
            return <li key={etapa.orden}><strong>{horario.inicio}–{horario.fin}</strong> · {etapa.titulo}
              {horario.publicado && <small> · Horario publicado</small>}
              {horario.traslado !== null && horario.traslado > 0 && <small> · Traslado estimado: {horario.traslado} min</small>}
            </li>
          })}</ol>}
          {jornada.etapas.length === 0 && <p>Sin actividades asignadas a esta jornada.</p>}
        </div>)}
        {proyeccion.conflictos.length > 0 && <ul role="alert">{proyeccion.conflictos.map(conflicto => <li key={conflicto}>{conflicto}</li>)}</ul>}
        {idRuta && modalidad === 'fin-de-semana' && <p>Si viajas en van, consulta una llegada para la primera jornada y un regreso al final de la segunda.</p>}
        {capacidad.cargando && <p role="status">Consultando si la API admite guardar la estancia.</p>}
        {!capacidad.cargando && !admiteGuardado && <p role="status">Guardar esta modalidad requiere una actualización de la API que respete la duración y las jornadas.</p>}
      </section>}
      {!!errores.length && <div role="alert" className="plan-error">{errores.map(error => <p key={error}>{error}</p>)}</div>}
      {guardado.error && <p role="alert" className="plan-error">{guardado.error}</p>}
      {guardado.parcial !== null && <Link to={`/mi-viaje/${guardado.parcial}`}>Abrir itinerario parcialmente guardado</Link>}
      {!modalidad && !usuario && <p>Para guardar en tu cuenta, inicia sesión. Conservaremos la configuración de esta visita.</p>}
      <section className="plan-mapa plan-tarjeta"><h2>Ubicaciones de la visita</h2><MapaRecorrido paradas={etapas.flatMap(e => e.latitud !== null && e.longitud !== null ? [{ latitud: e.latitud, longitud: e.longitud, nombre: e.titulo }] : [])} /></section>
      <ConsejosBiin cenote={incluyeCenote(etapas)} />
      {modalidad && <button type="submit" className="plan-primario" disabled={bloqueado}>{personalizado ? 'Generar mi itinerario personalizado' : 'Generar itinerario recomendado'}</button>}
      {modalidad && admiteGuardado && proyeccion && !proyeccion.conflictos.length && <button type="submit" value="guardar" className="plan-primario" disabled={bloqueado || cargando}>{guardado.guardando ? 'Guardando…' : usuario ? 'Guardar itinerario en mi cuenta' : 'Iniciar sesión para guardar'}</button>}
      {!modalidad && <button type="submit" className="plan-primario" disabled={bloqueado || cargando || !elegidas.length}>{guardado.guardando ? 'Guardando…' : usuario ? 'Guardar itinerario en mi cuenta' : 'Iniciar sesión para guardar'}</button>}
    </form>
    <BotonGuardarOffline coleccion="recorridos" id={recorrido.idRecorrido} titulo={recorrido.titulo} datos={recorrido} actualizadoEn={recorrido.actualizadoEn} />
    <Link to="/mi-viaje">Ver mis itinerarios</Link>
  </article>
}
