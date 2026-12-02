import { useSearchParams, Link } from 'react-router'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import { recorridosApi } from '../api'
import { leerModalidadEnlace, modalidadPredeterminada, modalidadesVisita } from '../../mi-viaje/plan/modalidadVisita'

export default function RecorridosDestino({ idLocalidad, idRuta }: { idLocalidad?: number; idRuta: number }) {
  const consulta = useConsultaApi(`recorridos-localidad:${idLocalidad}`, signal => idLocalidad ? recorridosApi.listar({ idLocalidadBase: idLocalidad }, signal) : Promise.resolve([]))
  const [params, setParams] = useSearchParams()
  const opciones = consulta.datos?.filter(r => r.idLocalidadBase === idLocalidad)
  const recorrido = opciones?.find(r => String(r.idRecorrido) === params.get('recorrido')) ?? opciones?.[0]
  const detalle = useConsultaApi(`recorrido-destacado:${recorrido?.idRecorrido}`, signal => recorrido ? recorridosApi.obtener(recorrido.idRecorrido, signal) : Promise.resolve(null))
  const destacados = detalle.datos?.idRecorrido === recorrido?.idRecorrido && detalle.datos?.idLocalidadBase === idLocalidad
    ? detalle.datos?.etapas.filter(e => e.disponible && e.tipo === 'lugar').slice(0, 3)
    : []
  const duracion = leerModalidadEnlace(params) ?? modalidadPredeterminada
  const cambiar = (campo: string, valor: string) => {
    const siguientes = new URLSearchParams(params)
    if (campo === 'duracion') siguientes.delete('tiempo')
    siguientes.set(campo, valor)
    setParams(siguientes, { replace: true })
  }
  return <div className="datos-publicados"><EstadoConsulta consulta={consulta} />
    {opciones?.length === 0 && <p role="status">Todavía no hay recorridos sugeridos publicados para este destino.</p>}
    {recorrido && <>
      <label className="selector-recorrido">Duración de la visita<select value={duracion} onChange={e => cambiar('duracion', e.target.value)}>
        {Object.entries(modalidadesVisita).map(([clave, regla]) => <option key={clave} value={clave}>{regla.etiqueta}</option>)}
      </select></label>
      {opciones && opciones.length > 1 && <label className="selector-recorrido">Recorrido<select value={recorrido.idRecorrido} onChange={e => cambiar('recorrido', e.target.value)}>
        {opciones.map(r => <option key={r.idRecorrido} value={r.idRecorrido}>{r.titulo}</option>)}
      </select></label>}
      {!!destacados?.length && <section className="destino-destacados"><h3>Lugares destacados</h3><ul>{destacados.map(e => <li key={e.orden}>{e.titulo}</li>)}</ul></section>}
      <div className="destino-acciones-itinerario">
        <Link className="destino-accion-principal" to={`/rutas/${idRuta}/itinerario?recorrido=${recorrido.idRecorrido}&duracion=${duracion}`}><span aria-hidden="true" className="biin-icon">calendar_month</span>Generar itinerario recomendado</Link>
        <Link className="destino-accion-secundaria" to={`/rutas/${idRuta}/personalizar?recorrido=${recorrido.idRecorrido}&duracion=${duracion}`}><span aria-hidden="true" className="biin-icon">tune</span>Personalizar mi itinerario</Link>
      </div>
    </>}
  </div>
}
