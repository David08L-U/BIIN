import { Link } from 'react-router'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { listarRutasOperador } from '../../cupo/api'
export default function RutasOperadorPerfil() {
  const rutas = useConsultaApi('operador-rutas-perfil', listarRutasOperador)
  return <section className="perfil-tarjeta perfil-negocios" aria-labelledby="perfil-operador-titulo">
    <h2 id="perfil-operador-titulo">Mis rutas asignadas</h2>
    <p>Asigna combis a tus salidas y registra su salida, llegada y cupo.</p>
    {rutas.cargando && <p role="status">Cargando rutas…</p>}
    {rutas.error && <><p role="alert">{rutas.error}</p><button onClick={rutas.reintentar}>Reintentar rutas</button></>}
    <ul>{rutas.datos?.map(r => <li key={r.idRuta}><h3>{r.nombre}</h3><p>{r.codigo} · {r.activa ? 'Activa' : 'Inactiva'}</p></li>)}</ul>
    {!rutas.cargando && !rutas.error && !rutas.datos?.length && <p>Solicita al administrador las rutas de ida y regreso que vas a operar.</p>}
    <Link className="perfil-ver-ruta" to="/cupo">Gestionar mi operación</Link>
  </section>
}
