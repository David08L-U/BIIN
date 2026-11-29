import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../api'
import type { LocalidadCatalogo, RecorridoAdminResumen } from '../types'

/** Gestión de recorridos sugeridos y sus etapas (CU-12 / CU-13). */
export default function AdminRecorridosPanel() {
  const [recorridos, setRecorridos] = useState<RecorridoAdminResumen[]>([])
  const [localidades, setLocalidades] = useState<LocalidadCatalogo[]>([])
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [idLocalidadBase, setIdLocalidadBase] = useState('')
  const [etapasTexto, setEtapasTexto] = useState('')

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const [recs, locs] = await Promise.all([
        adminApi.recorridos.listar({ tamano: 50 }),
        adminApi.geografia.listarLocalidades(),
      ])
      setRecorridos(recs.items)
      setLocalidades(locs)
      if (locs[0]) setIdLocalidadBase((actual) => actual || String(locs[0].idLocalidad))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los recorridos sugeridos.')
    }
  }, [])

  useEffect(() => {
    let cancelado = false
    Promise.all([
      adminApi.recorridos.listar({ tamano: 50 }),
      adminApi.geografia.listarLocalidades(),
    ])
      .then(([recs, locs]) => {
        if (!cancelado) {
          setError(null)
          setRecorridos(recs.items)
          setLocalidades(locs)
          if (locs[0]) setIdLocalidadBase((actual) => actual || String(locs[0].idLocalidad))
        }
      })
      .catch((e) => {
        if (!cancelado) {
          setError(e instanceof Error ? e.message : 'No se pudieron cargar los recorridos sugeridos.')
        }
      })
    return () => {
      cancelado = true
    }
  }, [])

  async function crear(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMensaje(null)
    try {
      const etapas = etapasTexto
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean)
        .map(linea => {
          const [idStr, durStr] = linea.split(',').map(s => s.trim())
          return { idRecurso: Number(idStr), duracionSugeridaMin: durStr ? Number(durStr) : null }
        })
      const creado = await adminApi.recorridos.crear({
        titulo,
        descripcion: descripcion.trim() || null,
        idLocalidadBase: Number(idLocalidadBase),
        etapas,
      })
      setTitulo('')
      setDescripcion('')
      setEtapasTexto('')
      setMensaje(`Recorrido «${creado.titulo}» creado como pendiente.`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el recorrido.')
    }
  }

  async function cambiarEstado(id: number, accion: 'publicar' | 'archivar') {
    setError(null)
    setMensaje(null)
    try {
      if (accion === 'publicar') await adminApi.recorridos.publicar(id)
      else await adminApi.recorridos.archivar(id)
      setMensaje(`Recorrido #${id} ${accion === 'publicar' ? 'publicado' : 'archivado'}.`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el recorrido.')
    }
  }

  return (
    <div className="admin-grid-2">
      <section className="admin-card" aria-labelledby="admin-recorridos-lista">
        <h2 id="admin-recorridos-lista">Recorridos sugeridos ({recorridos.length})</h2>
        {error && <p className="admin-error" role="alert">{error}</p>}
        {mensaje && <p className="admin-status" role="status">{mensaje}</p>}

        <ul className="admin-list">
          {recorridos.map(r => (
            <li key={r.idRecorrido} className="admin-item">
              <div className="admin-item-head">
                <strong>#{r.idRecorrido} · {r.titulo}</strong>
                <span className={`admin-badge ${r.estadoPublicacion === 'publicado' ? 'admin-badge--ok' : r.estadoPublicacion === 'pendiente' ? 'admin-badge--warn' : 'admin-badge--off'}`}>
                  {r.estadoPublicacion}
                </span>
              </div>
              <p className="admin-meta">{r.localidadBase} · {r.totalEtapas} etapas · {r.duracionTotalMin} min</p>
              <div className="admin-actions">
                {r.estadoPublicacion !== 'publicado' && (
                  <button type="button" className="admin-btn admin-btn--primario" onClick={() => void cambiarEstado(r.idRecorrido, 'publicar')}>
                    Publicar
                  </button>
                )}
                {r.estadoPublicacion !== 'archivado' && (
                  <button type="button" className="admin-btn" onClick={() => void cambiarEstado(r.idRecorrido, 'archivar')}>
                    Archivar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-card" aria-labelledby="admin-recorridos-alta">
        <h2 id="admin-recorridos-alta">Crear recorrido sugerido</h2>
        <form className="admin-form" onSubmit={crear}>
          <label>
            Título
            <input required value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ej. Ruta cultural en Izamal" />
          </label>
          <label>
            Localidad base
            <select required value={idLocalidadBase} onChange={e => setIdLocalidadBase(e.target.value)}>
              <option value="">Selecciona una localidad</option>
              {localidades.map(l => <option key={l.idLocalidad} value={l.idLocalidad}>{l.nombre} ({l.municipio})</option>)}
            </select>
          </label>
          <label>
            Descripción
            <textarea value={descripcion} onChange={e => setDescripcion(e.target.value)} />
          </label>
          <label>
            Etapas iniciales (una por línea: <code>idRecurso,minutos</code>)
            <textarea value={etapasTexto} onChange={e => setEtapasTexto(e.target.value)} placeholder={'1,60\n3,90'} />
          </label>
          <div className="admin-actions">
            <button type="submit" className="admin-btn admin-btn--primario">Crear recorrido</button>
          </div>
        </form>
      </section>
    </div>
  )
}
