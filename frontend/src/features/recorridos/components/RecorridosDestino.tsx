import { useSearchParams, Link } from 'react-router'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import { listarRecorridosDeLocalidad, recorridosApi } from '../api'
import { leerModalidadEnlace, modalidadPredeterminada, modalidadesVisita } from '../../mi-viaje/plan/modalidadVisita'

const iconosEtapa = { lugar: 'pin_drop', negocio: 'storefront', evento: 'event_note', ruta: 'directions_bus' }

function AccionEstancia({ texto, clase, destino, motivo }: { texto: string; clase: string; destino?: string; motivo?: string }) {
  const contenido = <>
    <span>{texto}</span>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  </>
  return destino ? <Link className={clase} to={destino}>{contenido}</Link> :
    <button className={clase} type="button" disabled aria-describedby={motivo}>{contenido}</button>
}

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
  const borrador = recorrido ? `?recorrido=${recorrido.idRecorrido}&duracion=${duracion}` : undefined
  const motivo = opciones?.length === 0 ? `sin-recorridos-${idRuta}` : undefined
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
    {motivo && <p id={motivo} role="status">Todavía no hay recorridos sugeridos publicados para este destino. El planificador necesita un recorrido publicado para recomendar o personalizar una visita.</p>}
    {recorrido && <>
      {opciones && opciones.length > 1 && <label className="selector-recorrido">Recorrido<select value={recorrido.idRecorrido} onChange={e => cambiar('recorrido', e.target.value)}>
        {opciones.map(r => <option key={r.idRecorrido} value={r.idRecorrido}>{r.titulo}</option>)}
      </select></label>}
      {destacados.length > 0 && <section className="destino-destacados">
        <h3>Lugares destacados</h3>
        <ul>{destacados.map(etapa => <li key={etapa.orden}>
          <span className="biin-icon notranslate" translate="no" aria-hidden="true">{iconosEtapa[etapa.tipo]}</span>{etapa.titulo}
        </li>)}</ul>
      </section>}
    </>}
    <div className="destino-acciones-itinerario">
      <AccionEstancia clase="destino-accion-principal" texto={`Itinerario recomendado en ${nombre}`} destino={borrador && `/rutas/${idRuta}/itinerario${borrador}`} motivo={motivo} />
      <AccionEstancia clase="destino-accion-secundaria" texto="Personalizar mi itinerario" destino={borrador && `/rutas/${idRuta}/personalizar${borrador}`} motivo={motivo} />
    </div>
  </div>
}
