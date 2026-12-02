import { useSearchParams, Link } from 'react-router'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import { listarRecorridosDeLocalidad, recorridosApi } from '../api'
import { leerModalidadEnlace, modalidadPredeterminada, modalidadesVisita } from '../../mi-viaje/plan/modalidadVisita'

const iconosEtapa = { lugar: 'pin_drop', negocio: 'storefront', evento: 'event_note', ruta: 'directions_bus' }

export default function RecorridosDestino({ idLocalidad, idRuta, nombre }: { idLocalidad: number; idRuta: number; nombre: string }) {
  const consulta = useConsultaApi(`recorridos-localidad:${idLocalidad}`, signal => listarRecorridosDeLocalidad(idLocalidad, signal))
  const [params, setParams] = useSearchParams()
  const opciones = consulta.datos
  const recorrido = opciones?.find(r => String(r.idRecorrido) === params.get('recorrido')) ?? opciones?.[0]
  const idRecorrido = recorrido?.idRecorrido
  const { datos: detalle } = useConsultaApi(`recorrido-destacado:${idLocalidad}:${idRecorrido}`, signal => idRecorrido ? recorridosApi.obtener(idRecorrido, signal) : Promise.resolve(null))
  const destacados = detalle && detalle.idLocalidadBase === idLocalidad && detalle.idRecorrido === idRecorrido
    ? detalle.etapas.filter(etapa => etapa.disponible).sort((a, b) => a.orden - b.orden).slice(0, 4)
    : []
  const duracion = leerModalidadEnlace(params) ?? modalidadPredeterminada
  const cambiar = (campo: string, valor: string) => {
    const siguientes = new URLSearchParams(params)
    if (campo === 'duracion') siguientes.delete('tiempo')
    siguientes.set(campo, valor)
    setParams(siguientes, { replace: true })
  }
  return <div className="datos-publicados">
    <fieldset className="destino-estancias">
      <legend>Tiempo de estancia</legend>
      <div>
        {Object.entries(modalidadesVisita).map(([clave, regla]) => {
          const [titulo, tiempo] = regla.etiqueta.split(' · ')
          return <label key={clave}>
            <input type="radio" name="estancia" value={clave} checked={duracion === clave} onChange={() => cambiar('duracion', clave)} />
            <span><strong>{titulo}</strong><small>{tiempo}</small></span>
          </label>
        })}
      </div>
    </fieldset>
    <EstadoConsulta consulta={consulta} />
    {opciones?.length === 0 && <p role="status">Todavía no hay recorridos sugeridos publicados para este destino.</p>}
    {recorrido && <>
      {opciones && opciones.length > 1 && <label className="selector-recorrido">Recorrido<select value={recorrido.idRecorrido} onChange={e => cambiar('recorrido', e.target.value)}>
        {opciones.map(r => <option key={r.idRecorrido} value={r.idRecorrido}>{r.titulo}</option>)}
      </select></label>}
      {destacados.length > 0 && <section className="destino-destacados">
        <h3>Lugares destacados</h3>
        <ul>{destacados.map(etapa => <li key={etapa.orden}>
          <span className="biin-icon" aria-hidden="true">{iconosEtapa[etapa.tipo]}</span>{etapa.titulo}
        </li>)}</ul>
      </section>}
      <div className="destino-acciones-itinerario">
        <Link className="destino-accion-principal" to={`/rutas/${idRuta}/itinerario?recorrido=${recorrido.idRecorrido}&duracion=${duracion}`}><span aria-hidden="true" className="biin-icon">calendar_month</span>Itinerario recomendado en {nombre}</Link>
        <Link className="destino-accion-secundaria" to={`/rutas/${idRuta}/personalizar?recorrido=${recorrido.idRecorrido}&duracion=${duracion}`}><span aria-hidden="true" className="biin-icon">tune</span>Personalizar mi itinerario</Link>
      </div>
    </>}
  </div>
}
