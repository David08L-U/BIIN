import Volver from '../../../components/ui/Volver'
import { Link, useParams } from 'react-router'
import EstadoConsulta from '../../../components/ui/EstadoConsulta'
import DetalleRutaPublicada from '../components/DetalleRutaPublicada'
import { useDetalleRutaApi } from '../hooks/useDetalleRutaApi'

/** RF03: el identificador determina la consulta, nunca una página por pueblo. */
export default function DetalleRutaPage() {
  const { id = '' } = useParams()
  const consulta = useDetalleRutaApi(id)
  if (!consulta.datos?.ruta) return <section className="plan"><h1>Detalle de ruta</h1><EstadoConsulta consulta={consulta} />
    {consulta.datos?.coincidencias.length ? <><p>Elige la ruta de transporte:</p><ul>{consulta.datos.coincidencias.map(r => <li key={r.idRuta}><Link to={`/rutas/${r.idRuta}`}>{r.titulo} · {r.origen} → {r.destino}</Link></li>)}</ul></> : null}<Volver to="/rutas" nombre="Volver al catálogo de rutas" />
  </section>
  return <DetalleRutaPublicada key={consulta.datos.ruta.idRuta} ruta={consulta.datos.ruta} origenOffline={consulta.datos.origenOffline} />
}
