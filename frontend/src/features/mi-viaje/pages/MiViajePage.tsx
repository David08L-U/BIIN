import { duracionPlan } from '../plan/duracion'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { leerItinerariosLocales } from '../storage/itinerariosLocales'
import { calcularPlan } from '../plan/itinerarioIzamal'
import { calcularPlanValladolid } from '../plan/itinerarioValladolid'
import { calcularPlanTekit } from '../plan/itinerarioTekit'
import { calcularPlanHomun } from '../plan/itinerarioHomun'
import { calcularPlanTicul } from '../plan/itinerarioTicul'

/** CU-09: el router conserva RutaProtegida; solo se lee la cuenta actual. */
export default function MiViajePage() {
  const { usuario } = useAuth()
  if (!usuario) return null
  const { itinerarios, error } = leerItinerariosLocales(usuario.idUsuario)
  return (
    <section className="pagina">
      <div className="biin-acceso">
        <div className="biin-shell">
          <h1 id="mis-viajes-titulo">Mis itinerarios</h1>
          <p>
            Guardados en este navegador para {usuario.nombre}.
            Sin sincronización con una cuenta en el servidor.
          </p>
          {error && (
            <p role="alert" className="mensaje-error">
              {error}
            </p>
          )}
          {!itinerarios.length && (
            <p role="status">Todavía no hay itinerarios guardados para esta cuenta en este navegador.</p>
          )}

          <ul>
            {itinerarios.map(item => {
              const plan =
                item.destino === 'ticul'
                  ? calcularPlanTicul(item.borrador).plan!
                  : item.destino === 'homun'
                    ? calcularPlanHomun(item.borrador).plan!
                    : item.destino === 'tekit'
                      ? calcularPlanTekit(item.borrador).plan!
                      : item.destino === 'valladolid'
                        ? calcularPlanValladolid(item.borrador).plan!
                        : calcularPlan(item.borrador).plan!

              return (
                <li key={item.id} className="tarjeta tarjeta-catalogo">
                  <h2>
                    {item.destino} · {item.borrador.modo}
                  </h2>
                  <p>
                    {item.borrador.configuracion.fecha} ·
                    {item.borrador.configuracion.horaInicio} ·
                    {plan.seleccion.length} lugares ·
                    {duracionPlan(plan.totalMinutos)}
                  </p>
                  <p>
                    Guardado en este navegador: {new Date(item.guardadoEn).toLocaleString()}
                  </p>
                  <Link
                    to={
                      item.destino === 'ticul'
                        ? '/rutas/ticul/itinerario'
                        : item.destino === 'homun'
                          ? '/rutas/homun/itinerario'
                          : item.destino === 'tekit'
                            ? '/rutas/tekit/itinerario'
                            : item.destino === 'valladolid'
                              ? '/rutas/valladolid/itinerario'
                              : '/rutas/izamal/itinerario'
                    }
                    className="boton boton--secundario"
                  >
                    Abrir itinerario de {item.destino}
                  </Link>
                </li>
              )
            })}
          </ul>

          <Link
            to="/rutas/izamal"
            className="boton boton--primario"
          >
            Preparar otro itinerario en Izamal
          </Link>
          <Link
            to="/rutas/valladolid"
            className="boton boton--primario"
          >
            Preparar otro itinerario en Valladolid
          </Link>
          <Link
            to="/rutas/tekit"
            className="boton boton--primario"
          >
            Preparar otro itinerario en Tekit
          </Link>
          <Link
            to="/rutas/homun"
            className="boton boton--primario"
          >
            Preparar otro itinerario en Homún
          </Link>
          <Link
            to="/rutas/ticul"
            className="boton boton--primario"
          >
            Preparar otro itinerario en Ticul
          </Link>
        </div>
      </div>
    </section>
  )
}