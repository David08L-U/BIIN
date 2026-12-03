import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import FotografiaPublicada from '../../../components/ui/FotografiaPublicada'
import VisorFotoFlotante, { type FotoVisor } from '../../../components/ui/VisorFotoFlotante'
import { diasSemana, fechaHora } from '../../../utils/formatoDatos'
import { adminApi } from '../api'
import type {
  CategoriaCatalogo,
  DetalleContenidoAdmin,
  EstadoEventoAdmin,
  EstadoPublicacion,
  HorarioVisitaAdmin,
  LocalidadCatalogo,
  UbicacionAdmin,
} from '../types'

interface Props {
  idContenido: number
  tipoEsperado?: 'lugar' | 'evento'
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

function aDatetimeLocal(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function aIsoDesdeLocal(valor: string): string {
  const d = new Date(valor)
  return Number.isNaN(d.getTime()) ? valor : d.toISOString()
}

function normalizarHoraInput(hora: string): string {
  return hora.length >= 5 ? hora.slice(0, 5) : hora
}

function normalizarHoraApi(hora: string): string {
  return hora.length === 5 ? `${hora}:00` : hora
}

/** Pantalla completa de edición + vista previa en vivo para Lugares y Eventos (/admin/lugares/:id y /admin/eventos/:id). */
export default function AdminContenidoInspector({ idContenido, tipoEsperado }: Props) {
  const [detalle, setDetalle] = useState<DetalleContenidoAdmin | null>(null)
  const [categoriasCatalogo, setCategoriasCatalogo] = useState<CategoriaCatalogo[]>([])
  const [localidades, setLocalidades] = useState<LocalidadCatalogo[]>([])
  const [ubicaciones, setUbicaciones] = useState<UbicacionAdmin[]>([])

  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [idLocalidad, setIdLocalidad] = useState('')
  const [idUbicacion, setIdUbicacion] = useState('')
  const [idsCategorias, setIdsCategorias] = useState<number[]>([])

  // Campos de lugar
  const [costoAcceso, setCostoAcceso] = useState('')
  const [condicionesAcceso, setCondicionesAcceso] = useState('')
  const [horarios, setHorarios] = useState<HorarioVisitaAdmin[]>([])

  // Campos de evento
  const [inicioLocal, setInicioLocal] = useState('')
  const [finLocal, setFinLocal] = useState('')
  const [costoEntrada, setCostoEntrada] = useState('')
  const [contactoOrganizador, setContactoOrganizador] = useState('')
  const [estadoEvento, setEstadoEvento] = useState<EstadoEventoAdmin>('programado')

  // Fotos
  const [fotoUrl, setFotoUrl] = useState('')
  const [fotoArchivo, setFotoArchivo] = useState<File | null>(null)
  const [fotoAlt, setFotoAlt] = useState('')
  const [visor, setVisor] = useState<{ fotos: FotoVisor[]; indice: number } | null>(null)

  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const sincronizar = useCallback((d: DetalleContenidoAdmin) => {
    setTitulo(d.titulo)
    setDescripcion(d.descripcion ?? '')
    setIdLocalidad(d.ubicacion ? String(d.ubicacion.idLocalidad) : '')
    setIdUbicacion(d.ubicacion ? String(d.ubicacion.idUbicacion) : '')
    setIdsCategorias(d.categorias.map(c => c.idCategoria))
    setCostoAcceso(d.costoAcceso !== null ? String(d.costoAcceso) : '')
    setCondicionesAcceso(d.condicionesAcceso ?? '')
    setHorarios(d.horarios.map(h => ({
      diaSemana: h.diaSemana,
      horaApertura: normalizarHoraInput(h.horaApertura),
      horaCierre: normalizarHoraInput(h.horaCierre),
    })))
    setInicioLocal(aDatetimeLocal(d.inicioEvento))
    setFinLocal(aDatetimeLocal(d.finEvento))
    setCostoEntrada(d.costoEntrada !== null ? String(d.costoEntrada) : '')
    setContactoOrganizador(d.contactoOrganizador ?? '')
    setEstadoEvento(d.estadoEvento ?? 'programado')
  }, [])

  const consultarTodo = useCallback(async (signal?: AbortSignal) => {
    const [d, cats, locs] = await Promise.all([
      adminApi.contenidos.obtenerDetalle(idContenido, signal),
      adminApi.geografia.listarCategorias(signal).catch(() => [] as CategoriaCatalogo[]),
      adminApi.geografia.listarLocalidades(undefined, signal).catch(() => [] as LocalidadCatalogo[]),
    ])
    const ubs = d.ubicacion
      ? await adminApi.geografia.listarUbicaciones(d.ubicacion.idLocalidad, signal).catch(() => [d.ubicacion!])
      : []
    return { d, cats, locs, ubs }
  }, [idContenido])

  const recargar = useCallback(async () => {
    const datos = await consultarTodo()
    setDetalle(datos.d)
    setCategoriasCatalogo(datos.cats)
    setLocalidades(datos.locs)
    setUbicaciones(datos.ubs)
    sincronizar(datos.d)
  }, [consultarTodo, sincronizar])

  useEffect(() => {
    const controller = new AbortController()
    let activo = true
    consultarTodo(controller.signal)
      .then(datos => {
        if (activo) {
          setDetalle(datos.d)
          setCategoriasCatalogo(datos.cats)
          setLocalidades(datos.locs)
          setUbicaciones(datos.ubs)
          sincronizar(datos.d)
          setError(null)
          setCargando(false)
        }
      })
      .catch(err => {
        if (activo && !controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'No se pudo cargar el contenido.')
          setCargando(false)
        }
      })
    return () => {
      activo = false
      controller.abort()
    }
  }, [consultarTodo, sincronizar])

  function cambiarLocalidad(nuevaLoc: string) {
    setIdLocalidad(nuevaLoc)
    const idLoc = Number(nuevaLoc)
    if (!idLoc) return
    void adminApi.geografia.listarUbicaciones(idLoc)
      .then(lista => {
        setUbicaciones(lista)
        if (lista.length > 0) setIdUbicacion(String(lista[0].idUbicacion))
      })
      .catch(() => {})
  }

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

  const esEvento = (detalle?.tipo ?? tipoEsperado) === 'evento'
  const categoriasSeleccionadasNombres = useMemo(() => {
    if (categoriasCatalogo.length > 0) {
      return categoriasCatalogo.filter(c => idsCategorias.includes(c.idCategoria)).map(c => c.nombre)
    }
    return detalle?.categorias.map(c => c.nombre) ?? []
  }, [categoriasCatalogo, idsCategorias, detalle])

  const ubicacionActiva = useMemo(() => {
    const idUb = Number(idUbicacion)
    return ubicaciones.find(u => u.idUbicacion === idUb) ?? detalle?.ubicacion ?? null
  }, [ubicaciones, idUbicacion, detalle])

  function guardarFicha(e: FormEvent) {
    e.preventDefault()
    if (!detalle) return
    const idUb = Number(idUbicacion) || detalle.ubicacion?.idUbicacion || 1
    void ejecutarAccion(async () => {
      if (esEvento) {
        await adminApi.contenidos.actualizarEvento(detalle.idRecurso, {
          titulo: titulo.trim(),
          descripcion: descripcion.trim() || null,
          idUbicacion: idUb,
          inicio: aIsoDesdeLocal(inicioLocal),
          fin: aIsoDesdeLocal(finLocal),
          costoEntrada: costoEntrada.trim() ? Number(costoEntrada) : null,
          contactoOrganizador: contactoOrganizador.trim() || null,
          idCategorias: idsCategorias,
        })
        return 'Ficha del evento actualizada.'
      }
      await adminApi.contenidos.actualizarLugar(detalle.idRecurso, {
        titulo: titulo.trim(),
        descripcion: descripcion.trim() || null,
        idUbicacion: idUb,
        costoAcceso: costoAcceso.trim() ? Number(costoAcceso) : null,
        condicionesAcceso: condicionesAcceso.trim() || null,
        idCategorias: idsCategorias,
      })
      return 'Ficha del lugar actualizada.'
    })
  }

  function alternarPublicacion() {
    if (!detalle) return
    const estaDesactivado = detalle.estadoPublicacion === 'archivado'
    void ejecutarAccion(async () => {
      if (estaDesactivado) {
        await adminApi.contenidos.publicar(detalle.idRecurso)
        return `«${detalle.titulo}» publicado.`
      }
      await adminApi.contenidos.archivar(detalle.idRecurso)
      return `«${detalle.titulo}» desactivado.`
    })
  }

  function cambiarEstadoEvento(nuevo: EstadoEventoAdmin) {
    if (!detalle) return
    void ejecutarAccion(async () => {
      await adminApi.contenidos.cambiarEstadoEvento(detalle.idRecurso, nuevo)
      return `Estado del evento actualizado a ${nuevo}.`
    })
  }

  function guardarHorarios(e: FormEvent) {
    e.preventDefault()
    if (!detalle) return
    void ejecutarAccion(async () => {
      await adminApi.contenidos.reemplazarHorarios(
        detalle.idRecurso,
        horarios.map(h => ({
          diaSemana: Number(h.diaSemana),
          horaApertura: normalizarHoraApi(h.horaApertura),
          horaCierre: normalizarHoraApi(h.horaCierre),
        })),
      )
      return 'Horarios de visita actualizados.'
    })
  }

  function subirFoto(e: FormEvent) {
    e.preventDefault()
    if (!detalle) return
    if (!fotoArchivo && !fotoUrl.trim()) {
      setError('Selecciona una imagen o pega una URL.')
      return
    }
    void ejecutarAccion(async () => {
      if (fotoArchivo) {
        await adminApi.contenidos.subirFotoArchivo(detalle.idRecurso, fotoArchivo, fotoAlt.trim() || titulo || detalle.titulo)
      } else {
        await adminApi.contenidos.agregarFotoUrl(detalle.idRecurso, {
          urlArchivo: fotoUrl.trim(),
          textoAlternativo: fotoAlt.trim() || titulo || detalle.titulo,
        })
      }
      setFotoArchivo(null)
      setFotoUrl('')
      setFotoAlt('')
      return 'Fotografía agregada.'
    })
  }

  function quitarFoto(idFotografia: number) {
    if (!detalle) return
    void ejecutarAccion(async () => {
      await adminApi.contenidos.quitarFoto(detalle.idRecurso, idFotografia)
      return 'Fotografía eliminada.'
    })
  }

  const fotosGaleria: FotoVisor[] = (detalle?.fotografias ?? []).map(f => ({
    src: f.urlArchivo,
    alt: f.textoAlternativo || titulo || 'Fotografía',
  }))
  const fotoPortada = detalle?.fotografias[0]
  const costoPreview = esEvento ? costoEntrada : costoAcceso
  const urlPublica = esEvento ? `/explorar/eventos/${idContenido}` : `/explorar/lugares/${idContenido}`

  return (
    <div className="admin-inspector-vista">
      <header className="admin-inspector-top">
        <div>
          <p className="admin-eyebrow">{esEvento ? 'CONTENIDOS · EDITOR DE EVENTO' : 'CONTENIDOS · EDITOR DE LUGAR TURÍSTICO'}</p>
          <h1 id="admin-titulo">{detalle ? detalle.titulo : `Contenido #${idContenido}`}</h1>
          {ubicacionActiva && (
            <p className="admin-meta">
              ID #{idContenido} · {ubicacionActiva.localidad}, {ubicacionActiva.municipio}
              {ubicacionActiva.direccionReferencia ? ` · ${ubicacionActiva.direccionReferencia}` : ''}
            </p>
          )}
        </div>
        <div className="admin-actions">
          <Link className="admin-btn" to="/admin/contenidos">← Volver a contenidos</Link>
          {detalle?.estadoPublicacion === 'publicado' && (
            <Link className="admin-btn" to={urlPublica}>Ver ficha pública ↗</Link>
          )}
        </div>
      </header>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {mensaje && <p className="admin-status" role="status">{mensaje}</p>}
      {cargando && <p role="status">Cargando editor de contenido…</p>}

      {!cargando && detalle && (
        <div className="admin-grid-2">
          <div className="admin-inspector-col">
            <section className="admin-card" aria-labelledby="contenido-estado-titulo">
              <div className="admin-item-head">
                <h2 id="contenido-estado-titulo">Publicación y estado</h2>
                <div className="admin-actions">
                  <span className={`admin-badge ${clasePublicacion(detalle.estadoPublicacion)}`}>
                    {etiquetaPublicacion(detalle.estadoPublicacion)}
                  </span>
                  {esEvento && (
                    <span className={`admin-badge ${estadoEvento === 'programado' ? 'admin-badge--ok' : estadoEvento === 'cancelado' ? 'admin-badge--off' : 'admin-badge--warn'}`}>
                      {estadoEvento}
                    </span>
                  )}
                </div>
              </div>
              <div className="admin-actions">
                <button type="button" className="admin-btn admin-btn--primario" disabled={guardando} onClick={alternarPublicacion}>
                  {detalle.estadoPublicacion === 'archivado' ? 'Publicar ahora' : detalle.estadoPublicacion === 'pendiente' ? 'Publicar ahora' : 'Desactivar'}
                </button>
                {esEvento && (['programado', 'cancelado', 'finalizado'] as const).map(est => (
                  <button
                    key={est}
                    type="button"
                    disabled={guardando || estadoEvento === est}
                    className={`admin-btn ${estadoEvento === est ? 'admin-btn--primario' : ''}`}
                    onClick={() => cambiarEstadoEvento(est)}
                  >
                    {est}
                  </button>
                ))}
              </div>
            </section>

            <section className="admin-card" aria-labelledby="contenido-ficha-titulo">
              <h2 id="contenido-ficha-titulo">Editar información pública</h2>
              <form className="admin-form" onSubmit={guardarFicha}>
                <label>
                  Título visible para viajeros
                  <input required value={titulo} disabled={guardando} onChange={e => setTitulo(e.target.value)} />
                </label>
                <label>
                  Descripción
                  <textarea rows={4} value={descripcion} disabled={guardando} onChange={e => setDescripcion(e.target.value)} placeholder="Describe qué hace especial este lugar o evento…" />
                </label>

                {esEvento ? (
                  <>
                    <div className="admin-form admin-form--cols">
                      <label>
                        Inicio del evento
                        <input type="datetime-local" required value={inicioLocal} disabled={guardando} onChange={e => setInicioLocal(e.target.value)} />
                      </label>
                      <label>
                        Fin del evento
                        <input type="datetime-local" required value={finLocal} disabled={guardando} onChange={e => setFinLocal(e.target.value)} />
                      </label>
                    </div>
                    <div className="admin-form admin-form--cols">
                      <label>
                        Costo de entrada (MXN, vacío = gratis)
                        <input type="number" min="0" step="1" value={costoEntrada} disabled={guardando} onChange={e => setCostoEntrada(e.target.value)} />
                      </label>
                      <label>
                        Contacto del organizador
                        <input value={contactoOrganizador} disabled={guardando} onChange={e => setContactoOrganizador(e.target.value)} placeholder="Teléfono, correo o redes" />
                      </label>
                    </div>
                  </>
                ) : (
                  <>
                    <label>
                      Costo de acceso (MXN, vacío = entrada libre)
                      <input type="number" min="0" step="1" value={costoAcceso} disabled={guardando} onChange={e => setCostoAcceso(e.target.value)} />
                    </label>
                    <label>
                      Condiciones o recomendaciones de acceso
                      <textarea rows={3} value={condicionesAcceso} disabled={guardando} onChange={e => setCondicionesAcceso(e.target.value)} placeholder="Ej. Uso obligatorio de chaleco, bloqueador biodegradable, pago en efectivo…" />
                    </label>
                  </>
                )}

                {localidades.length > 0 && (
                  <label>
                    Localidad
                    <select value={idLocalidad} disabled={guardando} onChange={e => cambiarLocalidad(e.target.value)}>
                      <option value="">Selecciona localidad…</option>
                      {localidades.map(l => (
                        <option key={l.idLocalidad} value={l.idLocalidad}>{l.nombre} ({l.municipio})</option>
                      ))}
                    </select>
                  </label>
                )}

                {ubicaciones.length > 0 && (
                  <label>
                    Ubicación exacta
                    <select value={idUbicacion} disabled={guardando} onChange={e => setIdUbicacion(e.target.value)}>
                      {ubicaciones.map(u => (
                        <option key={u.idUbicacion} value={u.idUbicacion}>
                          #{u.idUbicacion} · {u.direccionReferencia || `${u.localidad} (${u.latitud.toFixed(4)}, ${u.longitud.toFixed(4)})`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {categoriasCatalogo.length > 0 && (
                  <div>
                    <span className="admin-meta"><strong>Categorías visibles</strong></span>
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
                            onClick={() => setIdsCategorias(prev => prev.includes(c.idCategoria) ? prev.filter(id => id !== c.idCategoria) : [...prev, c.idCategoria])}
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
                    Guardar cambios
                  </button>
                </div>
              </form>
            </section>

            {!esEvento && (
              <section className="admin-card" aria-labelledby="contenido-horarios-titulo">
                <div className="admin-item-head">
                  <h2 id="contenido-horarios-titulo">Horarios de visita ({horarios.length})</h2>
                  <button
                    type="button"
                    className="admin-btn"
                    disabled={guardando}
                    onClick={() => {
                      const usados = new Set(horarios.map(h => h.diaSemana))
                      const dia = [1, 2, 3, 4, 5, 6, 0].find(d => !usados.has(d)) ?? 1
                      setHorarios(prev => [...prev, { diaSemana: dia, horaApertura: '09:00', horaCierre: '17:00' }])
                    }}
                  >
                    + Agregar día
                  </button>
                </div>
                <form className="admin-form" onSubmit={guardarHorarios}>
                  {horarios.length === 0 ? (
                    <p className="admin-meta">Sin horarios registrados.</p>
                  ) : (
                    horarios.map((h, i) => (
                      <div key={`${h.diaSemana}-${i}`} className="admin-horario-fila">
                        <select aria-label={`Día del horario ${i + 1}`} value={h.diaSemana} disabled={guardando} onChange={e => setHorarios(prev => prev.map((it, idx) => idx === i ? { ...it, diaSemana: Number(e.target.value) } : it))}>
                          {diasSemana.map((n, d) => <option key={n} value={d}>{n}</option>)}
                        </select>
                        <input type="time" aria-label={`Apertura del horario ${i + 1}`} value={h.horaApertura} disabled={guardando} onChange={e => setHorarios(prev => prev.map((it, idx) => idx === i ? { ...it, horaApertura: e.target.value } : it))} />
                        <input type="time" aria-label={`Cierre del horario ${i + 1}`} value={h.horaCierre} disabled={guardando} onChange={e => setHorarios(prev => prev.map((it, idx) => idx === i ? { ...it, horaCierre: e.target.value } : it))} />
                        <button type="button" className="admin-btn" disabled={guardando} onClick={() => setHorarios(prev => prev.filter((_, idx) => idx !== i))}>Quitar</button>
                      </div>
                    ))
                  )}
                  <div className="admin-actions">
                    <button type="submit" className="admin-btn admin-btn--primario" disabled={guardando}>Guardar horarios</button>
                  </div>
                </form>
              </section>
            )}

            <section className="admin-card" aria-labelledby="contenido-fotos-titulo">
              <h2 id="contenido-fotos-titulo">Fotografías ({detalle.fotografias.length})</h2>
              {detalle.fotografias.length === 0 ? (
                <p className="admin-meta">Todavía no hay fotografías cargadas.</p>
              ) : (
                <ul className="admin-inspector-fotos" aria-label="Fotografías del contenido">
                  {detalle.fotografias.map((f, idx) => (
                    <li key={f.idFotografia} className="admin-inspector-foto-item">
                      <button
                        type="button"
                        className="opinion-foto-btn"
                        aria-label={`Ampliar foto ${idx + 1}`}
                        onClick={() => setVisor({ fotos: fotosGaleria, indice: idx })}
                      >
                        <FotografiaPublicada compacta src={f.urlArchivo} alt={f.textoAlternativo || titulo} />
                      </button>
                      <div className="admin-inspector-foto-pie">
                        <span className="admin-meta">{f.textoAlternativo || `Foto #${f.idFotografia}`}</span>
                        <button type="button" className="admin-btn" disabled={guardando} onClick={() => quitarFoto(f.idFotografia)}>
                          Quitar foto
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <form className="admin-form" onSubmit={subirFoto}>
                <label>
                  Subir imagen (JPG, PNG o WEBP, máx. 5 MB)
                  <input type="file" accept="image/jpeg,image/png,image/webp" disabled={guardando} onChange={e => setFotoArchivo(e.target.files?.[0] ?? null)} />
                </label>
                <label>
                  O pegar URL de fotografía
                  <input type="url" value={fotoUrl} disabled={guardando} onChange={e => setFotoUrl(e.target.value)} placeholder="https://..." />
                </label>
                <label>
                  Descripción de la fotografía
                  <input value={fotoAlt} disabled={guardando} onChange={e => setFotoAlt(e.target.value)} placeholder="Vista principal del lugar" />
                </label>
                <div className="admin-actions">
                  <button type="submit" className="admin-btn admin-btn--primario" disabled={guardando}>Agregar fotografía</button>
                </div>
              </form>
            </section>
          </div>

          <aside className="admin-inspector-col" aria-label="Vista previa de cómo lo verá el viajero">
            <section className="admin-card admin-preview-publica">
              <p className="admin-eyebrow">VISTA PREVIA · ASÍ LO VERÁ EL VIAJERO</p>
              {fotoPortada ? (
                <button
                  type="button"
                  className="opinion-foto-btn admin-preview-portada"
                  aria-label="Ampliar fotografía principal"
                  onClick={() => setVisor({ fotos: fotosGaleria, indice: 0 })}
                >
                  <FotografiaPublicada src={fotoPortada.urlArchivo} alt={fotoPortada.textoAlternativo || titulo} />
                </button>
              ) : (
                <div className="admin-preview-sin-foto">Sin fotografía de portada todavía</div>
              )}

              <div className="admin-actions">
                <span className="admin-badge">{esEvento ? 'Evento cultural' : 'Lugar turístico'}</span>
                {categoriasSeleccionadasNombres.map(nombreCat => (
                  <span key={nombreCat} className="admin-badge">{nombreCat}</span>
                ))}
                {esEvento && (
                  <span className={`admin-badge ${estadoEvento === 'programado' ? 'admin-badge--ok' : 'admin-badge--off'}`}>
                    {estadoEvento}
                  </span>
                )}
              </div>

              <h2>{titulo || 'Sin título'}</h2>
              <p className="admin-meta">
                {ubicacionActiva
                  ? `${ubicacionActiva.localidad}, ${ubicacionActiva.municipio}${ubicacionActiva.direccionReferencia ? ` · ${ubicacionActiva.direccionReferencia}` : ''}`
                  : 'Ubicación por definir'}
              </p>

              <p className="admin-preview-precio">
                <strong>{costoPreview.trim() && Number(costoPreview) > 0 ? `$${Number(costoPreview).toLocaleString('es-MX')} MXN` : 'Entrada libre'}</strong>
              </p>

              {esEvento && (inicioLocal || finLocal) && (
                <div className="admin-item">
                  <strong>Fecha y horario del evento</strong>
                  <p className="admin-meta">
                    {inicioLocal ? `Inicio: ${fechaHora(aIsoDesdeLocal(inicioLocal))}` : 'Inicio sin definir'}
                    {finLocal ? ` · Fin: ${fechaHora(aIsoDesdeLocal(finLocal))}` : ''}
                  </p>
                  {contactoOrganizador && <p className="admin-meta">Organizador: {contactoOrganizador}</p>}
                </div>
              )}

              <p className="admin-preview-desc">{descripcion || 'Agrega una descripción clara para que el viajero sepa qué esperar al visitar.'}</p>

              {!esEvento && condicionesAcceso && (
                <div className="admin-item">
                  <strong>Condiciones y recomendaciones de acceso</strong>
                  <p className="admin-meta">{condicionesAcceso}</p>
                </div>
              )}

              {!esEvento && (
                <div className="admin-item">
                  <strong>Horarios de visita</strong>
                  {horarios.length === 0 ? (
                    <p className="admin-meta">Sin horarios publicados.</p>
                  ) : (
                    <ul className="admin-preview-horarios">
                      {[1, 2, 3, 4, 5, 6, 0].map(dia => {
                        const delDia = horarios.filter(h => h.diaSemana === dia)
                        return (
                          <li key={dia}>
                            <span>{diasSemana[dia]}</span>
                            <strong>{delDia.length ? delDia.map(h => `${h.horaApertura} – ${h.horaCierre}`).join(' / ') : 'Cerrado'}</strong>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )}
            </section>
          </aside>
        </div>
      )}

      {visor && (
        <VisorFotoFlotante
          fotos={visor.fotos}
          indice={visor.indice}
          onCambiarIndice={nuevo => setVisor(actual => (actual ? { ...actual, indice: nuevo } : null))}
          onCerrar={() => setVisor(null)}
        />
      )}
    </div>
  )
}
