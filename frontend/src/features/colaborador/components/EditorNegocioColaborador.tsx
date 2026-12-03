import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import HorariosNegocio from './HorariosNegocio'
import FotografiaPublicada from '../../../components/ui/FotografiaPublicada'
import VisorFotoFlotante, { type FotoVisor } from '../../../components/ui/VisorFotoFlotante'
import { diasSemana } from '../../../utils/formatoDatos'
import { estadoNegocio, useHoraNegocio, validarHorarios } from '../../../utils/estadoNegocio'
import type { DetallesGiro, HorarioVisitaColaborador, NegocioColaborador } from '../types'

const ETIQUETA_REVISION = { borrador: 'Borrador', pendiente: 'En revisión por el admin', aprobado: 'Aprobado y publicado', rechazado: 'Cambios rechazados' }

function PreviaArchivo({ archivo }: { archivo: File }) {
  const imgRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(archivo)
    if (imgRef.current) imgRef.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [archivo])
  return <img ref={imgRef} alt={archivo.name} className="colab-foto-thumb" />
}

export default function EditorNegocioColaborador({
  negocio,
  guardando,
  onAlternarDia,
  onGuardar,
  creando = false,
  camposUbicacion,
  fotosPendientes = [],
  onCambiarFotosPendientes,
  onSubirFoto,
  onQuitarFoto,
}: {
  creando?: boolean
  camposUbicacion?: ReactNode
  fotosPendientes?: File[]
  onCambiarFotosPendientes?: (fotos: File[]) => void
  onSubirFoto?: (archivo: File, texto?: string) => Promise<void>
  onQuitarFoto?: (idFotografia: number) => Promise<void>
  negocio: NegocioColaborador
  guardando: boolean
  onAlternarDia: () => void
  onGuardar: (payload: {
    titulo: string
    descripcion: string | null
    telefono: string | null
    precioMinimoAprox: number | null
    precioMaximoAprox: number | null
    detallesGiro: DetallesGiro | null
    horarios: HorarioVisitaColaborador[]
  }) => Promise<void>
}) {
  const ahora = useHoraNegocio()
  const d = negocio.detallesGiro

  const [titulo, setTitulo] = useState(negocio.titulo)
  const [descripcion, setDescripcion] = useState(negocio.descripcion ?? '')
  const [telefono, setTelefono] = useState(negocio.telefono ?? '')
  const [precioMin, setPrecioMin] = useState(negocio.precioMinimoAprox?.toString() ?? '')
  const [precioMax, setPrecioMax] = useState(negocio.precioMaximoAprox?.toString() ?? '')
  const [horarios, setHorarios] = useState(() => negocio.horarios.map(h => ({ ...h, horaApertura: h.horaApertura.slice(0, 5), horaCierre: h.horaCierre.slice(0, 5) })))
  const [errorFormulario, setErrorFormulario] = useState('')
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [visor, setVisor] = useState<{ fotos: FotoVisor[]; indice: number } | null>(null)
  const ubicacion = negocio.ubicacion.localidad === negocio.ubicacion.municipio
    ? negocio.ubicacion.localidad : negocio.ubicacion.localidad + ', ' + negocio.ubicacion.municipio
  const foto = [...negocio.fotografias].sort((a, b) => a.orden - b.orden)[0]

  // Campos de Restaurante
  const [rangoPrecio, setRangoPrecio] = useState(d?.rangoPrecio ?? '')
  const [platillos, setPlatillos] = useState(d?.platillosDestacados ?? '')
  const [horarioCocina, setHorarioCocina] = useState(d?.horarioCocina ?? '')
  const [aceptaTarjeta, setAceptaTarjeta] = useState(Boolean(d?.aceptaTarjeta))

  function manejarSubmit(e: FormEvent) {
    e.preventDefault()
    setErrorFormulario('')
    if (precioMin && precioMax && Number(precioMax) < Number(precioMin)) {
      setErrorFormulario('El precio máximo debe ser igual o mayor al mínimo.')
      return
    }
    const errorHorario = validarHorarios(horarios)
    if (errorHorario) { setErrorFormulario(errorHorario); return }
    const detallesGiro: DetallesGiro = {
          rangoPrecio: rangoPrecio.trim() || null,
          platillosDestacados: platillos.trim() || null,
          horarioCocina: horarioCocina.trim() || null,
          aceptaTarjeta,
        }

    void onGuardar({
      titulo: titulo.trim(),
      descripcion: descripcion.trim() || null,
      telefono: telefono.trim() || null,
      precioMinimoAprox: precioMin.trim() ? Number(precioMin) : null,
      precioMaximoAprox: precioMax.trim() ? Number(precioMax) : null,
      detallesGiro,
      horarios: horarios.map(h => ({ ...h, horaApertura: h.horaApertura + ':00', horaCierre: h.horaCierre + ':00' })),
    })
  }

  return (
    <div className="colab-grid">
      <div className="colab-tarjeta">
        <div className="colab-estado-barra">
          <div className="colab-badges">
            <span className={`colab-badge colab-badge-${negocio.estadoRevision}`}>
              {ETIQUETA_REVISION[negocio.estadoRevision]}
            </span>
            <span className="colab-badge colab-badge-giro">
              Restaurante / Comercio local
            </span>
          </div>

          {!creando && <button
            type="button"
            className={`colab-switch ${negocio.abiertoHoy ? 'abierto' : 'cerrado'}`}
            disabled={guardando}
            onClick={onAlternarDia}
          >
            {negocio.abiertoHoy ? 'Disponibilidad manual: activa' : 'Cerrado temporalmente'}
          </button>}
        </div>

        {negocio.estadoRevision === 'rechazado' && negocio.motivoRechazo && (
          <div className="colab-rechazo" role="alert">
            <strong>Motivo del administrador:</strong> {negocio.motivoRechazo}
          </div>
        )}

        <p role="status">{estadoNegocio(negocio, ahora)}</p>
        {!creando && <p>Publicación: <strong>{negocio.estadoPublicacion}</strong></p>}
        <form className="colab-form" onSubmit={manejarSubmit}><fieldset className="colab-editor-campos" disabled={guardando}>
          <h2>Información general</h2>
          <label>
            Nombre del negocio
            <input required minLength={3} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </label>

          <label>
            Descripción
            <textarea rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          </label>

          <div className="colab-cols-2">
            <label>
              Teléfono / WhatsApp
              <input value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="999 000 0000" />
            </label>
            {!creando && <label>
              Ubicación registrada
              <input
                disabled
                value={ubicacion}
              />
            </label>}
          </div>

          {camposUbicacion}

            <fieldset className="colab-fieldset">
              <legend>Detalles de Restaurante / Comercio local</legend>
              <div className="colab-cols-2">
                <label>
                  Precio mínimo aprox. (MXN)
                  <input type="number" min={0} value={precioMin} onChange={(e) => setPrecioMin(e.target.value)} />
                </label>
                <label>
                  Precio máximo aprox. (MXN)
                  <input type="number" min={0} value={precioMax} onChange={(e) => setPrecioMax(e.target.value)} />
                </label>
              </div>
              <div className="colab-cols-2">
                <label>
                  Rango de precio visible
                  <input
                    value={rangoPrecio}
                    onChange={(e) => setRangoPrecio(e.target.value)}
                    placeholder="Ej. $120 – $280 MXN por persona"
                  />
                </label>
                <label>
                  Horario de atención / cocina
                  <input
                    value={horarioCocina}
                    onChange={(e) => setHorarioCocina(e.target.value)}
                    placeholder="Ej. 08:00 a 21:00"
                  />
                </label>
              </div>
              <label>
                Platillos / productos destacados
                <textarea
                  rows={2}
                  value={platillos}
                  onChange={(e) => setPlatillos(e.target.value)}
                  placeholder="Ej. Cochinita pibil, panuchos, sopa de lima"
                />
              </label>
              <label className="colab-check">
                <input
                  type="checkbox"
                  checked={aceptaTarjeta}
                  onChange={(e) => setAceptaTarjeta(e.target.checked)}
                />
                Acepta pago con tarjeta
              </label>
            </fieldset>


          <HorariosNegocio horarios={horarios} cambiar={h => { setHorarios(h); setErrorFormulario('') }} />

          <fieldset className="colab-fieldset">
            <legend>Fotografías del negocio</legend>
            <p className="colab-meta">Agrega fotografías reales de tu negocio (JPG, PNG o WEBP, hasta 5 MB por foto, máximo 8).</p>
            {negocio.fotografias.length > 0 && (
              <ul className="colab-fotos-grid" aria-label="Fotografías actuales del negocio">
                {negocio.fotografias.map((itemFoto, idx) => {
                  const galeria: FotoVisor[] = negocio.fotografias.map(f => ({
                    src: f.urlArchivo,
                    alt: f.textoAlternativo || titulo || 'Fotografía del negocio',
                  }))
                  return (
                    <li key={itemFoto.idFotografia} className="colab-foto-card">
                      <button
                        type="button"
                        className="colab-foto-btn"
                        aria-label={`Ampliar fotografía ${idx + 1}: ${itemFoto.textoAlternativo || titulo}`}
                        onClick={() => setVisor({ fotos: galeria, indice: idx })}
                      >
                        <img src={itemFoto.urlArchivo} alt="" className="colab-foto-thumb" />
                      </button>
                      {!creando && onQuitarFoto && (
                        <button
                          type="button"
                          className="colab-btn-secundario"
                          disabled={guardando || subiendoFoto}
                          onClick={() => {
                            setErrorFormulario('')
                            setSubiendoFoto(true)
                            void onQuitarFoto(itemFoto.idFotografia)
                              .catch(err => setErrorFormulario(err instanceof Error ? err.message : 'No se pudo quitar la fotografía.'))
                              .finally(() => setSubiendoFoto(false))
                          }}
                        >
                          Quitar foto
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}

            {creando && fotosPendientes.length > 0 && (
              <ul className="colab-fotos-grid" aria-label="Fotografías por subir">
                {fotosPendientes.map((archivo, idx) => (
                  <li key={`${archivo.name}:${idx}`} className="colab-foto-card">
                    <PreviaArchivo archivo={archivo} />
                    <button
                      type="button"
                      className="colab-btn-secundario"
                      disabled={guardando}
                      onClick={() => onCambiarFotosPendientes?.(fotosPendientes.filter((_, i) => i !== idx))}
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <label className="colab-subir-foto">
              <span>{subiendoFoto ? 'Subiendo fotografía…' : '+ Agregar fotografías'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple={creando}
                disabled={guardando || subiendoFoto}
                onChange={e => {
                  const seleccion = Array.from(e.target.files ?? [])
                  e.target.value = ''
                  if (seleccion.length === 0) return
                  setErrorFormulario('')
                  if (creando && onCambiarFotosPendientes) {
                    const combinadas = [...fotosPendientes, ...seleccion].slice(0, 8)
                    onCambiarFotosPendientes(combinadas)
                    return
                  }
                  if (onSubirFoto) {
                    setSubiendoFoto(true)
                    void onSubirFoto(seleccion[0], titulo.trim() || negocio.titulo)
                      .catch(err => setErrorFormulario(err instanceof Error ? err.message : 'No se pudo subir la fotografía.'))
                      .finally(() => setSubiendoFoto(false))
                  }
                }}
              />
            </label>
          </fieldset>

          {errorFormulario && <p role="alert" className="colab-alerta colab-alerta-error">{errorFormulario}</p>}

          <button type="submit" className="colab-btn-primario" disabled={guardando || subiendoFoto}>
            {guardando ? 'Enviando…' : creando ? 'Crear negocio y enviar a revisión' : 'Enviar cambios a revisión'}
          </button>
        </fieldset></form>
      </div>

      {visor && (
        <VisorFotoFlotante
          fotos={visor.fotos}
          indice={visor.indice}
          onCambiarIndice={nuevo => setVisor(actual => (actual ? { ...actual, indice: nuevo } : null))}
          onCerrar={() => setVisor(null)}
        />
      )}

      <aside className="colab-tarjeta colab-preview" aria-label="Vista previa de la ficha pública">
        <p className="colab-eyebrow">Vista previa de la ficha pública</p>
        <FotografiaPublicada src={foto?.urlArchivo} alt={foto?.textoAlternativo || titulo} />
        <h2>{titulo || 'Nombre del negocio'}</h2>
        <p className="colab-meta">
          {negocio.ubicacion.localidad} · {negocio.categorias.map((c) => c.nombre).join(' · ') || 'Negocio'}
        </p>
        <p className="colab-cerrado-aviso" role="status">{estadoNegocio({ ...negocio, horarios }, ahora)}</p>
        <p>{descripcion || 'Sin descripción capturada.'}</p>
        {telefono && <p>Teléfono / WhatsApp: <strong>{telefono}</strong></p>}
        {(precioMin || precioMax) && <p>Precios aproximados: ${precioMin || '—'} – ${precioMax || '—'} MXN</p>}

          <div className="colab-preview-detalles">
            {rangoPrecio && <p>Rango de precios: <strong>{rangoPrecio}</strong></p>}
            {platillos && <p>Platillos / productos destacados: {platillos}</p>}
            {horarioCocina && <p>Horario de atención / cocina: {horarioCocina}</p>}
            <p>{aceptaTarjeta ? 'Acepta pago con tarjeta' : 'Pago en efectivo'}</p>
          </div>
        <section aria-label="Vista previa del horario semanal"><h3>Horario de atención</h3><ul className="colab-horario-resumen">{[1, 2, 3, 4, 5, 6, 0].map(dia => <li key={dia}><strong>{diasSemana[dia]}</strong><span>{horarios.filter(h => h.diaSemana === dia).map(h => (h.horaApertura || '—') + ' – ' + (h.horaCierre || '—')).join(' / ') || 'Cerrado'}</span></li>)}</ul></section>
        <p className="colab-meta">Vista previa de tus cambios; se publicarán tras su aprobación.</p>
        {negocio.estadoPublicacion === 'publicado' && <a className="colab-btn-secundario" href={`/explorar/negocio/${negocio.idRecurso}`} target="_blank" rel="noopener noreferrer">Abrir ficha publicada ↗ (otra pestaña)</a>}
      </aside>
    </div>
  )
}
