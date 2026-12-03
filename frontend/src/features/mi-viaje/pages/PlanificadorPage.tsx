import Volver from '../../../components/ui/Volver'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { BotonGuardarOffline, formatearFechaActualizacionOffline, useEstadoConexion } from '../../../offline'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import NoEncontradoPage from '../../../components/layout/NoEncontradoPage'
import MapaRecorrido from '../../../maps/MapaRecorrido'
import { fechaHora } from '../../../utils/formatoDatos'
import { useAuth } from '../../auth/useAuth'
import { contenidosApi } from '../../explorar/api'
import { idPositivo } from '../../../utils/consultaApi'
import type { RecorridoDetalle, RecorridoResumen } from '../../recorridos/types'
import { useContextoPlanApi, type OrigenOfflineRecorrido } from '../hooks/useContextoPlanApi'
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
  const recorridoInvalido = idRecorrido !== undefined && idPositivo(idRecorrido) === null
  const nueva = id === undefined && idRecorrido === undefined
  const localidad = nueva ? idPositivo(params.get('localidad')) ?? undefined : undefined
  const consulta = useContextoPlanApi(
    recorridoInvalido ? undefined : id,
    recorridoInvalido ? undefined : idRecorrido,
    params.get('recorrido'),
    localidad,
  )
  const catalogo = useConsultaApi(`pueblos-plan:${nueva}`, signal => nueva ? contenidosApi.localidades('', signal) : Promise.resolve([]))
  if (recorridoInvalido) return <NoEncontradoPage />
  const contexto = consulta.datos
  if (!nueva && !contexto?.recorrido) return <section className="plan"><h1>Planifica tu visita</h1><EstadoConsulta consulta={consulta} />{contexto && <p role="status">No hay recorridos publicados para este destino.</p>}<Volver to="/rutas" nombre="Volver al catálogo de rutas" /></section>
  const recorrido = contexto?.recorrido ?? undefined
  const base = nueva ? '/recorridos' : contexto?.ruta ? `/rutas/${contexto.ruta.idRuta}` : `/recorridos/${recorrido?.idRecorrido}`
  return <PlanificadorContenido key={`${base}:${localidad}:${recorrido?.idRecorrido}:${modo}:${usuario?.idUsuario ?? 'visitante'}`}
    recorrido={recorrido} origenOffline={contexto?.origenOffline ?? null} opciones={contexto?.opciones ?? []} base={base} idRuta={contexto?.ruta?.idRuta} modo={modo} localidad={localidad}
    pueblos={nueva ? catalogo.datos ?? [] : undefined} estadoPueblos={nueva && <EstadoConsulta consulta={catalogo} />}
    estadoRecorrido={nueva && localidad && <><EstadoConsulta consulta={consulta} />{contexto && !recorrido && <p role="status">No hay recorridos publicados para este destino.</p>}</>} />
}

function PlanificadorContenido({ recorrido, origenOffline, opciones, base, idRuta, modo, localidad, pueblos, estadoPueblos, estadoRecorrido }: {
  recorrido?: RecorridoDetalle; origenOffline: OrigenOfflineRecorrido | null; opciones: RecorridoResumen[]; base: string; idRuta?: number; modo: 'recomendado' | 'personalizado'
  localidad?: number; pueblos?: { idLocalidad: number; nombre: string; municipio: string }[]; estadoPueblos: ReactNode; estadoRecorrido: ReactNode
}) {
  const { sinConexion } = useEstadoConexion()
  const soloLecturaOffline = Boolean(recorrido && (origenOffline || sinConexion))
  const [params, setParams] = useSearchParams()
  const modalidad = leerModalidadEnlace(params) ??
    (pueblos || (!params.has('duracion') && !params.has('inicio')) ? modalidadPredeterminada : undefined)
  const regla = modalidad ? modalidadesVisita[modalidad] : undefined
  const [config, setConfig] = useState(() => {
    const inicial = configuracionInicial(params, recorrido?.titulo ?? 'Mi visita', regla?.minutos)
    return regla ? { ...inicial, fin: sumarDias(inicial.inicio, regla.dias - 1) } : inicial
  })
  const etapasPublicadas = recorrido?.etapas ?? []
  const disponibles = [...etapasPublicadas].sort((a, b) => a.orden - b.orden).filter(e => e.disponible).map(e => e.orden)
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
  const consultaCapacidad = !!modalidad && !!recorrido && !soloLecturaOffline
  const capacidad = useConsultaApi(`guardar-por-jornadas:${consultaCapacidad}`, signal => consultaCapacidad ? itinerariosApi.capacidadPorJornadas(signal) : Promise.resolve(null))
  const admiteGuardado = capacidad.datos?.version === 1
  const elegidas = personalizado ? seleccion : disponibles
  const bloqueado = guardado.guardando || guardado.parcial !== null || guardado.incierto
  const etapas = elegidas.map(orden => etapasPublicadas.find(e => e.orden === orden)!)
  const claveBorrador = `${modalidad}:${parametrosPlanApi(config, elegidas)}`
  const modalidadEfectiva = modalidad ?? modalidadPredeterminada
  const proyeccion = soloLecturaOffline
    ? proyectarVisita(modalidadEfectiva, config.inicio, config.horaInicio, etapas)
    : modalidad && borradorGenerado === claveBorrador
      ? proyectarVisita(modalidad, config.inicio, config.horaInicio, etapas)
      : null
  function parametros(siguiente = config, ids = seleccion, estancia = modalidad) {
    const nuevos = parametrosPlanApi(siguiente, ids)
    if (estancia) nuevos.set('duracion', estancia)
    if (localidad) nuevos.set('localidad', String(localidad))
    if (recorrido && params.has('recorrido')) nuevos.set('recorrido', String(recorrido.idRecorrido))
    if (!recorrido) nuevos.delete('seleccion')
    return nuevos
  }
  function sincronizar(siguiente = config, ids = seleccion) { setParams(parametros(siguiente, ids), { replace: true }) }
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!recorrido) return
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
  const parametrosModo = parametros()
  const query = `?${parametrosModo}`
  return <article className="plan plan-itinerario" aria-labelledby="plan-titulo">
    <header className="plan-cabecera"><Volver to={idRuta && recorrido ? { pathname: base, search: `?${new URLSearchParams({ recorrido: String(recorrido.idRecorrido), ...(modalidad ? { duracion: modalidad } : {}) })}` } : pueblos ? '/mi-viaje' : '/recorridos'} nombre={pueblos ? 'Volver a Mi viaje' : 'Volver al destino'} /><div className="plan-titulo">{recorrido && <p className="plan-ceja">{recorrido.localidadBase}</p>}<h1 id="plan-titulo">{pueblos ? 'Configura tu visita' : personalizado ? 'Personalizar itinerario' : 'Tu itinerario recomendado'}</h1></div></header>
    <ModosPlan disabled={bloqueado} modo={modo} recomendado={`${pueblos ? base : base + '/itinerario'}${query}`} personalizado={`${base}/personalizar${query}`} />
    {recorrido && opciones.length > 1 && <label className="selector-recorrido">Recorrido sugerido
      <select disabled={bloqueado} value={recorrido.idRecorrido} onChange={e => {
        const nuevos = new URLSearchParams(parametrosModo)
        nuevos.set('recorrido', e.target.value)
        nuevos.delete('seleccion')
        setParams(nuevos, { replace: true })
      }}>
        {opciones.map(r => <option key={r.idRecorrido} value={r.idRecorrido}>{r.titulo}</option>)}
      </select>
    </label>}
    {!pueblos && recorrido && <><h2>{recorrido.titulo}</h2><p>{recorrido.descripcion}</p><p className="plan-nota">Información publicada · Actualizada: {fechaHora(recorrido.actualizadoEn)}</p></>}
    {soloLecturaOffline && recorrido && (
      <div className="offline-copia-aviso" role="status">
        <strong>Copia del recorrido sin conexión</strong>
        {origenOffline
          ? `Guardada el ${formatearFechaActualizacionOffline(origenOffline.guardadoEn)}. `
          : ''}
        Mostrando las paradas, tiempos estimados y recomendaciones sin necesidad de internet.
      </div>
    )}
    <form onSubmit={e => void guardar(e)} noValidate>
      {!soloLecturaOffline && (
      <div className={personalizado && recorrido ? 'plan-distribucion' : 'plan-distribucion plan-distribucion--formulario'}>
      <FormularioPlanApi config={config} leyenda={pueblos ? 'Datos de la visita' : undefined} fechaFinalFija={!!modalidad} disabled={bloqueado} cambiar={c => {
        const siguiente = regla ? { ...c, fin: sumarDias(c.inicio, regla.dias - 1) } : c
        setConfig(siguiente); setErrores([]); setBorradorGenerado(undefined); sincronizar(siguiente)
      }}>
        {pueblos && <label>Pueblo<select value={localidad ?? ''} onChange={e => {
          const nuevos = parametros()
          if (e.target.value) nuevos.set('localidad', e.target.value)
          else nuevos.delete('localidad')
          nuevos.delete('recorrido')
          nuevos.delete('seleccion')
          setParams(nuevos, { replace: true })
        }}>
          <option value="">Elige un pueblo</option>
          {localidad && !pueblos.some(p => p.idLocalidad === localidad) && <option value={localidad}>{recorrido?.localidadBase ?? 'Localidad seleccionada'}</option>}
          {pueblos.map(pueblo => <option key={pueblo.idLocalidad} value={pueblo.idLocalidad}>{pueblo.nombre}{pueblo.nombre !== pueblo.municipio ? ` · ${pueblo.municipio}` : ''}</option>)}
        </select></label>}
        {estadoPueblos}
        <label>Duración de la visita<select value={modalidad ?? ''} onChange={e => {
          const siguiente = leerModalidad(e.target.value)
          const actualizada = { ...config, fin: siguiente ? sumarDias(config.inicio, modalidadesVisita[siguiente].dias - 1) : config.inicio }
          const nuevos = parametros(actualizada, seleccion, siguiente)
          if (!siguiente) nuevos.delete('duracion')
          setConfig(actualizada)
          setErrores([])
          setBorradorGenerado(undefined)
          setParams(nuevos, { replace: true })
        }}>
          {!pueblos && <option value="">Sin duración fija</option>}
          {Object.entries(modalidadesVisita).map(([clave, valor]) => <option key={clave} value={clave}>{valor.etiqueta}</option>)}
        </select></label>
        <p>Tiempo disponible {regla ? `${regla.minutos / 60} horas${regla.dias === 2 ? ' por jornada · 2 jornadas consecutivas' : ''}` : 'sin límite fijo por jornada'}</p>
      </FormularioPlanApi>
      {personalizado && recorrido && <EtapasRecorridoApi etapas={etapasPublicadas} seleccion={seleccion} personalizado disabled={bloqueado} cambiar={ids => { setSeleccion(ids); setErrores([]); setBorradorGenerado(undefined); sincronizar(config, ids) }} />}
      </div>
      )}
      {estadoRecorrido}
      {recorrido && (personalizado || !modalidad || proyeccion) && <section className="plan-tarjeta"><h2>Resumen de tu visita</h2><p>{elegidas.length} actividades seleccionadas</p><p>{duracionPlan(etapas.reduce((total, etapa) => total + (etapa.duracionSugeridaMin ?? 0), 0))} de visitas con duración publicada.</p></section>}
      {(regla || soloLecturaOffline) && proyeccion && <section className="plan-tarjeta plan-resultado" tabIndex={-1} ref={resultadoRef} aria-labelledby="resultado-plan-titulo">
        <h2 id="resultado-plan-titulo">{soloLecturaOffline ? 'Paradas del recorrido guardado' : 'Vista previa del itinerario'}</h2>
        <p>Hora de Yucatán. Las visitas se calculan con duraciones publicadas y traslados locales estimados. Los eventos muestran su horario publicado cuando está disponible.</p>
        {proyeccion.jornadas.map((jornada, dia) => <div key={jornada.fecha}>
          <h3>Jornada {dia + 1} · {jornada.fecha}</h3>
          <p>{duracionPlan(jornada.minutos)} desde el inicio de la jornada.</p>
          {jornada.etapas.length > 0 && <ol>{jornada.etapas.map((etapa, indice) => {
            const horario = jornada.horarios[indice]
            return <li key={etapa.orden}><strong>{horario.inicio}–{horario.fin}</strong> · {etapa.titulo}
              {etapa.localidad && <small> · {etapa.localidad}</small>}
              {horario.publicado && <small> · Horario publicado</small>}
              {horario.traslado !== null && horario.traslado > 0 && <small> · Traslado estimado: {horario.traslado} min</small>}
              {soloLecturaOffline && etapa.descripcion && <p>{etapa.descripcion}</p>}
            </li>
          })}</ol>}
          {jornada.etapas.length === 0 && <p>Sin actividades asignadas a esta jornada.</p>}
        </div>)}
        {proyeccion.conflictos.length > 0 && <ul role="alert">{proyeccion.conflictos.map(conflicto => <li key={conflicto}>{conflicto}</li>)}</ul>}
        {idRuta && modalidad === 'fin-de-semana' && <p>Si viajas en van, consulta una llegada para la primera jornada y un regreso al final de la segunda.</p>}
        {!soloLecturaOffline && capacidad.cargando && <p role="status">Consultando si la API admite guardar la estancia.</p>}
        {!soloLecturaOffline && !capacidad.cargando && !admiteGuardado && <p role="status">Guardar esta modalidad requiere una actualización de la API que respete la duración y las jornadas.</p>}
      </section>}
      {!!errores.length && <div role="alert" className="plan-error">{errores.map(error => <p key={error}>{error}</p>)}</div>}
      {guardado.error && <p role="alert" className="plan-error">{guardado.error}</p>}
      {guardado.parcial !== null && <Link to={`/mi-viaje/${guardado.parcial}`}>Abrir itinerario parcialmente guardado</Link>}
      {!soloLecturaOffline && !modalidad && !usuario && <p>Para guardar en tu cuenta, inicia sesión. Conservaremos la configuración de esta visita.</p>}
      {recorrido && (proyeccion || !modalidad) && <>
        <section className="plan-mapa plan-tarjeta"><h2>Ubicaciones de la visita</h2><MapaRecorrido paradas={etapas.flatMap(e => e.latitud !== null && e.longitud !== null ? [{ latitud: e.latitud, longitud: e.longitud, nombre: e.titulo }] : [])} /></section>
        <ConsejosBiin cenote={incluyeCenote(etapas)} />
      </>}
      {!soloLecturaOffline && modalidad && <button type="submit" className="plan-primario" disabled={bloqueado || !recorrido}>{personalizado ? 'Generar mi itinerario personalizado' : 'Generar itinerario recomendado'}</button>}
      {!soloLecturaOffline && modalidad && admiteGuardado && proyeccion && !proyeccion.conflictos.length && <button type="submit" value="guardar" className="plan-primario" disabled={bloqueado || cargando}>{guardado.guardando ? 'Guardando…' : usuario ? 'Guardar itinerario en mi cuenta' : 'Iniciar sesión para guardar'}</button>}
      {!soloLecturaOffline && !modalidad && <button type="submit" className="plan-primario" disabled={bloqueado || cargando || !elegidas.length}>{guardado.guardando ? 'Guardando…' : usuario ? 'Guardar itinerario en mi cuenta' : 'Iniciar sesión para guardar'}</button>}
    </form>
    {recorrido && <BotonGuardarOffline coleccion="recorridos" id={recorrido.idRecorrido} titulo={recorrido.titulo} datos={recorrido} actualizadoEn={recorrido.actualizadoEn} />}
    <Link to="/mi-viaje">Ver mis itinerarios</Link>
  </article>
}
