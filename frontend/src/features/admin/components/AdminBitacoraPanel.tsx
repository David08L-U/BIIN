import { useCallback, useEffect, useState } from 'react'
import { fechaHora } from '../../../utils/formatoDatos'
import { adminApi } from '../api'
import type { BitacoraEntrada } from '../types'

/** Consulta de bitácora administrativa (paquete 17.1.5, CU-12). */
export default function AdminBitacoraPanel() {
  const [entradas, setEntradas] = useState<BitacoraEntrada[]>([])
  const [accion, setAccion] = useState('')
  const [tabla, setTabla] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const res = await adminApi.bitacora.listar({ accion, tabla, tamano: 50 })
      setEntradas(res.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la bitácora administrativa.')
    } finally {
      setCargando(false)
    }
  }, [accion, tabla])

  useEffect(() => {
    let cancelado = false
    adminApi.bitacora
      .listar({ accion, tabla, tamano: 50 })
      .then((res) => {
        if (!cancelado) {
          setError(null)
          setEntradas(res.items)
        }
      })
      .catch((e) => {
        if (!cancelado) {
          setError(e instanceof Error ? e.message : 'No se pudo cargar la bitácora administrativa.')
        }
      })
      .finally(() => {
        if (!cancelado) setCargando(false)
      })
    return () => {
      cancelado = true
    }
  }, [accion, tabla])

  return (
    <section className="admin-card" aria-labelledby="admin-bitacora-titulo">
      <div className="admin-item-head">
        <h2 id="admin-bitacora-titulo">Bitácora administrativa ({entradas.length})</h2>
        <button type="button" className="admin-btn" onClick={() => void cargar()}>Actualizar</button>
      </div>

      <div className="admin-form admin-form--cols">
        <label>
          Filtrar por acción
          <select value={accion} onChange={e => setAccion(e.target.value)}>
            <option value="">Todas</option>
            <option value="crear">crear</option>
            <option value="editar">editar</option>
            <option value="publicar">publicar</option>
            <option value="archivar">archivar</option>
            <option value="eliminar">eliminar</option>
          </select>
        </label>
        <label>
          Filtrar por tabla
          <input value={tabla} onChange={e => setTabla(e.target.value)} placeholder="Ej. rutas, tarifas, usuarios" />
        </label>
      </div>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {cargando && <p className="admin-meta">Consultando bitácora…</p>}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Administrador</th>
              <th>Acción</th>
              <th>Tabla / ID</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            {entradas.map(b => (
              <tr key={b.idBitacora}>
                <td>{fechaHora(b.fecha)}</td>
                <td>{b.usuario}</td>
                <td><span className="admin-badge">{b.accion}</span></td>
                <td>{b.tabla} #{b.idRegistro}</td>
                <td><code>{b.detalle ?? '—'}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
