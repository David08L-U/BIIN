import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../api'
import type { LocalidadCatalogo, MunicipioCatalogo, UbicacionAdmin } from '../types'

/** Gestión administrativa de localidades y ubicaciones en Yucatán (CU-12 / RF12). */
export default function AdminGeografiaPanel() {
  const [municipios, setMunicipios] = useState<MunicipioCatalogo[]>([])
  const [localidades, setLocalidades] = useState<LocalidadCatalogo[]>([])
  const [ubicaciones, setUbicaciones] = useState<UbicacionAdmin[]>([])
  const [idLocalidadVer, setIdLocalidadVer] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const [idMunicipioNuevo, setIdMunicipioNuevo] = useState('')
  const [nombreLocalidad, setNombreLocalidad] = useState('')

  const [referencia, setReferencia] = useState('')
  const [latitud, setLatitud] = useState('')
  const [longitud, setLongitud] = useState('')

  const cargarBase = useCallback(async () => {
    setError(null)
    try {
      const [muns, locs] = await Promise.all([
        adminApi.geografia.listarMunicipios(),
        adminApi.geografia.listarLocalidades(),
      ])
      setMunicipios(muns)
      setLocalidades(locs)
      if (muns[0]) setIdMunicipioNuevo((actual) => actual || String(muns[0].idMunicipio))
      if (locs[0]) setIdLocalidadVer((actual) => actual || String(locs[0].idLocalidad))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el catálogo geográfico.')
    }
  }, [])

  useEffect(() => {
    let cancelado = false
    Promise.all([
      adminApi.geografia.listarMunicipios(),
      adminApi.geografia.listarLocalidades(),
    ])
      .then(([muns, locs]) => {
        if (!cancelado) {
          setError(null)
          setMunicipios(muns)
          setLocalidades(locs)
          if (muns[0]) setIdMunicipioNuevo((actual) => actual || String(muns[0].idMunicipio))
          if (locs[0]) setIdLocalidadVer((actual) => actual || String(locs[0].idLocalidad))
        }
      })
      .catch((e) => {
        if (!cancelado) {
          setError(e instanceof Error ? e.message : 'No se pudo cargar el catálogo geográfico.')
        }
      })
    return () => {
      cancelado = true
    }
  }, [])

  const cargarUbicaciones = useCallback(async (idLoc: number) => {
    try {
      setUbicaciones(await adminApi.geografia.listarUbicaciones(idLoc))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las ubicaciones.')
    }
  }, [])

  useEffect(() => {
    if (!idLocalidadVer) return
    let cancelado = false
    adminApi.geografia
      .listarUbicaciones(Number(idLocalidadVer))
      .then((ubs) => {
        if (!cancelado) setUbicaciones(ubs)
      })
      .catch((e) => {
        if (!cancelado) {
          setError(e instanceof Error ? e.message : 'No se pudieron cargar las ubicaciones.')
        }
      })
    return () => {
      cancelado = true
    }
  }, [idLocalidadVer])

  async function crearLocalidad(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMensaje(null)
    try {
      const creada = await adminApi.geografia.crearLocalidad({
        idMunicipio: Number(idMunicipioNuevo),
        nombre: nombreLocalidad,
      })
      setNombreLocalidad('')
      setMensaje(`Localidad «${creada.nombre}» registrada.`)
      await cargarBase()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la localidad.')
    }
  }

  async function crearUbicacion(e: FormEvent) {
    e.preventDefault()
    if (!idLocalidadVer) return
    setError(null)
    setMensaje(null)
    try {
      const creada = await adminApi.geografia.crearUbicacion({
        idLocalidad: Number(idLocalidadVer),
        direccionReferencia: referencia.trim() || null,
        latitud: Number(latitud),
        longitud: Number(longitud),
      })
      setReferencia('')
      setLatitud('')
      setLongitud('')
      setMensaje(`Ubicación #${creada.idUbicacion} guardada en ${creada.localidad}.`)
      await cargarUbicaciones(Number(idLocalidadVer))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la ubicación.')
    }
  }

  return (
    <div className="admin-grid-2">
      <section className="admin-card" aria-labelledby="admin-geo-localidades">
        <h2 id="admin-geo-localidades">Localidades ({localidades.length})</h2>
        {error && <p className="admin-error" role="alert">{error}</p>}
        {mensaje && <p className="admin-status" role="status">{mensaje}</p>}

        <form className="admin-form admin-form--cols" onSubmit={crearLocalidad}>
          <label>
            Municipio
            <select required value={idMunicipioNuevo} onChange={e => setIdMunicipioNuevo(e.target.value)}>
              <option value="">Selecciona municipio</option>
              {municipios.map(m => <option key={m.idMunicipio} value={m.idMunicipio}>{m.nombre}</option>)}
            </select>
          </label>
          <label>
            Nombre de localidad
            <input required value={nombreLocalidad} onChange={e => setNombreLocalidad(e.target.value)} placeholder="Ej. Cuzamá" />
          </label>
          <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="admin-btn admin-btn--primario">Crear localidad</button>
          </div>
        </form>

        <ul className="admin-list">
          {localidades.slice(0, 20).map(l => (
            <li key={l.idLocalidad} className="admin-item">
              <div className="admin-item-head">
                <strong>#{l.idLocalidad} · {l.nombre}</strong>
                <span className="admin-badge">{l.municipio}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-card" aria-labelledby="admin-geo-ubicaciones">
        <h2 id="admin-geo-ubicaciones">Ubicaciones y coordenadas</h2>
        <div className="admin-form">
          <label>
            Localidad seleccionada
            <select value={idLocalidadVer} onChange={e => setIdLocalidadVer(e.target.value)}>
              <option value="">Selecciona localidad</option>
              {localidades.map(l => <option key={l.idLocalidad} value={l.idLocalidad}>{l.nombre} ({l.municipio})</option>)}
            </select>
          </label>
        </div>

        <form className="admin-form admin-form--cols" onSubmit={crearUbicacion}>
          <label style={{ gridColumn: '1 / -1' }}>
            Dirección / referencia
            <input value={referencia} onChange={e => setReferencia(e.target.value)} placeholder="Frente al parque principal" />
          </label>
          <label>
            Latitud (19.40 a 21.80)
            <input
              type="number"
              step="0.000001"
              required
              placeholder={ubicaciones[0] ? `Ej. ${ubicaciones[0].latitud}` : 'Ej. 20.9674'}
              value={latitud}
              onChange={e => setLatitud(e.target.value)}
            />
          </label>
          <label>
            Longitud (-90.60 a -87.30)
            <input
              type="number"
              step="0.000001"
              required
              placeholder={ubicaciones[0] ? `Ej. ${ubicaciones[0].longitud}` : 'Ej. -89.6237'}
              value={longitud}
              onChange={e => setLongitud(e.target.value)}
            />
          </label>
          <div className="admin-actions" style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="admin-btn admin-btn--secundario">Registrar ubicación</button>
          </div>
        </form>

        <ul className="admin-list">
          {ubicaciones.map(u => (
            <li key={u.idUbicacion} className="admin-item">
              <div className="admin-item-head">
                <strong>#{u.idUbicacion} · {u.direccionReferencia ?? 'Sin referencia'}</strong>
                <span className="admin-badge">{u.latitud}, {u.longitud}</span>
              </div>
              <p className="admin-meta">{u.localidad}, {u.municipio}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
