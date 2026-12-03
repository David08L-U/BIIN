import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import FotografiaPublicada from '../../../components/ui/FotografiaPublicada'
import { diasSemana } from '../../../utils/formatoDatos'
import { adminApi } from '../api'
import type {
  CategoriaCatalogo,
  DetalleNegocioAdmin,
  EstadoPublicacion,
  HorarioVisitaAdmin,
  UbicacionAdmin,
} from '../types'

interface Props {
  idNegocio: number
  idUsuario?: number
}

function etiquetaPublicacion(estado: EstadoPublicacion): string {
  if (estado === 'publicado') return 'Publicado'
  if (estado === 'archivado') return 'Desactivado'
  return 'Pendiente'
}

function clasePublicacion(estado: EstadoPublicacion): string {
  if (estado === 'publicado') return 'admin-badge--ok'
  if (estado === 'archivado') return 'admin-badge--off'
  return 'admin-badge--warn'
}

function normalizarHoraInput(hora: string): string {
  return hora.length >= 5 ? hora.slice(0, 5) : hora
}

function normalizarHoraApi(hora: string): string {
  return hora.length === 5 ? `${hora}:00` : hora
}

/** Pantalla completa de inspección y edición a fondo de un negocio (/admin/usuarios/:idUsuario/negocios/:idNegocio). */
export default function AdminNegocioInspector({ idNegocio, idUsuario }: Props) {
  const [negocio, setNegocio] = useState<DetalleNegocioAdmin | null>(null)
  const [categoriasCatalogo, setCategoriasCatalogo] = useState<CategoriaCatalogo[]>([])
  const [ubicacionesLocalidad, setUbicacionesLocalidad] = useState<UbicacionAdmin[]>([])

  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [telefono, setTelefono] = useState('')
  const [precioMin, setPrecioMin] = useState('')
  const [precioMax, setPrecioMax] = useState('')
  const [idUbicacion, setIdUbicacion] = useState('')
  const [idsCategorias, setIdsCategorias] = useState<number[]>([])
  const [horarios, setHorarios] = useState<HorarioVisitaAdmin[]>([])
  const [motivoRechazo, setMotivoRechazo] = useState('')

  const [fotoUrl, setFotoUrl] = useState('')
  const [fotoArchivo, setFotoArchivo] = useState<File | null>(null)
  const [fotoAlt, setFotoAlt] = useState('')

  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const sincronizarFormulario = useCallback((detalle: DetalleNegocioAdmin) => {
    setTitulo(detalle.titulo)
    setDescripcion(detalle.descripcion ?? '')
    setTelefono(detalle.telefono ?? '')
    setPrecioMin(detalle.precioMinimoAprox !== null ? String(detalle.precioMinimoAprox) : '')
    setPrecioMax(detalle.precioMaximoAprox !== null ? String(detalle.precioMaximoAprox) : '')
    setIdUbicacion(String(detalle.ubicacion.idUbicacion))
    setIdsCategorias(detalle.categorias.map(c => c.idCategoria))
    setHorarios(detalle.horarios.map(h => ({
      diaSemana: h.diaSemana,
      horaApertura: normalizarHoraInput(h.horaApertura),
      horaCierre: normalizarHoraInput(h.horaCierre),
    })))
  }, [])

  const consultarTodo = useCallback(async (signal?: AbortSignal) => {
    const [detalle, categorias] = await Promise.all([
      adminApi.contenidos.obtenerNegocio(idNegocio, signal),
      adminApi.geografia.listarCategorias(signal).catch(() => [] as CategoriaCatalogo[]),
    ])
    const ubicaciones = await adminApi.geografia
      .listarUbicaciones(detalle.ubicacion.idLocalidad, signal)
      .catch(() => [detalle.ubicacion])
    return { detalle, categorias, ubicaciones }
  }, [idNegocio])

  const recargar = useCallback(async () => {
    const datos = await consultarTodo()
    setNegocio(datos.detalle)
    setCategoriasCatalogo(datos.categorias)
    setUbicacionesLocalidad(datos.ubicaciones)
    sincronizarFormulario(datos.detalle)
  }, [consultarTodo, sincronizarFormulario])

  useEffect(() => {
    const controller = new AbortController()
    let activo = true
    consultarTodo(controller.signal)
      .then(datos => {
        if (activo) {
          setNegocio(datos.detalle)
          setCategoriasCatalogo(datos.categorias)
          setUbicacionesLocalidad(datos.ubicaciones)
          sincronizarFormulario(datos.detalle)
          setError(null)
          setCargando(false)
        }
      })
      .catch(err => {
        if (activo && !controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'No se pudo cargar la ficha del negocio.')
          setCargando(false)
        }
      })
    return () => {
      activo = false
      controller.abort()
    }
  }, [consultarTodo, sincronizarFormulario])

  async function ejecutarAccion(accion: () => Promise<string>) {
    setError(null)
    setMensaje(null)
    setGuardando(true)
    try {
      const texto = await accion()
      await recargar()
      setMensaje(texto)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el cambio.')
    } finally {
      setGuardando(false)
    }
  }

  function alternarCategoria(idCategoria: number) {
    setIdsCategorias(actuales =>
      actuales.includes(idCategoria)
        ? actuales.filter(id => id !== idCategoria)
        : [...actuales, idCategoria],
    )
  }

  function guardarFicha(e: FormEvent) {
    e.preventDefault()
    if (!negocio) return
    void ejecutarAccion(async () => {
      await adminApi.contenidos.actualizarNegocio(negocio.idRecurso, {
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
        idUbicacion: Number(idUbicacion) || negocio.ubicacion.idUbicacion,
        telefono: telefono.trim() || null,
        precioMinimoAprox: precioMin.trim() ? Number(precioMin) : null,
        precioMaximoAprox: precioMax.trim() ? Number(precioMax) : null,
        idCategorias: idsCategorias,
      })
      return 'Ficha del negocio actualizada.'
    })
  }

  function alternarPublicacion() {
    if (!negocio) return
    const estaDesactivado = negocio.estadoPublicacion === 'archivado'
    void ejecutarAccion(async () => {
      if (estaDesactivado) {
        await adminApi.contenidos.publicar(negocio.idRecurso)
        return `Negocio "${negocio.titulo}" publicado.`
      }
      await adminApi.contenidos.archivar(negocio.idRecurso)
      return `Negocio "${negocio.titulo}" desactivado.`
    })
  }

  function alternarAbiertoHoy() {
    if (!negocio) return
    const nuevoValor = !negocio.abiertoHoy
    void ejecutarAccion(async () => {
      await adminApi.contenidos.cambiarEstadoDiaNegocio(negocio.idRecurso, nuevoValor)
      return nuevoValor ? 'Negocio marcado como abierto hoy.' : 'Negocio marcado como cerrado hoy.'
    })
  }

  function aprobar() {
    if (!negocio) return
    void ejecutarAccion(async () => {
      await adminApi.contenidos.aprobarNegocio(negocio.idRecurso)
      return `Negocio "${negocio.titulo}" aprobado y publicado.`
    })
  }

  function rechazar() {
    if (!negocio) return
    void ejecutarAccion(async () => {
      await adminApi.contenidos.rechazarNegocio(negocio.idRecurso, motivoRechazo.trim() || null)
      setMotivoRechazo('')
      return `Cambios de "${negocio.titulo}" rechazados.`
    })
  }

  function agregarHorario() {
    const diasUsados = new Set(horarios.map(h => h.diaSemana))
    const siguienteDia = [1, 2, 3, 4, 5, 6, 0].find(d => !diasUsados.has(d)) ?? 1
    setHorarios(actuales => [...actuales, { diaSemana: siguienteDia, horaApertura: '09:00', horaCierre: '18:00' }])
  }

  function actualizarHorario(indice: number, campo: keyof HorarioVisitaAdmin, valor: string | number) {
    setHorarios(actuales => actuales.map((h, i) => (i === indice ? { ...h, [campo]: valor } : h)))
  }

  function eliminarHorario(indice: number) {
    setHorarios(actuales => actuales.filter((_, i) => i !== indice))
  }

  function guardarHorarios(e: FormEvent) {
    e.preventDefault()
    if (!negocio) return
    void ejecutarAccion(async () => {
      await adminApi.contenidos.reemplazarHorarios(
        negocio.idRecurso,
        horarios.map(h => ({
          diaSemana: Number(h.diaSemana),
          horaApertura: normalizarHoraApi(h.horaApertura),
          horaCierre: normalizarHoraApi(h.horaCierre),
        })),
      )
      return 'Horarios de atención actualizados.'
    })
  }

  function subirFoto(e: FormEvent) {
    e.preventDefault()
    if (!negocio) return
    if (!fotoArchivo && !fotoUrl.trim()) {
      setError('Selecciona una imagen o escribe una URL de fotografía.')
      return
    }
    void ejecutarAccion(async () => {
      if (fotoArchivo) {
        await adminApi.contenidos.subirFotoArchivo(negocio.idRecurso, fotoArchivo, fotoAlt.trim() || negocio.titulo)
      } else {
        await adminApi.contenidos.agregarFotoUrl(negocio.idRecurso, {
          urlArchivo: fotoUrl.trim(),
          textoAlternativo: fotoAlt.trim() || negocio.titulo,
        })
      }
      setFotoArchivo(null)
      setFotoUrl('')
      setFotoAlt('')
      return 'Fotografía agregada al negocio.'
    })
  }

  function quitarFoto(idFotografia: number) {
    if (!negocio) return
    void ejecutarAccion(async () => {
      await adminApi.contenidos.quitarFoto(negocio.idRecurso, idFotografia)
      return 'Fotografía eliminada.'
    })
  }

  const rutaVolver = idUsuario ? `/admin/usuarios/${idUsuario}` : '/admin/contenidos'
  const etiquetaVolver = idUsuario ? '← Volver al usuario' : '← Volver a contenidos'

  return (
    <div className="admin-inspector-vista">
      <header className="admin-inspector-top">
        <div>
          <p className="admin-eyebrow">INSPECCIÓN DE NEGOCIO</p>
          <h1 id="admin-titulo">{negocio ? negocio.titulo : `Negocio #${idNegocio}`}</h1>
          {negocio && (
            <p className="admin-meta">
              ID #{negocio.idRecurso} · {negocio.ubicacion.localidad}, {negocio.ubicacion.municipio}
              {negocio.ubicacion.direccionReferencia ? ` · ${negocio.ubicacion.direccionReferencia}` : ''}
            </p>
          )}
        </div>
        <div className="admin-actions">
          <Link className="admin-btn" to={rutaVolver}>{etiquetaVolver}</Link>
          {negocio?.estadoPublicacion === 'publicado' && (
            <Link className="admin-btn" to={`/explorar/negocios/${negocio.idRecurso}`}>
              Ver ficha pública ↗
            </Link>
          )}
        </div>
      </header>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {mensaje && <p className="admin-status" role="status">{mensaje}</p>}
      {cargando && <p role="status">Cargando información del negocio…</p>}

      {!cargando && negocio && (
        <div className="admin-grid-2">
          <div className="admin-inspector-col">
            <section className="admin-card" aria-labelledby="negocio-estado-titulo">
              <div className="admin-item-head">
                <h2 id="negocio-estado-titulo">Estado y moderación</h2>
                <div className="admin-actions">
                  <span className={`admin-badge ${clasePublicacion(negocio.estadoPublicacion)}`}>
                    {etiquetaPublicacion(negocio.estadoPublicacion)}
                  </span>
                  <span className="admin-badge">Revisión: {negocio.estadoRevision}</span>
                  <span className={`admin-badge ${negocio.abiertoHoy ? 'admin-badge--ok' : 'admin-badge--off'}`}>
                    {negocio.abiertoHoy ? 'Abierto hoy' : 'Cerrado hoy'}
                  </span>
                </div>
              </div>

              {negocio.motivoRechazo && (
                <p className="admin-error">Motivo de rechazo anterior: {negocio.motivoRechazo}</p>
              )}

              <div className="admin-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn--primario"
                  disabled={guardando}
                  onClick={alternarPublicacion}
                >
                  {negocio.estadoPublicacion === 'archivado' ? 'Publicar negocio' : 'Desactivar negocio'}
                </button>
                <button
                  type="button"
                  className="admin-btn"
                  disabled={guardando}
                  onClick={alternarAbiertoHoy}
                >
                  {negocio.abiertoHoy ? 'Marcar cerrado hoy' : 'Marcar abierto hoy'}
                </button>
              </div>

              {negocio.estadoRevision === 'pendiente' && (
                <div className="admin-form">
                  <label>
                    Motivo de rechazo (opcional)
                    <input
                      value={motivoRechazo}
                      disabled={guardando}
                      onChange={e => setMotivoRechazo(e.target.value)}
                      placeholder="Indica qué debe corregir el colaborador"
                    />
                  </label>
                  <div className="admin-actions">
                    <button type="button" className="admin-btn admin-btn--primario" disabled={guardando} onClick={aprobar}>
                      Aprobar y publicar
                    </button>
                    <button type="button" className="admin-btn" disabled={guardando} onClick={rechazar}>
                      Rechazar cambios
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="admin-card" aria-labelledby="negocio-ficha-titulo">
              <h2 id="negocio-ficha-titulo">Editar ficha del negocio</h2>
              <form className="admin-form" onSubmit={guardarFicha}>
                <label>
                  Nombre del negocio
                  <input required value={titulo} disabled={guardando} onChange={e => setTitulo(e.target.value)} />
                </label>
                <label>
                  Descripción
                  <textarea value={descripcion} disabled={guardando} onChange={e => setDescripcion(e.target.value)} />
                </label>
                <label>
                  Teléfono
                  <input value={telefono} disabled={guardando} onChange={e => setTelefono(e.target.value)} placeholder="999 000 0000" />
                </label>
                <div className="admin-form admin-form--cols">
                  <label>
                    Precio mínimo aprox. (MXN)
                    <input type="number" min="0" step="1" value={precioMin} disabled={guardando} onChange={e => setPrecioMin(e.target.value)} />
                  </label>
                  <label>
                    Precio máximo aprox. (MXN)
                    <input type="number" min="0" step="1" value={precioMax} disabled={guardando} onChange={e => setPrecioMax(e.target.value)} />
                  </label>
                </div>
                {ubicacionesLocalidad.length > 0 && (
                  <label>
                    Ubicación registrada ({negocio.ubicacion.localidad})
                    <select value={idUbicacion} disabled={guardando} onChange={e => setIdUbicacion(e.target.value)}>
                      {ubicacionesLocalidad.map(u => (
                        <option key={u.idUbicacion} value={u.idUbicacion}>
                          #{u.idUbicacion} · {u.direccionReferencia || `${u.localidad} (${u.latitud.toFixed(4)}, ${u.longitud.toFixed(4)})`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {categoriasCatalogo.length > 0 && (
                  <div>
                    <span className="admin-meta"><strong>Categorías</strong></span>
                    <div className="admin-categorias-chips">
                      {categoriasCatalogo.map(c => {
                        const activa = idsCategorias.includes(c.idCategoria)
                        return (
                          <button
                            key={c.idCategoria}
                            type="button"
                            disabled={guardando}
                            aria-pressed={activa}
                            className={`admin-btn ${activa ? 'admin-btn--primario' : ''}`}
                            onClick={() => alternarCategoria(c.idCategoria)}
                          >
                            {c.nombre}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
                <div className="admin-actions">
                  <button type="submit" className="admin-btn admin-btn--primario" disabled={guardando}>
                    Guardar cambios del negocio
                  </button>
                </div>
              </form>
            </section>
          </div>

          <div className="admin-inspector-col">
            <section className="admin-card" aria-labelledby="negocio-horarios-titulo">
              <div className="admin-item-head">
                <h2 id="negocio-horarios-titulo">Horarios de atención ({horarios.length})</h2>
                <button type="button" className="admin-btn" disabled={guardando} onClick={agregarHorario}>
                  + Agregar día
                </button>
              </div>
              <form className="admin-form" onSubmit={guardarHorarios}>
                {horarios.length === 0 ? (
                  <p className="admin-meta">No hay horarios registrados todavía.</p>
                ) : (
                  horarios.map((h, indice) => (
                    <div key={`${h.diaSemana}-${indice}`} className="admin-horario-fila">
                      <select
                        aria-label={`Día del horario ${indice + 1}`}
                        value={h.diaSemana}
                        disabled={guardando}
                        onChange={e => actualizarHorario(indice, 'diaSemana', Number(e.target.value))}
                      >
                        {diasSemana.map((nombreDia, idx) => (
                          <option key={nombreDia} value={idx}>{nombreDia}</option>
                        ))}
                      </select>
                      <input
                        type="time"
                        aria-label={`Apertura del horario ${indice + 1}`}
                        value={h.horaApertura}
                        disabled={guardando}
                        onChange={e => actualizarHorario(indice, 'horaApertura', e.target.value)}
                      />
                      <input
                        type="time"
                        aria-label={`Cierre del horario ${indice + 1}`}
                        value={h.horaCierre}
                        disabled={guardando}
                        onChange={e => actualizarHorario(indice, 'horaCierre', e.target.value)}
                      />
                      <button
                        type="button"
                        className="admin-btn"
                        disabled={guardando}
                        onClick={() => eliminarHorario(indice)}
                      >
                        Quitar
                      </button>
                    </div>
                  ))
                )}
                <div className="admin-actions">
                  <button type="submit" className="admin-btn admin-btn--primario" disabled={guardando}>
                    Guardar horarios
                  </button>
                </div>
              </form>
            </section>

            <section className="admin-card" aria-labelledby="negocio-fotos-titulo">
              <h2 id="negocio-fotos-titulo">Fotografías ({negocio.fotografias.length})</h2>
              {negocio.fotografias.length === 0 ? (
                <p className="admin-meta">Este negocio todavía no tiene fotografías publicadas.</p>
              ) : (
                <ul className="admin-inspector-fotos" aria-label="Fotografías del negocio">
                  {negocio.fotografias.map(f => (
                    <li key={f.idFotografia} className="admin-inspector-foto-item">
                      <FotografiaPublicada compacta src={f.urlArchivo} alt={f.textoAlternativo || negocio.titulo} />
                      <div className="admin-inspector-foto-pie">
                        <span className="admin-meta">{f.textoAlternativo || `Foto #${f.idFotografia}`}</span>
                        <button
                          type="button"
                          className="admin-btn"
                          disabled={guardando}
                          onClick={() => quitarFoto(f.idFotografia)}
                        >
                          Quitar foto
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <form className="admin-form" onSubmit={subirFoto}>
                <label>
                  Subir archivo de imagen (JPG, PNG o WEBP)
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={guardando}
                    onChange={e => setFotoArchivo(e.target.files?.[0] ?? null)}
                  />
                </label>
                <label>
                  O pegar URL de fotografía
                  <input
                    type="url"
                    value={fotoUrl}
                    disabled={guardando}
                    onChange={e => setFotoUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </label>
                <label>
                  Descripción de la foto
                  <input
                    value={fotoAlt}
                    disabled={guardando}
                    onChange={e => setFotoAlt(e.target.value)}
                    placeholder="Fachada del negocio"
                  />
                </label>
                <div className="admin-actions">
                  <button type="submit" className="admin-btn admin-btn--primario" disabled={guardando}>
                    Agregar fotografía
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
