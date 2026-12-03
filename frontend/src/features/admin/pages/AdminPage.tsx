import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import NoEncontradoPage from '../../../components/layout/NoEncontradoPage'
import { useAuth } from '../../auth/useAuth'
import LogoBiin from '../../../components/ui/LogoBiin'
import FotografiaPublicada from '../../../components/ui/FotografiaPublicada'
import { diasSemana } from '../../../utils/formatoDatos'
import type { NegocioPendienteRevision } from '../types'
import { adminApi } from '../api'
import AdminRutasPanel from '../components/AdminRutasPanel'
import AdminOperacionPanel from '../components/AdminOperacionPanel'
import AdminContenidosPanel from '../components/AdminContenidosPanel'
import AdminRecorridosPanel from '../components/AdminRecorridosPanel'
import AdminGeografiaPanel from '../components/AdminGeografiaPanel'
import AdminUsuariosPanel from '../components/AdminUsuariosPanel'
import AdminUsuarioInspector from '../components/AdminUsuarioInspector'
import AdminNegocioInspector from '../components/AdminNegocioInspector'
import AdminContenidoInspector from '../components/AdminContenidoInspector'
import AdminBitacoraPanel from '../components/AdminBitacoraPanel'
import AdminCorreoPanel from '../components/AdminCorreoPanel'
import '../../../styles/admin.css'

type PestanaPrincipal =
  | 'resumen'
  | 'rutas'
  | 'operacion'
  | 'contenidos'
  | 'recorridos'
  | 'geografia'
  | 'usuarios'
  | 'sistema'

type SubSistemaAdmin = 'bitacora' | 'correo'
type PestanaAdmin = PestanaPrincipal | SubSistemaAdmin

const PESTANAS: Array<{ id: PestanaPrincipal; etiqueta: string }> = [
  { id: 'resumen', etiqueta: 'Resumen' },
  { id: 'rutas', etiqueta: 'Rutas y tarifas' },
  { id: 'operacion', etiqueta: 'Unidades y salidas' },
  { id: 'contenidos', etiqueta: 'Contenidos' },
  { id: 'recorridos', etiqueta: 'Recorridos' },
  { id: 'geografia', etiqueta: 'Geografía' },
  { id: 'usuarios', etiqueta: 'Usuarios y roles' },
  { id: 'sistema', etiqueta: 'Sistema' },
]

const SUBPESTANAS_SISTEMA: Array<{ id: SubSistemaAdmin; etiqueta: string }> = [
  { id: 'bitacora', etiqueta: 'Bitácora' },
  { id: 'correo', etiqueta: 'Correo SMTP' },
]

interface ResumenConteos {
  rutas: number
  unidades: number
  contenidos: number
  recorridos: number
  usuarios: number
}

const SUBRUTAS_ADMIN = new Set<PestanaAdmin>([
  'rutas',
  'operacion',
  'contenidos',
  'recorridos',
  'geografia',
  'usuarios',
  'sistema',
  'bitacora',
  'correo',
])

function parsearIdPositivo(valor?: string): number | null {
  if (!valor || !/^\d+$/.test(valor)) return null
  const num = Number(valor)
  return Number.isSafeInteger(num) && num > 0 ? num : null
}

/** Panel principal de administración BIIN (/admin y subrutas jerárquicas, RF12 / CU-12 / RNF04). */
export default function AdminPage() {
  const { usuario, cerrarSesion } = useAuth()
  const { seccion, idUsuario, idNegocio, idLugar, idEvento } = useParams()
  const navegar = useNavigate()
  const idUsuarioNum = idUsuario !== undefined ? parsearIdPositivo(idUsuario) : null
  const idNegocioNum = idNegocio !== undefined ? parsearIdPositivo(idNegocio) : null
  const idLugarNum = idLugar !== undefined ? parsearIdPositivo(idLugar) : null
  const idEventoNum = idEvento !== undefined ? parsearIdPositivo(idEvento) : null
  const esInspeccionUsuario = idUsuario !== undefined && idNegocio === undefined
  const esInspeccionNegocio = idNegocio !== undefined
  const esInspeccionLugar = idLugar !== undefined
  const esInspeccionEvento = idEvento !== undefined
  const esInspeccion = esInspeccionUsuario || esInspeccionNegocio || esInspeccionLugar || esInspeccionEvento
  const seccionInvalida =
    (idUsuario !== undefined && idUsuarioNum === null) ||
    (idNegocio !== undefined && idNegocioNum === null) ||
    (idLugar !== undefined && idLugarNum === null) ||
    (idEvento !== undefined && idEventoNum === null) ||
    (seccion !== undefined && !SUBRUTAS_ADMIN.has(seccion as PestanaAdmin))
  const pestana: PestanaAdmin = esInspeccionUsuario || (esInspeccionNegocio && idUsuario !== undefined)
    ? 'usuarios'
    : esInspeccionNegocio || esInspeccionLugar || esInspeccionEvento
      ? 'contenidos'
      : seccion === undefined
        ? 'resumen'
        : (seccion as PestanaAdmin)
  const [conteos, setConteos] = useState<ResumenConteos | null>(null)
  const [pendientes, setPendientes] = useState<NegocioPendienteRevision[] | null>(null)
  const [solicitudId, setSolicitudId] = useState<number | undefined>()
  const [errorPendientes, setErrorPendientes] = useState<string | null>(null)
  const [errorResumen, setErrorResumen] = useState<string | null>(null)

  const irAPestana = (id: PestanaAdmin) => {
    navegar(id === 'resumen' ? '/admin' : `/admin/${id}`)
  }

  useEffect(() => {
    if (seccionInvalida || pestana !== 'resumen') return
    const controlador = new AbortController()
    let activo = true
    Promise.all([
      adminApi.rutas.listar({ tamano: 1 }, controlador.signal),
      adminApi.operacion.listarUnidades(controlador.signal),
      adminApi.contenidos.listar({ tamano: 1 }, controlador.signal),
      adminApi.recorridos.listar({ tamano: 1 }, controlador.signal),
      adminApi.usuarios.listar({ tamano: 1 }, controlador.signal),
    ])
      .then(([rutas, unidades, contenidos, recorridos, usuarios]) => {
        if (!activo) return
        setConteos({
          rutas: rutas.total,
          unidades: unidades.length,
          contenidos: contenidos.total,
          recorridos: recorridos.total,
          usuarios: usuarios.total,
        })
        setErrorResumen(null)
      })
      .catch(e => {
        if (!activo || controlador.signal.aborted) return
        setErrorResumen(e instanceof Error ? e.message : 'No se pudo cargar el resumen administrativo.')
      })
    return () => {
      activo = false
      controlador.abort()
    }
  }, [pestana, seccionInvalida])

  useEffect(() => {
    if (seccionInvalida || pestana !== 'resumen') return
    const controller = new AbortController()
    adminApi.contenidos.listarPendientesRevision(controller.signal)
      .then(lista => { if (!controller.signal.aborted) { setPendientes(Array.isArray(lista) ? lista : []); setErrorPendientes(null) } })
      .catch(e => { if (!controller.signal.aborted) setErrorPendientes(e instanceof Error ? e.message : 'No se pudieron cargar las solicitudes.') })
    return () => controller.abort()
  }, [pestana, seccionInvalida])

  if (seccionInvalida) return <NoEncontradoPage />

  function salir() {
    cerrarSesion()
    navegar('/login', { replace: true, state: null })
  }

  function revisar(id?: number) { setSolicitudId(id); irAPestana('contenidos') }

  const esSistema = pestana === 'sistema' || pestana === 'bitacora' || pestana === 'correo'
  const subSistema: SubSistemaAdmin = pestana === 'correo' ? 'correo' : 'bitacora'
  const tituloActual = pestana === 'resumen'
    ? 'Panel de administración'
    : esSistema
      ? SUBPESTANAS_SISTEMA.find(s => s.id === subSistema)?.etiqueta
      : PESTANAS.find(p => p.id === pestana)?.etiqueta

  return (
    <section className="admin-page" aria-labelledby="admin-titulo">
      <header className="admin-topbar">
        <Link className="admin-marca marca-logo" to="/"><LogoBiin tamaño="compacto" /></Link>
        <span className="admin-area">Administración</span>
        <div className="admin-cuenta">
          <Link className="admin-usuario" to="/perfil" aria-label="Ver mi perfil"><span className="notranslate" translate="no" aria-hidden="true">{usuario?.nombre?.slice(0, 1).toUpperCase() ?? 'A'}</span>{usuario?.nombre ?? 'Administrador'}</Link>
          <button type="button" className="admin-salir" onClick={salir}>Cerrar sesión</button>
        </div>
      </header>

      <div className="admin-nav-grupo">
        <nav className="admin-tabs" role="tablist" aria-label="Módulos de administración">
          {PESTANAS.map(p => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={p.id === 'sistema' ? esSistema : pestana === p.id}
              onClick={() => irAPestana(p.id)}
            >
              {p.etiqueta}{p.id === 'contenidos' && pendientes && pendientes.length > 0 && <span className="admin-contador">{pendientes.length}</span>}
            </button>
          ))}
        </nav>

        {esSistema && (
          <nav className="admin-subtabs" role="tablist" aria-label="Submódulos de sistema">
            {SUBPESTANAS_SISTEMA.map(s => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={subSistema === s.id}
                onClick={() => irAPestana(s.id)}
              >
                {s.etiqueta}
              </button>
            ))}
          </nav>
        )}
      </div>

      {!esInspeccion && (
        <header className="admin-header admin-panel-heading">
          <div>
            <p className="admin-eyebrow">{esSistema ? 'SISTEMA · GESTIÓN DE LA PLATAFORMA' : 'GESTIÓN DE LA PLATAFORMA'}</p>
            <h1 id="admin-titulo">{tituloActual}</h1>
            <p>{pestana === 'resumen' ? 'Una vista de BIIN: su comunidad, sus rutas y los negocios por descubrir.' : 'Consulta y administra la información de este módulo.'}</p>
          </div>
          {pestana === 'resumen' && (
            <button type="button" className="admin-btn admin-btn--primario" onClick={() => revisar()}>
              Revisar contenidos
            </button>
          )}
        </header>
      )}

      {pestana === 'resumen' && (
        <section className="admin-card" aria-labelledby="admin-resumen-titulo">
          <h2 id="admin-resumen-titulo">Estado general de la plataforma</h2>
          {errorResumen && <p className="admin-error" role="alert">{errorResumen}</p>}
          <div className="admin-kpis">
            <div className="admin-kpi">
              <span>Rutas registradas</span>
              <strong>{conteos ? conteos.rutas : '—'}</strong>
              <small>Conexiones entre destinos</small>
            </div>
            <div className="admin-kpi">
              <span>Unidades / combis</span>
              <strong>{conteos ? conteos.unidades : '—'}</strong>
              <small>Transporte de la comunidad</small>
            </div>
            <div className="admin-kpi">
              <span>Lugares, negocios y eventos</span>
              <strong>{conteos ? conteos.contenidos : '—'}</strong>
              <small>Historias y sitios por descubrir</small>
            </div>
            <div className="admin-kpi">
              <span>Recorridos sugeridos</span>
              <strong>{conteos ? conteos.recorridos : '—'}</strong>
              <small>Experiencias para cada viajero</small>
            </div>
            <div className="admin-kpi">
              <span>Cuentas registradas</span>
              <strong>{conteos ? conteos.usuarios : '—'}</strong>
              <small>Personas que forman parte de BIIN</small>
            </div>
          </div>
          <div className="admin-actions">
            <button type="button" className="admin-btn admin-btn--primario" onClick={() => irAPestana('rutas')}>
              Administrar rutas y tarifas
            </button>
            <button type="button" className="admin-btn" onClick={() => irAPestana('operacion')}>
              Programar unidades y salidas
            </button>
            <button type="button" className="admin-btn" onClick={() => irAPestana('contenidos')}>
              Revisar y publicar contenidos
            </button>
            <button type="button" className="admin-btn" onClick={() => irAPestana('bitacora')}>
              Consultar bitácora
            </button>
          </div>
        </section>
      )}

      {pestana === 'resumen' && <section className="admin-card admin-solicitudes" aria-labelledby="admin-solicitudes-titulo">
        <div className="admin-item-head"><div><p className="admin-eyebrow">COLABORADORES</p><h2 id="admin-solicitudes-titulo">Solicitudes recientes por revisar</h2></div><button className="admin-btn" type="button" onClick={() => revisar()}>Ver todas</button></div>
        {errorPendientes && <p className="admin-error" role="alert">{errorPendientes}</p>}
        {!errorPendientes && pendientes === null && <p role="status">Cargando solicitudes…</p>}
        {pendientes?.length === 0 && <p>No hay solicitudes pendientes de revisión.</p>}
        <ul className="admin-solicitudes-lista">{pendientes?.slice(0, 5).map(n => <li className="admin-solicitud" key={n.idRecurso}>
          <FotografiaPublicada compacta src={n.fotoPrincipal} alt={n.titulo} />
          <div className="admin-solicitud-datos"><div className="admin-solicitud-titulo"><h3>{n.titulo}</h3><span className="admin-badge">{n.categorias.join(' · ') || 'Negocio'}</span></div>
          <p>{n.localidad}</p><p className="admin-meta">{n.horarios?.length ? n.horarios.map(h => diasSemana[h.diaSemana] + ' ' + h.horaApertura.slice(0, 5) + '–' + h.horaCierre.slice(0, 5)).join(' · ') : 'Sin horarios confirmados'} · {n.totalFotografias ?? 0} fotos</p></div>
          <button type="button" className="admin-btn admin-btn--primario" onClick={() => revisar(n.idRecurso)} aria-label={'Revisar solicitud de ' + n.titulo}>Revisar solicitud</button>
        </li>)}</ul>
      </section>}

      {esInspeccionNegocio && idNegocioNum !== null && (
        <AdminNegocioInspector idNegocio={idNegocioNum} idUsuario={idUsuarioNum ?? undefined} />
      )}
      {esInspeccionLugar && idLugarNum !== null && (
        <AdminContenidoInspector idContenido={idLugarNum} tipoEsperado="lugar" />
      )}
      {esInspeccionEvento && idEventoNum !== null && (
        <AdminContenidoInspector idContenido={idEventoNum} tipoEsperado="evento" />
      )}
      {esInspeccionUsuario && idUsuarioNum !== null && (
        <AdminUsuarioInspector idUsuario={idUsuarioNum} />
      )}
      {!esInspeccion && pestana === 'rutas' && <AdminRutasPanel />}
      {!esInspeccion && pestana === 'operacion' && <AdminOperacionPanel />}
      {!esInspeccion && pestana === 'contenidos' && <AdminContenidosPanel idSolicitud={solicitudId} />}
      {!esInspeccion && pestana === 'recorridos' && <AdminRecorridosPanel />}
      {!esInspeccion && pestana === 'geografia' && <AdminGeografiaPanel />}
      {!esInspeccion && pestana === 'usuarios' && <AdminUsuariosPanel />}
      {!esInspeccion && esSistema && subSistema === 'bitacora' && <AdminBitacoraPanel />}
      {!esInspeccion && esSistema && subSistema === 'correo' && <AdminCorreoPanel />}
    </section>
  )
}
