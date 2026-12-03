import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import NoEncontradoPage from '../../../components/layout/NoEncontradoPage'
import { useAuth } from '../../auth/useAuth'
import { adminApi } from '../api'
import AdminRutasPanel from '../components/AdminRutasPanel'
import AdminOperacionPanel from '../components/AdminOperacionPanel'
import AdminContenidosPanel from '../components/AdminContenidosPanel'
import AdminRecorridosPanel from '../components/AdminRecorridosPanel'
import AdminGeografiaPanel from '../components/AdminGeografiaPanel'
import AdminUsuariosPanel from '../components/AdminUsuariosPanel'
import AdminBitacoraPanel from '../components/AdminBitacoraPanel'
import AdminCorreoPanel from '../components/AdminCorreoPanel'
import '../../../styles/admin.css'

type PestanaAdmin =
  | 'resumen'
  | 'rutas'
  | 'operacion'
  | 'contenidos'
  | 'recorridos'
  | 'geografia'
  | 'usuarios'
  | 'bitacora'
  | 'correo'

const PESTANAS: Array<{ id: PestanaAdmin; etiqueta: string }> = [
  { id: 'resumen', etiqueta: 'Resumen' },
  { id: 'rutas', etiqueta: 'Rutas y tarifas' },
  { id: 'operacion', etiqueta: 'Unidades y salidas' },
  { id: 'contenidos', etiqueta: 'Contenidos' },
  { id: 'recorridos', etiqueta: 'Recorridos' },
  { id: 'geografia', etiqueta: 'Geografía' },
  { id: 'usuarios', etiqueta: 'Usuarios y roles' },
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
  'bitacora',
  'correo',
])

/** Panel principal de administración BIIN (/admin y /admin/:seccion, RF12 / CU-12 / RNF04). */
export default function AdminPage() {
  const { usuario } = useAuth()
  const { seccion } = useParams()
  const navegar = useNavigate()
  const seccionInvalida = seccion !== undefined && !SUBRUTAS_ADMIN.has(seccion as PestanaAdmin)
  const pestana: PestanaAdmin = seccion === undefined ? 'resumen' : (seccion as PestanaAdmin)
  const [conteos, setConteos] = useState<ResumenConteos | null>(null)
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

  if (seccionInvalida) return <NoEncontradoPage />

  return (
    <section className="admin-page" aria-labelledby="admin-titulo">
      <header className="admin-header">
        <h1 id="admin-titulo">Panel de administración</h1>
        <p>
          Sesión de {usuario?.nombre ?? 'administrador'} · Gestión de rutas, operación, contenidos, geografía, usuarios, bitácora y correo.
        </p>
      </header>

      <nav className="admin-tabs" role="tablist" aria-label="Módulos de administración">
        {PESTANAS.map(p => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => irAPestana(p.id)}
          >
            {p.etiqueta}
          </button>
        ))}
      </nav>

      {pestana === 'resumen' && (
        <section className="admin-card" aria-labelledby="admin-resumen-titulo">
          <h2 id="admin-resumen-titulo">Estado general de la plataforma</h2>
          {errorResumen && <p className="admin-error" role="alert">{errorResumen}</p>}
          <div className="admin-kpis">
            <div className="admin-kpi">
              <strong>{conteos ? conteos.rutas : '—'}</strong>
              <span>Rutas registradas</span>
            </div>
            <div className="admin-kpi">
              <strong>{conteos ? conteos.unidades : '—'}</strong>
              <span>Unidades / combis</span>
            </div>
            <div className="admin-kpi">
              <strong>{conteos ? conteos.contenidos : '—'}</strong>
              <span>Lugares, negocios y eventos</span>
            </div>
            <div className="admin-kpi">
              <strong>{conteos ? conteos.recorridos : '—'}</strong>
              <span>Recorridos sugeridos</span>
            </div>
            <div className="admin-kpi">
              <strong>{conteos ? conteos.usuarios : '—'}</strong>
              <span>Cuentas registradas</span>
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

      {pestana === 'rutas' && <AdminRutasPanel />}
      {pestana === 'operacion' && <AdminOperacionPanel />}
      {pestana === 'contenidos' && <AdminContenidosPanel />}
      {pestana === 'recorridos' && <AdminRecorridosPanel />}
      {pestana === 'geografia' && <AdminGeografiaPanel />}
      {pestana === 'usuarios' && <AdminUsuariosPanel />}
      {pestana === 'bitacora' && <AdminBitacoraPanel />}
      {pestana === 'correo' && <AdminCorreoPanel />}
    </section>
  )
}
