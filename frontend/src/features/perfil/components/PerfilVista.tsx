import RutasOperadorPerfil from './RutasOperadorPerfil'
import Volver from '../../../components/ui/Volver'
import { estadoNegocio, useHoraNegocio } from '../../../utils/estadoNegocio'
import { SelectorIdioma } from '../../../i18n/SelectorIdioma'
import type { NegocioColaborador } from '../../colaborador/types'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { regresarEnBIIN } from '../../../utils/navegacion'
import '../../../styles/perfil.css'

export interface ItinerarioPerfil {
  id: string
  nombre: string
  paradas: number
  url: string
  icono: string
  guardadoEn?: string
}

export interface FavoritoPerfil {
  idRecurso: number
  titulo: string
  tipo: string
  localidad: string | null
  disponible: boolean
  url: string
}

export interface DatosPerfil {
  esOperador?: boolean
  esNegocio?: boolean
  negocios?: NegocioColaborador[]
  cargandoNegocios?: boolean
  errorNegocios?: string | null
  nombre: string
  correo: string
  accesoGoogle?: boolean
  telefono?: string
  foto?: string
  periodo: string
  movilidad: [number | null, number | null, number | null]
  ultimoTrayecto?: {
    codigo: string
    servicio: string
    tarifa: string
    origen: string
    destino: string
    salida: string
    llegada: string
  }
  itinerarios: ItinerarioPerfil[]
  errorItinerarios?: string | null
  cargandoItinerarios?: boolean
  favoritos?: FavoritoPerfil[]
  cargandoFavoritos?: boolean
}

interface Props {
  datos: DatosPerfil
  demostracion?: boolean
  onCerrarSesion?: () => void
  onActualizarPerfil?: (datos: { nombre: string; correo: string }) => Promise<void>
  onCambiarContrasena?: (datos: { contrasenaActual: string; contrasenaNueva: string }) => Promise<void>
  onDesactivarCuenta?: (contrasenaActual: string) => Promise<void>
  onSubirFoto?: (archivo: File) => Promise<void>
  onQuitarFoto?: () => Promise<void>
  onQuitarFavorito?: (idRecurso: number) => Promise<void>
}

function Icono({ nombre }: { nombre: string }) {
  return <span className="biin-icon notranslate" aria-hidden="true" translate="no">{nombre}</span>
}

/** Vista de perfil del viajero; en modo demostración mantiene las acciones en solo lectura. */
export default function PerfilVista({
  datos,
  demostracion = false,
  onCerrarSesion,
  onActualizarPerfil,
  onCambiarContrasena,
  onDesactivarCuenta,
  onSubirFoto,
  onQuitarFoto,
  onQuitarFavorito,
}: Props) {
  const ahoraNegocio = useHoraNegocio()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const [aviso, setAviso] = useState('')
  const [errorAccion, setErrorAccion] = useState('')
  const [fotoFallidaUrl, setFotoFallidaUrl] = useState<string | null>(null)
  const fotoFallida = Boolean(datos.foto && fotoFallidaUrl === datos.foto)
  const [panelCuenta, setPanelCuenta] = useState<'ninguno' | 'editar' | 'contrasena' | 'desactivar'>('ninguno')
  const [ocupado, setOcupado] = useState(false)
  const [quitandoFav, setQuitandoFav] = useState<number | null>(null)
  const [nombreEdit, setNombreEdit] = useState(datos.nombre)
  const [correoEdit, setCorreoEdit] = useState(datos.correo)
  const [claveActual, setClaveActual] = useState('')
  const [claveNueva, setClaveNueva] = useState('')
  const [claveDesactivar, setClaveDesactivar] = useState('')
  const iniciales = datos.nombre.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toLocaleUpperCase('es') || 'BI'
  const metricas = [
    { etiqueta: 'Viajes hechos', icono: 'airport_shuttle' },
    { etiqueta: 'Rutas fijas', icono: 'alt_route' },
    { etiqueta: 'Pueblos Mágicos', icono: 'temple_hindu' },
  ]

  function cerrarSesion() {
    if (demostracion || !onCerrarSesion) {
      setAviso('Esta vista previa no tiene una sesión real que cerrar.')
      return
    }
    onCerrarSesion()
  }

  function abrirEdicion() {
    setErrorAccion('')
    if (demostracion || !onActualizarPerfil) {
      setAviso('La edición del perfil no está disponible en la vista previa.')
      return
    }
    setNombreEdit(datos.nombre)
    setCorreoEdit(datos.correo)
    setPanelCuenta(panelCuenta === 'editar' ? 'ninguno' : 'editar')
  }

  async function guardarPerfil(e: React.FormEvent) {
    e.preventDefault()
    if (!onActualizarPerfil || ocupado) return
    setOcupado(true)
    setErrorAccion('')
    setAviso('')
    try {
      await onActualizarPerfil({ nombre: nombreEdit.trim(), correo: correoEdit.trim() })
      setAviso('Perfil actualizado correctamente.')
      setPanelCuenta('ninguno')
    } catch (err) {
      setErrorAccion(err instanceof Error ? err.message : 'No se pudo actualizar tu perfil.')
    } finally {
      setOcupado(false)
    }
  }

  async function guardarContrasena(e: React.FormEvent) {
    e.preventDefault()
    if (!onCambiarContrasena || ocupado) return
    setOcupado(true)
    setErrorAccion('')
    try {
      await onCambiarContrasena({ contrasenaActual: claveActual, contrasenaNueva: claveNueva })
    } catch (err) {
      setErrorAccion(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.')
      setOcupado(false)
    }
  }

  async function confirmarDesactivacion(e: React.FormEvent) {
    e.preventDefault()
    if (!onDesactivarCuenta || ocupado) return
    setOcupado(true)
    setErrorAccion('')
    try {
      await onDesactivarCuenta(claveDesactivar)
    } catch (err) {
      setErrorAccion(err instanceof Error ? err.message : 'No se pudo desactivar la cuenta.')
      setOcupado(false)
    }
  }

  return <section className="perfil" aria-labelledby="perfil-titulo">
    <header className="perfil-cabecera">
      <Volver nombre="Volver a la pantalla anterior"
        onClick={() => regresarEnBIIN(navegar, (ubicacion.state as { desde?: string } | null)?.desde, datos.esOperador ? '/cupo' : datos.esNegocio ? '/mi-negocio' : '/')} />
      <h1 id="perfil-titulo">Mi perfil</h1>
    </header>

    <div className="perfil-cuerpo">
      {demostracion && <p className="perfil-demostracion">Vista previa · Datos de demostración. No representa una sesión ni actividad real.</p>}

      <div className="perfil-acciones-superiores">
        <span className="perfil-sesion"><i aria-hidden="true" />{demostracion ? 'Vista previa' : 'Sesión activa'}</span>
        <button type="button" className="perfil-editar" onClick={abrirEdicion}>
          <Icono nombre="edit" />Editar perfil
        </button>
      </div>

      <div className="perfil-mensaje" role="status" aria-live="polite">{aviso}</div>
      {errorAccion && <p className="perfil-error" role="alert">{errorAccion}</p>}

      {panelCuenta === 'editar' && (
        <form className="perfil-tarjeta perfil-form-cuenta" onSubmit={e => void guardarPerfil(e)}>
          <h2>Editar datos de tu cuenta</h2>
          <label>
            Nombre completo
            <input required minLength={2} value={nombreEdit} onChange={e => setNombreEdit(e.target.value)} disabled={ocupado} />
          </label>
          <label>
            Correo electrónico
            <input
              type="email"
              required
              value={correoEdit}
              onChange={e => setCorreoEdit(e.target.value)}
              disabled={ocupado || datos.accesoGoogle}
            />
          </label>
          {datos.accesoGoogle && (
            <p className="perfil-nota">
              Tu correo está vinculado a tu cuenta de Google y no se modifica desde aquí para mantener tu acceso sincronizado.
            </p>
          )}
          <div className="perfil-form-botones">
            <button type="submit" className="perfil-editar" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar cambios'}</button>
            <button type="button" className="perfil-enlace" onClick={() => setPanelCuenta('ninguno')}>Cancelar</button>
          </div>
        </form>
      )}

      <div className="perfil-identidad perfil-tarjeta">
        <div className="perfil-avatar-bloque">
          <div className="perfil-avatar">
            {datos.foto?.trim() && !fotoFallida
              ? <img src={datos.foto.trim()} alt={`Foto de perfil de ${datos.nombre}`} onError={() => setFotoFallidaUrl(datos.foto ?? null)} />
              : <span className="notranslate" translate="no" aria-hidden="true">{iniciales}</span>}
          </div>
          {!demostracion && onSubirFoto && (
            <div className="perfil-avatar-acciones">
              <label className="perfil-foto-btn">
                <Icono nombre="photo_camera" />
                <span>{datos.foto && !fotoFallida ? 'Cambiar foto' : 'Subir foto'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={ocupado}
                  onChange={e => {
                    const archivo = e.target.files?.[0]
                    e.target.value = ''
                    if (!archivo) return
                    setOcupado(true)
                    setErrorAccion('')
                    setAviso('')
                    void onSubirFoto(archivo)
                      .then(() => { setFotoFallidaUrl(null); setAviso('Foto de perfil actualizada.') })
                      .catch(err => setErrorAccion(err instanceof Error ? err.message : 'No se pudo subir la foto de perfil.'))
                      .finally(() => setOcupado(false))
                  }}
                />
              </label>
              {datos.foto && !fotoFallida && onQuitarFoto && (
                <button
                  type="button"
                  className="perfil-enlace"
                  disabled={ocupado}
                  onClick={() => {
                    setOcupado(true)
                    setErrorAccion('')
                    setAviso('')
                    void onQuitarFoto()
                      .then(() => { setFotoFallidaUrl(null); setAviso('Foto de perfil eliminada.') })
                      .catch(err => setErrorAccion(err instanceof Error ? err.message : 'No se pudo eliminar la foto.'))
                      .finally(() => setOcupado(false))
                  }}
                >
                  Quitar
                </button>
              )}
            </div>
          )}
        </div>
        <div className="perfil-identidad-texto">
          <h2>{datos.nombre}</h2>
          <p className="perfil-cuenta"><Icono nombre="person" />{datos.esOperador ? 'Cuenta de operador' : datos.esNegocio ? 'Cuenta de negocio · Colaborador' : demostracion ? 'Cuenta de ejemplo' : datos.accesoGoogle ? 'Cuenta vinculada con Google' : 'Cuenta BIIN'}</p>
          <p className="perfil-contacto"><Icono nombre="mail" /><span>{datos.correo}</span></p>
          <p className="perfil-contacto"><Icono nombre="call" /><span>{datos.telefono ?? 'Teléfono no disponible'}</span></p>
        </div>
      </div>

      {datos.esOperador ? <RutasOperadorPerfil /> : datos.esNegocio ? <section className="perfil-tarjeta perfil-negocios" aria-labelledby="perfil-negocios-titulo">
        <h2 id="perfil-negocios-titulo">Mis negocios asignados</h2>
        <p>Gestiona tu restaurante o comercio local, su publicación y la apertura del día.</p>
        {datos.cargandoNegocios && <p role="status">Cargando negocios…</p>}
        {datos.errorNegocios && <p role="alert">{datos.errorNegocios}</p>}
        <ul>{datos.negocios?.map(n => <li key={n.idRecurso}><h3>{n.titulo}</h3><p>{estadoNegocio(n, ahoraNegocio)} · Publicación: {n.estadoPublicacion} · Revisión: {n.estadoRevision === 'pendiente' ? 'En revisión por el admin' : n.estadoRevision}</p>{n.motivoRechazo && <p>{n.motivoRechazo}</p>}</li>)}</ul>
        {!datos.cargandoNegocios && !datos.errorNegocios && !datos.negocios?.length && <p>Aún no tienes negocios asignados.</p>}
        <Link className="perfil-ver-ruta" to="/mi-negocio">Gestionar mis negocios</Link>
      </section> : <div className="perfil-principal" style={{ display: 'var(--perfil-disposicion-principal, contents)' }}>
      <section aria-labelledby="perfil-movilidad-titulo">
        <div className="perfil-seccion-cabecera">
          <h2 id="perfil-movilidad-titulo">Movilidad del mes · {datos.periodo}</h2>
          <button type="button" className="perfil-enlace" onClick={() => setAviso('El historial de viajes todavía no está disponible. Los itinerarios guardados no acreditan viajes realizados.')}>Ver historial</button>
        </div>
        <div className="perfil-metricas">
          {metricas.map((metrica, indice) => <div className="perfil-metrica perfil-tarjeta" key={metrica.etiqueta}>
            <span className="perfil-icono-cuadro"><Icono nombre={metrica.icono} /></span>
            <strong aria-label={datos.movilidad[indice] === null ? 'Sin datos disponibles' : undefined}>{datos.movilidad[indice] ?? '—'}</strong>
            <span>{metrica.etiqueta}</span>
          </div>)}
        </div>
        {!demostracion && <p className="perfil-nota">Historial de movilidad pendiente de integrar.</p>}
      </section>

      <section aria-labelledby="perfil-trayecto-titulo">
        <div className="perfil-seccion-cabecera"><h2 id="perfil-trayecto-titulo">Último trayecto</h2></div>
        <div className="perfil-tarjeta perfil-trayecto">
          {datos.ultimoTrayecto ? <>
            <div className="perfil-trayecto-resumen">
              <span className="perfil-codigo">{datos.ultimoTrayecto.codigo}</span>
              <span>{datos.ultimoTrayecto.servicio}</span>
              <strong>{datos.ultimoTrayecto.tarifa}</strong>
            </div>
            <div className="perfil-recorrido">
              <div className="perfil-recorrido-puntos" aria-hidden="true"><i /><span /><i /></div>
              <div className="perfil-recorrido-texto">
                <p><strong>{datos.ultimoTrayecto.origen}</strong><span>{datos.ultimoTrayecto.salida}</span></p>
                <p><strong>{datos.ultimoTrayecto.destino}</strong><span>{datos.ultimoTrayecto.llegada}</span></p>
              </div>
            </div>
          </> : <>
            <p>Todavía no hay un historial de trayectos disponible.</p>
            <Link className="perfil-enlace" to="/rutas">Consultar rutas</Link>
          </>}
        </div>
      </section>

      <section aria-labelledby="perfil-itinerarios-titulo">
        <div className="perfil-seccion-cabecera">
          <h2 id="perfil-itinerarios-titulo">Itinerarios guardados</h2>
          <Link className="perfil-enlace" to="/mi-viaje">Gestionar</Link>
        </div>
        {datos.cargandoItinerarios && <p role="status">Cargando itinerarios…</p>}
        {datos.errorItinerarios && <p className="perfil-error" role="alert">{datos.errorItinerarios}</p>}
        {datos.itinerarios.length ? <ul className="perfil-itinerarios">
          {datos.itinerarios.slice(0, 4).map(item => <li className="perfil-tarjeta perfil-itinerario" key={item.id}>
            <div className="perfil-itinerario-iconos"><span className="perfil-icono-cuadro"><Icono nombre={item.icono} /></span><Icono nombre="bookmark" /></div>
            <h3>{item.nombre}</h3>
            <p><Icono nombre="pin_drop" />{item.paradas} {item.paradas === 1 ? 'parada' : 'paradas'}</p>
            {item.guardadoEn && <p className="perfil-fecha">Guardado: {new Date(item.guardadoEn).toLocaleString('es-MX')}</p>}
            <Link to={item.url} className="perfil-ver-ruta" aria-label={`Ver ruta de ${item.nombre}`}>Ver ruta</Link>
          </li>)}
        </ul> : <div className="perfil-tarjeta perfil-vacio"><p>{datos.errorItinerarios ? 'No se pueden mostrar los itinerarios en este momento.' : datos.cargandoItinerarios ? 'Consultando tus itinerarios.' : 'No hay itinerarios guardados en esta cuenta.'}</p><Link className="perfil-enlace" to="/rutas">Explorar destinos</Link></div>}
        <p className="perfil-nota">{demostracion ? 'Las tarjetas son ejemplos del prototipo.' : 'Guardados en tu cuenta de BIIN y consultados desde el servidor.'}</p>
      </section>

      {!demostracion && (
        <section aria-labelledby="perfil-favoritos-titulo">
          <div className="perfil-seccion-cabecera">
            <h2 id="perfil-favoritos-titulo">Favoritos guardados</h2>
            <Link className="perfil-enlace" to="/mi-viaje#favoritos">Ver todos</Link>
          </div>
          {datos.cargandoFavoritos && <p role="status">Cargando favoritos…</p>}
          {datos.favoritos && datos.favoritos.length > 0 ? (
            <ul className="perfil-itinerarios">
              {datos.favoritos.map(fav => (
                <li className="perfil-tarjeta perfil-itinerario" key={fav.idRecurso}>
                  <div className="perfil-itinerario-iconos"><span className="perfil-icono-cuadro"><Icono nombre="favorite" /></span><span>{fav.tipo === 'negocio' ? 'Gastronomía' : fav.tipo === 'lugar' ? 'Lugar' : fav.tipo === 'evento' ? 'Evento' : fav.tipo === 'ruta' ? 'Ruta' : fav.tipo}</span></div>
                  <h3>{fav.titulo}</h3>
                  {fav.localidad && <p><Icono nombre="pin_drop" />{fav.localidad}</p>}
                  <div className="perfil-form-botones">
                    <Link to={fav.url} className="perfil-ver-ruta">Abrir {fav.titulo}</Link>
                    {onQuitarFavorito && (
                      <button
                        type="button"
                        className="perfil-enlace"
                        aria-label={`Quitar ${fav.titulo} de favoritos`}
                        disabled={quitandoFav === fav.idRecurso}
                        onClick={async () => {
                          setErrorAccion('')
                          setQuitandoFav(fav.idRecurso)
                          try {
                            await onQuitarFavorito(fav.idRecurso)
                          } catch (err) {
                            setErrorAccion(err instanceof Error ? err.message : 'No se pudo quitar de favoritos.')
                          } finally {
                            setQuitandoFav(null)
                          }
                        }}
                      >
                        {quitandoFav === fav.idRecurso ? 'Quitando…' : 'Quitar'}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="perfil-tarjeta perfil-vacio">
              <p>Todavía no tienes favoritos guardados.</p>
              <Link className="perfil-enlace" to="/explorar">Explorar Yucatán</Link>
            </div>
          )}
        </section>
      )}

      </div>}

      <div className="perfil-acciones-cuenta">
        <SelectorIdioma variante="configuracion" />
        {!demostracion && onCambiarContrasena && (
          <button type="button" className="perfil-accion" onClick={() => { setErrorAccion(''); setPanelCuenta(panelCuenta === 'contrasena' ? 'ninguno' : 'contrasena') }}>
            <Icono nombre="lock" /><span>Cambiar contraseña</span><Icono nombre="chevron_right" />
          </button>
        )}
        {panelCuenta === 'contrasena' && (
          <form className="perfil-tarjeta perfil-form-cuenta" onSubmit={e => void guardarContrasena(e)}>
            <h3>Actualizar contraseña</h3>
            {datos.accesoGoogle && (
              <p className="perfil-nota">
                Iniciaste sesión con Google. Si nunca creaste una contraseña local en BIIN, puedes definir una primero desde «¿Olvidaste tu contraseña?» en la pantalla de acceso.
              </p>
            )}
            <label>
              Contraseña actual
              <input type="password" required value={claveActual} onChange={e => setClaveActual(e.target.value)} disabled={ocupado} />
            </label>
            <label>
              Nueva contraseña (mín. 8 caracteres)
              <input type="password" required minLength={8} value={claveNueva} onChange={e => setClaveNueva(e.target.value)} disabled={ocupado} />
            </label>
            <div className="perfil-form-botones">
              <button type="submit" className="perfil-editar" disabled={ocupado}>{ocupado ? 'Actualizando…' : 'Guardar contraseña'}</button>
              <button type="button" className="perfil-enlace" onClick={() => setPanelCuenta('ninguno')}>Cancelar</button>
            </div>
          </form>
        )}

        {!demostracion && onDesactivarCuenta && (
          <button type="button" className="perfil-accion" onClick={() => { setErrorAccion(''); setPanelCuenta(panelCuenta === 'desactivar' ? 'ninguno' : 'desactivar') }}>
            <Icono nombre="person_off" /><span>Desactivar mi cuenta</span><Icono nombre="chevron_right" />
          </button>
        )}
        {panelCuenta === 'desactivar' && (
          <form className="perfil-tarjeta perfil-form-cuenta" onSubmit={e => void confirmarDesactivacion(e)}>
            <h3>Desactivar cuenta</h3>
            <p>
              {datos.accesoGoogle
                ? 'Esta acción cierra tu sesión y desactiva tu acceso a BIIN. Como iniciaste sesión con Google, si aún no tienes una contraseña local en BIIN, defínela primero en «¿Olvidaste tu contraseña?» o escríbenos a biin.yucatan@gmail.com.'
                : 'Esta acción cierra tu sesión y desactiva tu acceso a BIIN. Confirma tu contraseña actual para continuar.'}
            </p>
            <label>
              Contraseña actual para confirmar
              <input type="password" required value={claveDesactivar} onChange={e => setClaveDesactivar(e.target.value)} disabled={ocupado} />
            </label>
            <div className="perfil-form-botones">
              <button type="submit" className="perfil-cerrar-sesion" disabled={ocupado}>{ocupado ? 'Desactivando…' : 'Confirmar desactivación'}</button>
              <button type="button" className="perfil-enlace" onClick={() => setPanelCuenta('ninguno')}>Cancelar</button>
            </div>
          </form>
        )}

        <button type="button" className="perfil-cerrar-sesion" onClick={cerrarSesion}><Icono nombre="logout" />Cerrar sesión / Cambiar cuenta</button>
      </div>
      <p className="perfil-pie">BIIN · Movilidad Regional</p>
    </div>
  </section>
}
