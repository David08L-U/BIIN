import { useEffect, useState, type FormEvent } from 'react'
import HorariosNegocio from './HorariosNegocio'
import VisorFotoFlotante, { type FotoVisor } from '../../../components/ui/VisorFotoFlotante'
import { diasSemana, fechaHora } from '../../../utils/formatoDatos'
import { estadoNegocio, useHoraNegocio, validarHorarios } from '../../../utils/estadoNegocio'
import type {
  ActualizarNegocioColaboradorPayload,
  DetallesGiro,
  HorarioVisitaColaborador,
  NegocioColaborador,
} from '../types'

type ModoEditor = 'ficha' | 'horarios' | 'fotos' | null

const ETIQUETA_PUBLICACION = {
  publicado: 'Publicado en BIIN',
  pendiente: 'Pendiente de publicación',
  archivado: 'Archivado',
} as const

const ETIQUETA_REVISION = {
  borrador: 'Borrador',
  pendiente: 'En revisión por el admin',
  aprobado: 'Revisión aprobada',
  rechazado: 'Cambios rechazados',
} as const

const ORDEN_SEMANA = [1, 2, 3, 4, 5, 6, 0]

function diaHoyYucatan(ahora: Date): number {
  const dia = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Merida', weekday: 'short' }).format(ahora)
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(dia)
}

function formatoPrecios(negocio: NegocioColaborador): string {
  const min = negocio.precioMinimoAprox
  const max = negocio.precioMaximoAprox
  if (min !== null && max !== null) return `$${min.toLocaleString('es-MX')} – $${max.toLocaleString('es-MX')} MXN`
  if (min !== null) return `Desde $${min.toLocaleString('es-MX')} MXN`
  if (max !== null) return `Hasta $${max.toLocaleString('es-MX')} MXN`
  if (negocio.detallesGiro?.rangoPrecio) return negocio.detallesGiro.rangoPrecio
  return 'Sin confirmar'
}

function formatoPago(detalles: DetallesGiro | null): string {
  if (detalles?.aceptaTarjeta === true) return 'Efectivo y tarjeta'
  if (detalles?.aceptaTarjeta === false) return 'Solo efectivo'
  return 'Sin especificar'
}

function turnosDelDia(horarios: HorarioVisitaColaborador[], dia: number): string {
  const lista = horarios
    .filter(h => h.diaSemana === dia)
    .sort((a, b) => a.horaApertura.localeCompare(b.horaApertura))
    .map(h => `${h.horaApertura.slice(0, 5)} – ${h.horaCierre.slice(0, 5)}`)
  return lista.length ? lista.join(' / ') : 'Cerrado'
}

function calcularCompletitud(negocio: NegocioColaborador) {
  const tieneBasicos = Boolean(negocio.titulo.trim() && negocio.descripcion?.trim() && negocio.telefono?.trim())
  const tieneDireccion = Boolean(negocio.ubicacion.direccionReferencia?.trim())
  const tienePrecios =
    negocio.precioMinimoAprox !== null ||
    negocio.precioMaximoAprox !== null ||
    Boolean(negocio.detallesGiro?.rangoPrecio?.trim())
  const tieneHorarios = negocio.horarios.length > 0
  const tieneFotos = negocio.fotografias.length > 0
  const tieneDestacados = Boolean(negocio.detallesGiro?.platillosDestacados?.trim())

  let puntos = 0
  if (negocio.titulo.trim()) puntos += 10
  if (negocio.descripcion?.trim()) puntos += 10
  if (negocio.telefono?.trim()) puntos += 15
  if (tieneDireccion) puntos += 10
  if (tienePrecios) puntos += 15
  if (tieneHorarios) puntos += 15
  if (tieneFotos) puntos += 15
  if (tieneDestacados) puntos += 10

  const consejos: Array<{ id: string; completo: boolean; texto: string; destino: Exclude<ModoEditor, null> }> = [
    {
      id: 'basicos',
      completo: tieneBasicos,
      texto: tieneBasicos
        ? 'Nombre, descripción y teléfono completos'
        : 'Completa descripción y teléfono de contacto',
      destino: 'ficha',
    },
    {
      id: 'horarios',
      completo: tieneHorarios,
      texto: tieneHorarios ? 'Horarios semanales configurados' : 'Configura tus horarios semanales',
      destino: 'horarios',
    },
    {
      id: 'fotos',
      completo: tieneFotos,
      texto: tieneFotos
        ? `${negocio.fotografias.length} ${negocio.fotografias.length === 1 ? 'fotografía publicada' : 'fotografías publicadas'}`
        : 'Sube fotografías de tu fachada y platillos',
      destino: 'fotos',
    },
    {
      id: 'destacados',
      completo: tieneDestacados,
      texto: tieneDestacados
        ? 'Platillos o productos destacados publicados'
        : 'Agrega platillos destacados para destacar en búsquedas',
      destino: 'ficha',
    },
  ]

  return { porcentaje: Math.min(100, puntos), consejos }
}

export default function PanelNegocioColaborador({
  negocio,
  guardando,
  onAlternarDia,
  onGuardar,
  onSubirFoto,
  onQuitarFoto,
}: {
  negocio: NegocioColaborador
  guardando: boolean
  onAlternarDia: () => void
  onGuardar: (payload: ActualizarNegocioColaboradorPayload) => Promise<boolean>
  onSubirFoto: (archivo: File, texto?: string) => Promise<void>
  onQuitarFoto: (idFotografia: number) => Promise<void>
}) {
  const ahora = useHoraNegocio()
  const hoy = diaHoyYucatan(ahora)
  const [modoEditor, setModoEditor] = useState<ModoEditor>(null)
  const [visor, setVisor] = useState<{ fotos: FotoVisor[]; indice: number } | null>(null)

  const fotosOrdenadas = [...negocio.fotografias].sort((a, b) => a.orden - b.orden)
  const fotoPrincipal = fotosOrdenadas[0]
  const galeriaNegocio: FotoVisor[] = fotosOrdenadas.map(f => ({
    src: f.urlArchivo,
    alt: f.textoAlternativo || negocio.titulo,
  }))

  const actividad = negocio.actividad ?? {
    promedioCalificacion: null,
    totalOpiniones: 0,
    totalFavoritos: 0,
    opinionesRecientes: [],
  }

  const estadoLive = estadoNegocio(negocio, ahora)
  const horarioHoy = turnosDelDia(negocio.horarios, hoy)
  const etiquetaHorarioHero =
    estadoLive === 'Abierto ahora' && horarioHoy !== 'Cerrado'
      ? `Abierto ahora (${horarioHoy})`
      : estadoLive

  const ubicacionTexto =
    negocio.ubicacion.localidad === negocio.ubicacion.municipio
      ? `${negocio.ubicacion.localidad}, Yucatán`
      : `${negocio.ubicacion.localidad}, ${negocio.ubicacion.municipio}`
  const categoriasTexto = negocio.categorias.map(c => c.nombre).join(' · ')
  const { porcentaje, consejos } = calcularCompletitud(negocio)

  useEffect(() => {
    if (!modoEditor) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !guardando) setModoEditor(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modoEditor, guardando])

  return (
    <div className="colab-dashboard">
      {/* Tarjeta principal Hero */}
      <article className="colab-tarjeta colab-hero">
        <div className="colab-hero-grid">
          <div className="colab-hero-media">
            {fotoPrincipal ? (
              <button
                type="button"
                className="colab-hero-foto-btn"
                aria-label={`Ampliar fotografía principal de ${negocio.titulo}`}
                onClick={() => setVisor({ fotos: galeriaNegocio, indice: 0 })}
              >
                <img
                  src={fotoPrincipal.urlArchivo}
                  alt={fotoPrincipal.textoAlternativo || negocio.titulo}
                  className="colab-hero-foto"
                />
                <span className="colab-hero-foto-conteo">
                  {fotosOrdenadas.length} {fotosOrdenadas.length === 1 ? 'foto' : 'fotos'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="colab-hero-foto-vacia"
                onClick={() => setModoEditor('fotos')}
              >
                <span className="biin-icon notranslate" translate="no" aria-hidden="true">add_a_photo</span>
                <span>Fotografía principal</span>
                <span className="colab-hero-foto-conteo">0 fotos</span>
              </button>
            )}
          </div>

          <div className="colab-hero-info">
            <div className="colab-hero-top">
              <div>
                <h2 className="colab-hero-titulo">{negocio.titulo}</h2>
                <p className="colab-meta">
                  {ubicacionTexto}
                  {categoriasTexto ? ` · ${categoriasTexto}` : ''}
                </p>
              </div>
              <button
                type="button"
                className={`colab-switch-pill ${negocio.abiertoHoy ? 'abierto' : 'cerrado'}`}
                aria-pressed={negocio.abiertoHoy}
                disabled={guardando}
                onClick={onAlternarDia}
              >
                <span className="colab-dot" aria-hidden="true" />
                {negocio.abiertoHoy ? 'Abierto hoy' : 'Cerrado hoy'}
              </button>
            </div>

            <div className="colab-badges" role="status">
              <span className={`colab-badge colab-badge-pub-${negocio.estadoPublicacion}`}>
                {ETIQUETA_PUBLICACION[negocio.estadoPublicacion]}
              </span>
              <span className={`colab-badge colab-badge-${negocio.estadoRevision}`}>
                {ETIQUETA_REVISION[negocio.estadoRevision]}
              </span>
              <span
                className={`colab-badge ${
                  estadoLive === 'Abierto ahora'
                    ? 'colab-badge-horario-abierto'
                    : estadoLive === 'Cerrado temporalmente hoy'
                      ? 'colab-badge-rechazado'
                      : 'colab-badge-giro'
                }`}
              >
                {etiquetaHorarioHero}
              </span>
            </div>

            <div className="colab-hero-acciones">
              <button
                type="button"
                className="colab-btn-primario colab-btn-sm"
                onClick={() => setModoEditor('ficha')}
              >
                Editar ficha
              </button>
              <button
                type="button"
                className="colab-btn-secundario colab-btn-sm"
                onClick={() => setModoEditor('horarios')}
              >
                Ajustar horarios
              </button>
              <button
                type="button"
                className="colab-btn-secundario colab-btn-sm"
                onClick={() => setModoEditor('fotos')}
              >
                Gestionar fotos
              </button>
              {negocio.estadoPublicacion === 'publicado' && (
                <a
                  className="colab-btn-secundario colab-btn-sm"
                  href={`/explorar/negocio/${negocio.idRecurso}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Ver ficha pública ↗
                </a>
              )}
            </div>
          </div>
        </div>

        {negocio.estadoRevision === 'rechazado' && negocio.motivoRechazo && (
          <div className="colab-rechazo colab-rechazo-bar" role="alert">
            <div>
              <strong>Motivo del administrador:</strong> {negocio.motivoRechazo}
            </div>
            <button
              type="button"
              className="colab-btn-secundario colab-btn-sm"
              onClick={() => setModoEditor('ficha')}
            >
              Corregir ficha
            </button>
          </div>
        )}
      </article>

      {/* Fila de 4 KPIs conectados a la base de datos */}
      <section className="colab-kpis" aria-label="Indicadores del negocio">
        <article className="colab-tarjeta colab-kpi">
          <p className="colab-kpi-etiqueta">Calificación de viajeros</p>
          <p className="colab-kpi-valor">
            {actividad.promedioCalificacion !== null ? (
              <>
                {actividad.promedioCalificacion.toLocaleString('es-MX', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{' '}
                <span className="colab-kpi-estrella" aria-hidden="true">★</span>
              </>
            ) : (
              <span className="colab-kpi-vacio">Sin calificar</span>
            )}
          </p>
          <p className="colab-kpi-sub">
            {actividad.totalOpiniones > 0
              ? `Basado en ${actividad.totalOpiniones} ${actividad.totalOpiniones === 1 ? 'opinión' : 'opiniones'}`
              : 'Aún no hay opiniones registradas'}
          </p>
        </article>

        <article className="colab-tarjeta colab-kpi">
          <p className="colab-kpi-etiqueta">Guardado en favoritos</p>
          <p className="colab-kpi-valor">{actividad.totalFavoritos}</p>
          <p className="colab-kpi-sub">
            {actividad.totalFavoritos === 1
              ? '1 viajero lo tiene en su lista'
              : 'Viajeros lo tienen en su lista'}
          </p>
        </article>

        <article className="colab-tarjeta colab-kpi">
          <p className="colab-kpi-etiqueta">Fotografías publicadas</p>
          <p className="colab-kpi-valor">{fotosOrdenadas.length} / 8</p>
          <p className="colab-kpi-sub">Sube fotos de platillos y fachada</p>
        </article>

        <article className="colab-tarjeta colab-kpi">
          <p className="colab-kpi-etiqueta">Ficha completa</p>
          <p className="colab-kpi-valor">{porcentaje}%</p>
          <div className="colab-progreso" aria-label={`Completitud de la ficha: ${porcentaje}%`}>
            <div className="colab-progreso-barra" style={{ width: `${porcentaje}%` }} />
          </div>
        </article>
      </section>

      {/* Tablero de 2 columnas */}
      <div className="colab-tablero">
        <div className="colab-col">
          {/* Resumen de tu ficha */}
          <section className="colab-tarjeta" aria-labelledby="colab-resumen-titulo">
            <div className="colab-card-head">
              <h3 id="colab-resumen-titulo">Resumen de tu ficha</h3>
              <button
                type="button"
                className="colab-btn-secundario colab-btn-xs"
                onClick={() => setModoEditor('ficha')}
              >
                Editar
              </button>
            </div>

            <p className="colab-descripcion">
              {negocio.descripcion?.trim() ||
                'Sin descripción capturada. Agrega una breve reseña para atraer más viajeros.'}
            </p>

            <dl className="colab-resumen-grid">
              <div className="colab-dato-tile">
                <dt>Teléfono / WhatsApp</dt>
                <dd>{negocio.telefono?.trim() || 'Sin registrar'}</dd>
              </div>
              <div className="colab-dato-tile">
                <dt>Precios aprox.</dt>
                <dd>{formatoPrecios(negocio)}</dd>
              </div>
              <div className="colab-dato-tile">
                <dt>Pago</dt>
                <dd>{formatoPago(negocio.detallesGiro)}</dd>
              </div>
              <div className="colab-dato-tile">
                <dt>Dirección</dt>
                <dd>{negocio.ubicacion.direccionReferencia?.trim() || negocio.ubicacion.localidad}</dd>
              </div>
            </dl>

            {(negocio.detallesGiro?.platillosDestacados || negocio.detallesGiro?.horarioCocina) && (
              <div className="colab-extra-detalles">
                {negocio.detallesGiro.platillosDestacados && (
                  <p>
                    <strong>Platillos / productos destacados:</strong>{' '}
                    {negocio.detallesGiro.platillosDestacados}
                  </p>
                )}
                {negocio.detallesGiro.horarioCocina && (
                  <p>
                    <strong>Horario de atención / cocina:</strong>{' '}
                    {negocio.detallesGiro.horarioCocina}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Opiniones recientes de viajeros */}
          <section className="colab-tarjeta" aria-labelledby="colab-opiniones-titulo">
            <div className="colab-card-head">
              <h3 id="colab-opiniones-titulo">Opiniones recientes de viajeros</h3>
              <span className="colab-badge colab-badge-giro">
                {actividad.totalOpiniones} {actividad.totalOpiniones === 1 ? 'reseña' : 'reseñas'}
              </span>
            </div>

            {actividad.opinionesRecientes.length === 0 ? (
              <p className="colab-meta">
                Todavía no hay opiniones de viajeros. Cuando publiquen reseñas en tu ficha, aparecerán aquí.
              </p>
            ) : (
              <ul className="colab-opiniones-lista">
                {actividad.opinionesRecientes.map(op => {
                  const fotosOp: FotoVisor[] = op.fotos.map((idFoto, idx) => ({
                    src: `/api/explorar/${negocio.idRecurso}/opiniones/fotos/${idFoto}`,
                    alt: `Foto ${idx + 1} de la opinión de ${op.autor}`,
                  }))
                  return (
                    <li key={op.idOpinion} className="colab-opinion-item">
                      <div className="colab-opinion-head">
                        <strong>{op.autor}</strong>
                        <span
                          className="colab-opinion-estrellas"
                          aria-label={`${op.estrellas} de 5 estrellas`}
                        >
                          {'★'.repeat(op.estrellas)}
                          {'☆'.repeat(5 - op.estrellas)}
                        </span>
                      </div>
                      <p className="colab-opinion-texto">{op.comentario}</p>
                      <div className="colab-opinion-pie">
                        <time dateTime={op.fecha} className="colab-meta">
                          {fechaHora(op.fecha)}
                        </time>
                        {op.fotos.length > 0 && (
                          <div className="colab-opinion-fotos">
                            {op.fotos.map((idFoto, idx) => (
                              <button
                                key={idFoto}
                                type="button"
                                className="colab-opinion-foto-btn"
                                aria-label={`Ampliar foto ${idx + 1} de ${op.autor}`}
                                onClick={() => setVisor({ fotos: fotosOp, indice: idx })}
                              >
                                <img
                                  src={`/api/explorar/${negocio.idRecurso}/opiniones/fotos/${idFoto}`}
                                  alt=""
                                  loading="lazy"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="colab-col">
          {/* Horario de esta semana */}
          <section className="colab-tarjeta" aria-labelledby="colab-horario-titulo">
            <div className="colab-card-head">
              <h3 id="colab-horario-titulo">Horario de esta semana</h3>
              <button
                type="button"
                className="colab-btn-secundario colab-btn-xs"
                onClick={() => setModoEditor('horarios')}
              >
                Cambiar
              </button>
            </div>

            <ul className="colab-semana-lista" aria-label="Horario semanal publicado">
              {ORDEN_SEMANA.map(dia => {
                const esHoy = dia === hoy
                const textoTurno = turnosDelDia(negocio.horarios, dia)
                return (
                  <li key={dia} className={esHoy ? 'colab-semana-hoy' : ''}>
                    <span className="colab-semana-dia">
                      {diasSemana[dia]}
                      {esHoy ? ' (Hoy)' : ''}
                    </span>
                    <span className={`colab-semana-horas ${textoTurno === 'Cerrado' ? 'cerrado' : ''}`}>
                      {textoTurno}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Mejora tu visibilidad en BIIN */}
          <section className="colab-tarjeta" aria-labelledby="colab-visibilidad-titulo">
            <h3 id="colab-visibilidad-titulo">Mejora tu visibilidad en BIIN</h3>
            <ul className="colab-checklist">
              {consejos.map(item => (
                <li key={item.id} className={item.completo ? 'completo' : 'pendiente'}>
                  {item.completo ? (
                    <span className="colab-check-item">
                      <span className="colab-check-icono" aria-hidden="true">✓</span>
                      <span>{item.texto}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="colab-check-accion"
                      onClick={() => setModoEditor(item.destino)}
                    >
                      <span className="colab-check-icono" aria-hidden="true">○</span>
                      <span>{item.texto}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Modales bajo demanda (solo se abren cuando el usuario elige editar) */}
      {modoEditor === 'ficha' && (
        <ModalEditarFicha
          negocio={negocio}
          guardando={guardando}
          onCerrar={() => setModoEditor(null)}
          onGuardar={async payload => {
            const ok = await onGuardar(payload)
            if (ok) setModoEditor(null)
          }}
        />
      )}

      {modoEditor === 'horarios' && (
        <ModalEditarHorarios
          negocio={negocio}
          guardando={guardando}
          onCerrar={() => setModoEditor(null)}
          onGuardar={async horariosActualizados => {
            const ok = await onGuardar({
              titulo: negocio.titulo,
              descripcion: negocio.descripcion,
              telefono: negocio.telefono,
              precioMinimoAprox: negocio.precioMinimoAprox,
              precioMaximoAprox: negocio.precioMaximoAprox,
              detallesGiro: negocio.detallesGiro,
              direccionReferencia: negocio.ubicacion.direccionReferencia,
              horarios: horariosActualizados,
            })
            if (ok) setModoEditor(null)
          }}
        />
      )}

      {modoEditor === 'fotos' && (
        <ModalGestionarFotos
          negocio={negocio}
          guardando={guardando}
          onCerrar={() => setModoEditor(null)}
          onSubirFoto={onSubirFoto}
          onQuitarFoto={onQuitarFoto}
          onAbrirVisor={(fotos, indice) => setVisor({ fotos, indice })}
        />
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

function ModalEditarFicha({
  negocio,
  guardando,
  onCerrar,
  onGuardar,
}: {
  negocio: NegocioColaborador
  guardando: boolean
  onCerrar: () => void
  onGuardar: (payload: ActualizarNegocioColaboradorPayload) => Promise<void>
}) {
  const d = negocio.detallesGiro
  const [titulo, setTitulo] = useState(negocio.titulo)
  const [descripcion, setDescripcion] = useState(negocio.descripcion ?? '')
  const [telefono, setTelefono] = useState(negocio.telefono ?? '')
  const [direccion, setDireccion] = useState(negocio.ubicacion.direccionReferencia ?? '')
  const [precioMin, setPrecioMin] = useState(negocio.precioMinimoAprox?.toString() ?? '')
  const [precioMax, setPrecioMax] = useState(negocio.precioMaximoAprox?.toString() ?? '')
  const [rangoPrecio, setRangoPrecio] = useState(d?.rangoPrecio ?? '')
  const [platillos, setPlatillos] = useState(d?.platillosDestacados ?? '')
  const [horarioCocina, setHorarioCocina] = useState(d?.horarioCocina ?? '')
  const [aceptaTarjeta, setAceptaTarjeta] = useState(Boolean(d?.aceptaTarjeta))
  const [errorForm, setErrorForm] = useState('')

  function enviar(e: FormEvent) {
    e.preventDefault()
    setErrorForm('')
    if (precioMin && precioMax && Number(precioMax) < Number(precioMin)) {
      setErrorForm('El precio máximo debe ser igual o mayor al mínimo.')
      return
    }
    void onGuardar({
      titulo: titulo.trim(),
      descripcion: descripcion.trim() || null,
      telefono: telefono.trim() || null,
      direccionReferencia: direccion.trim() || null,
      precioMinimoAprox: precioMin.trim() ? Number(precioMin) : null,
      precioMaximoAprox: precioMax.trim() ? Number(precioMax) : null,
      detallesGiro: {
        rangoPrecio: rangoPrecio.trim() || null,
        platillosDestacados: platillos.trim() || null,
        horarioCocina: horarioCocina.trim() || null,
        aceptaTarjeta,
      },
      horarios: negocio.horarios,
    })
  }

  return (
    <div
      className="colab-modal-fondo"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-ficha-titulo"
      onClick={e => {
        if (e.target === e.currentTarget && !guardando) onCerrar()
      }}
    >
      <div className="colab-modal">
        <div className="colab-modal-head">
          <div>
            <h2 id="modal-ficha-titulo">Editar ficha del negocio</h2>
            <p className="colab-meta">Los cambios se enviarán a revisión del administrador antes de publicarse.</p>
          </div>
          <button type="button" className="colab-modal-cerrar" aria-label="Cerrar editor" disabled={guardando} onClick={onCerrar}>
            <span className="biin-icon notranslate" translate="no" aria-hidden="true">close</span>
          </button>
        </div>

        <form className="colab-form colab-modal-cuerpo" onSubmit={enviar}>
          <fieldset className="colab-editor-campos" disabled={guardando}>
            <label>
              Nombre del negocio
              <input required minLength={3} maxLength={150} value={titulo} onChange={e => setTitulo(e.target.value)} />
            </label>
            <label>
              Descripción
              <textarea rows={3} value={descripcion} onChange={e => setDescripcion(e.target.value)} />
            </label>
            <div className="colab-cols-2">
              <label>
                Teléfono / WhatsApp
                <input maxLength={20} value={telefono} onChange={e => setTelefono(e.target.value)} placeholder="999 000 0000" />
              </label>
              <label>
                Dirección de referencia
                <input maxLength={250} value={direccion} onChange={e => setDireccion(e.target.value)} placeholder="Calle, número y colonia" />
              </label>
            </div>

            <fieldset className="colab-fieldset">
              <legend>Detalles de Restaurante / Comercio local</legend>
              <div className="colab-cols-2">
                <label>
                  Precio mínimo aprox. (MXN)
                  <input type="number" min={0} value={precioMin} onChange={e => setPrecioMin(e.target.value)} />
                </label>
                <label>
                  Precio máximo aprox. (MXN)
                  <input type="number" min={0} value={precioMax} onChange={e => setPrecioMax(e.target.value)} />
                </label>
              </div>
              <div className="colab-cols-2">
                <label>
                  Rango de precio visible
                  <input value={rangoPrecio} onChange={e => setRangoPrecio(e.target.value)} placeholder="Ej. $120 – $280 MXN" />
                </label>
                <label>
                  Horario de atención / cocina
                  <input value={horarioCocina} onChange={e => setHorarioCocina(e.target.value)} placeholder="Ej. 08:00 a 21:00" />
                </label>
              </div>
              <label>
                Platillos / productos destacados
                <textarea rows={2} value={platillos} onChange={e => setPlatillos(e.target.value)} placeholder="Ej. Cochinita pibil, panuchos, sopa de lima" />
              </label>
              <label className="colab-check">
                <input type="checkbox" checked={aceptaTarjeta} onChange={e => setAceptaTarjeta(e.target.checked)} />
                Acepta pago con tarjeta
              </label>
            </fieldset>

            {errorForm && <p role="alert" className="colab-alerta colab-alerta-error">{errorForm}</p>}

            <div className="colab-modal-acciones">
              <button type="button" className="colab-btn-secundario" disabled={guardando} onClick={onCerrar}>
                Cancelar
              </button>
              <button type="submit" className="colab-btn-primario" disabled={guardando}>
                {guardando ? 'Enviando…' : 'Enviar cambios a revisión'}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </div>
  )
}

function ModalEditarHorarios({
  negocio,
  guardando,
  onCerrar,
  onGuardar,
}: {
  negocio: NegocioColaborador
  guardando: boolean
  onCerrar: () => void
  onGuardar: (horarios: HorarioVisitaColaborador[]) => Promise<void>
}) {
  const [horarios, setHorarios] = useState(() =>
    negocio.horarios.map(h => ({
      ...h,
      horaApertura: h.horaApertura.slice(0, 5),
      horaCierre: h.horaCierre.slice(0, 5),
    })),
  )
  const [errorForm, setErrorForm] = useState('')

  function enviar(e: FormEvent) {
    e.preventDefault()
    setErrorForm('')
    const err = validarHorarios(horarios)
    if (err) {
      setErrorForm(err)
      return
    }
    void onGuardar(
      horarios.map(h => ({
        ...h,
        horaApertura: `${h.horaApertura}:00`,
        horaCierre: `${h.horaCierre}:00`,
      })),
    )
  }

  return (
    <div
      className="colab-modal-fondo"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-horarios-titulo"
      onClick={e => {
        if (e.target === e.currentTarget && !guardando) onCerrar()
      }}
    >
      <div className="colab-modal">
        <div className="colab-modal-head">
          <div>
            <h2 id="modal-horarios-titulo">Ajustar horarios semanales</h2>
            <p className="colab-meta">Hora oficial de Yucatán. Puedes agregar varios turnos por día.</p>
          </div>
          <button type="button" className="colab-modal-cerrar" aria-label="Cerrar horarios" disabled={guardando} onClick={onCerrar}>
            <span className="biin-icon notranslate" translate="no" aria-hidden="true">close</span>
          </button>
        </div>

        <form className="colab-form colab-modal-cuerpo" onSubmit={enviar}>
          <fieldset className="colab-editor-campos" disabled={guardando}>
            <HorariosNegocio
              horarios={horarios}
              cambiar={h => {
                setHorarios(h)
                setErrorForm('')
              }}
            />
            {errorForm && <p role="alert" className="colab-alerta colab-alerta-error">{errorForm}</p>}
            <div className="colab-modal-acciones">
              <button type="button" className="colab-btn-secundario" disabled={guardando} onClick={onCerrar}>
                Cancelar
              </button>
              <button type="submit" className="colab-btn-primario" disabled={guardando}>
                {guardando ? 'Enviando…' : 'Guardar horarios'}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </div>
  )
}

function ModalGestionarFotos({
  negocio,
  guardando,
  onCerrar,
  onSubirFoto,
  onQuitarFoto,
  onAbrirVisor,
}: {
  negocio: NegocioColaborador
  guardando: boolean
  onCerrar: () => void
  onSubirFoto: (archivo: File, texto?: string) => Promise<void>
  onQuitarFoto: (idFotografia: number) => Promise<void>
  onAbrirVisor: (fotos: FotoVisor[], indice: number) => void
}) {
  const [ocupado, setOcupado] = useState(false)
  const [errorFoto, setErrorFoto] = useState('')
  const fotosOrdenadas = [...negocio.fotografias].sort((a, b) => a.orden - b.orden)
  const galeria: FotoVisor[] = fotosOrdenadas.map(f => ({
    src: f.urlArchivo,
    alt: f.textoAlternativo || negocio.titulo,
  }))

  return (
    <div
      className="colab-modal-fondo"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-fotos-titulo"
      onClick={e => {
        if (e.target === e.currentTarget && !ocupado && !guardando) onCerrar()
      }}
    >
      <div className="colab-modal">
        <div className="colab-modal-head">
          <div>
            <h2 id="modal-fotos-titulo">Fotografías del negocio ({fotosOrdenadas.length} / 8)</h2>
            <p className="colab-meta">JPG, PNG o WEBP de hasta 5 MB por fotografía. La primera aparece como portada.</p>
          </div>
          <button type="button" className="colab-modal-cerrar" aria-label="Cerrar fotografías" disabled={ocupado} onClick={onCerrar}>
            <span className="biin-icon notranslate" translate="no" aria-hidden="true">close</span>
          </button>
        </div>

        <div className="colab-modal-cuerpo">
          {errorFoto && <p role="alert" className="colab-alerta colab-alerta-error">{errorFoto}</p>}

          {fotosOrdenadas.length === 0 ? (
            <p className="colab-meta">Aún no has subido fotografías para este negocio.</p>
          ) : (
            <ul className="colab-fotos-grid" aria-label="Fotografías actuales del negocio">
              {fotosOrdenadas.map((itemFoto, idx) => (
                <li key={itemFoto.idFotografia} className="colab-foto-card">
                  <button
                    type="button"
                    className="colab-foto-btn"
                    aria-label={`Ampliar fotografía ${idx + 1}: ${itemFoto.textoAlternativo || negocio.titulo}`}
                    onClick={() => onAbrirVisor(galeria, idx)}
                  >
                    <img src={itemFoto.urlArchivo} alt="" className="colab-foto-thumb" />
                  </button>
                  <button
                    type="button"
                    className="colab-btn-secundario colab-btn-xs"
                    disabled={ocupado || guardando}
                    onClick={() => {
                      setErrorFoto('')
                      setOcupado(true)
                      void onQuitarFoto(itemFoto.idFotografia)
                        .catch(err => setErrorFoto(err instanceof Error ? err.message : 'No se pudo quitar la fotografía.'))
                        .finally(() => setOcupado(false))
                    }}
                  >
                    Quitar foto
                  </button>
                </li>
              ))}
            </ul>
          )}

          {fotosOrdenadas.length < 8 && (
            <label className="colab-subir-foto">
              <span>{ocupado ? 'Subiendo fotografía…' : '+ Agregar fotografía'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={ocupado || guardando}
                onChange={e => {
                  const archivo = e.target.files?.[0]
                  e.target.value = ''
                  if (!archivo) return
                  setErrorFoto('')
                  setOcupado(true)
                  void onSubirFoto(archivo, negocio.titulo)
                    .catch(err => setErrorFoto(err instanceof Error ? err.message : 'No se pudo subir la fotografía.'))
                    .finally(() => setOcupado(false))
                }}
              />
            </label>
          )}

          <div className="colab-modal-acciones">
            <button type="button" className="colab-btn-primario" disabled={ocupado} onClick={onCerrar}>
              Listo
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
