import { Link } from 'react-router'
import type { RutaDetalle } from '../types'
import { moneda } from '../../../utils/formatoDatos'

export default function OpcionesRegreso({ ruta }: { ruta: RutaDetalle }) {
  return <section className="destino-tarjeta datos-publicados"><h2>Opciones de regreso</h2>
      {ruta.rutasRegreso.length ? <ul>{ruta.rutasRegreso.map(r => <li key={r.idRuta}><Link to={`/rutas/${r.idRuta}`}>{r.titulo}</Link><span>{r.origen} → {r.destino} · {moneda(r.tarifaAproximada)}</span></li>)}</ul> : <p>No hay rutas de regreso publicadas. Confirma el regreso con el operador.</p>}
    </section>
}
