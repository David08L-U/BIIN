import { useEffect, useState, type FormEvent } from 'react'
import HorariosNegocio from '../components/HorariosNegocio'
import FotografiaPublicada from '../../../components/ui/FotografiaPublicada'
import { diasSemana } from '../../../utils/formatoDatos'
import { ApiError } from '../../../services/api'
import { colaboradorApi } from '../api'
import type {
  DetallesGiro,
  EstadoRevisionNegocio,
  HorarioVisitaColaborador,
  NegocioColaborador,
} from '../types'
import '../../../styles/colaborador.css'

const ETIQUETA_REVISION: Record<EstadoRevisionNegocio, string> = {
  borrador: 'Borrador',
  pendiente: 'En revisión por el admin',
  aprobado: 'Aprobado y publicado',
  rechazado: 'Cambios rechazados',
}

export default function MiNegocioPage() {
  const [negocios, setNegocios] = useState<NegocioColaborador[]>([])
  const [seleccionadoId, setSeleccionadoId] = useState<number | null>(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let cancelado = false
    colaboradorApi
      .listarMisNegocios(controller.signal)
      .then((lista) => {
        if (cancelado) return
        setNegocios(lista)
        setSeleccionadoId((actual) =>
          actual && lista.some((n) => n.idRecurso === actual)
            ? actual
            : (lista[0]?.idRecurso ?? null),
        )
      })
      .catch((err) => {
        if (cancelado || (err as Error)?.name === 'AbortError') return
        setError(err instanceof ApiError ? err.message : 'No se pudieron cargar tus negocios.')
      })
      .finally(() => {
        if (!cancelado) setCargando(false)
      })
    return () => {
      cancelado = true
      controller.abort()
    }
  }, [])

  const negocioActivo = negocios.find((n) => n.idRecurso === seleccionadoId) ?? null

  function actualizarEnLista(actualizado: NegocioColaborador) {
    setNegocios((prev) =>
      prev.map((item) => (item.idRecurso === actualizado.idRecurso ? actualizado : item)),
    )
  }

  async function alternarAbiertoHoy(negocio: NegocioColaborador) {
    setGuardando(true)
    setError(null)
    setAviso(null)
    try {
      const actualizado = await colaboradorApi.cambiarEstadoDia(
        negocio.idRecurso,
        !negocio.abiertoHoy,
      )
      actualizarEnLista(actualizado)
      setAviso(
        actualizado.abiertoHoy
          ? `«${actualizado.titulo}» marcado como Abierto hoy.`
          : `«${actualizado.titulo}» marcado como Cerrado temporalmente.`,
      )
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cambiar el estado del día.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className="colab-pagina" aria-labelledby="colab-titulo">
      <header className="colab-encabezado">
        <div>
          <p className="colab-eyebrow">Panel de Colaboradores · Mi Negocio</p>
          <h1 id="colab-titulo">Gestión de mi negocio</h1>
          <p className="colab-subtitulo">
            Actualiza tu restaurante o comercio local, productos, precios y horarios. Los cambios de ficha pasan por revisión
            del administrador; el estado de apertura diaria se aplica al instante.
          </p>
        </div>
      </header>

      {negocios.length > 1 && (
        <nav className="colab-selector" aria-label="Seleccionar negocio asignado">
          {negocios.map((n) => (
            <button
              key={n.idRecurso}
              type="button"
              className={`colab-pill ${n.idRecurso === seleccionadoId ? 'activo' : ''}`}
              onClick={() => {
                setSeleccionadoId(n.idRecurso)
                setAviso(null)
                setError(null)
              }}
            >
              {n.titulo}
            </button>
          ))}
        </nav>
      )}

      {aviso && (
        <div className="colab-alerta colab-alerta-exito" role="status">
          {aviso}
        </div>
      )}
      {error && (
        <div className="colab-alerta colab-alerta-error" role="alert">
          {error}
        </div>
      )}

      {cargando ? (
        <div className="colab-vacio">Cargando tus negocios asignados…</div>
      ) : !negocioActivo ? (
        <div className="colab-vacio">
          <h2>Aún no tienes negocios asignados</h2>
          <p>
            Pide al administrador de BIIN que asigne tu restaurante o comercio local a tu cuenta de
            colaborador.
          </p>
        </div>
      ) : (
        <EditorNegocioColaborador
          key={`${negocioActivo.idRecurso}:${negocioActivo.actualizadoEn}`}
          negocio={negocioActivo}
          guardando={guardando}
          onAlternarDia={() => void alternarAbiertoHoy(negocioActivo)}
          onGuardar={async (payload) => {
            setGuardando(true)
            setError(null)
            setAviso(null)
            try {
              const actualizado = await colaboradorApi.actualizarNegocio(
                negocioActivo.idRecurso,
                payload,
              )
              actualizarEnLista(actualizado)
              setAviso(
                'Cambios enviados a revisión. El administrador los validará antes de publicarlos.',
              )
            } catch (err) {
              setError(
                err instanceof ApiError
                  ? err.message
                  : 'No se pudieron enviar los cambios a revisión.',
              )
            } finally {
              setGuardando(false)
            }
          }}
        />
      )}
    </section>
  )
}

function EditorNegocioColaborador({
  negocio,
  guardando,
  onAlternarDia,
  onGuardar,
}: {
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
  const d = negocio.detallesGiro

  const [titulo, setTitulo] = useState(negocio.titulo)
  const [descripcion, setDescripcion] = useState(negocio.descripcion ?? '')
  const [telefono, setTelefono] = useState(negocio.telefono ?? '')
  const [precioMin, setPrecioMin] = useState(negocio.precioMinimoAprox?.toString() ?? '')
  const [precioMax, setPrecioMax] = useState(negocio.precioMaximoAprox?.toString() ?? '')
  const [horarios, setHorarios] = useState(() => negocio.horarios.map(h => ({ ...h, horaApertura: h.horaApertura.slice(0, 5), horaCierre: h.horaCierre.slice(0, 5) })))
  const [errorFormulario, setErrorFormulario] = useState('')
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
    for (const dia of [0, 1, 2, 3, 4, 5, 6]) {
      const turnos = horarios.filter(h => h.diaSemana === dia).sort((a, b) => a.horaApertura.localeCompare(b.horaApertura))
      if (turnos.some(h => !h.horaApertura || !h.horaCierre || h.horaCierre <= h.horaApertura)) {
        setErrorFormulario('Revisa el horario de ' + diasSemana[dia] + ': el cierre debe ser posterior a la apertura.')
        return
      }
      if (turnos.some((h, i) => i > 0 && h.horaApertura < turnos[i - 1].horaCierre)) {
        setErrorFormulario('Los turnos de ' + diasSemana[dia] + ' no deben superponerse.')
        return
      }
    }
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

          <button
            type="button"
            className={`colab-switch ${negocio.abiertoHoy ? 'abierto' : 'cerrado'}`}
            disabled={guardando}
            onClick={onAlternarDia}
          >
            {negocio.abiertoHoy ? 'Abierto hoy' : 'Cerrado temporalmente'}
          </button>
        </div>

        {negocio.estadoRevision === 'rechazado' && negocio.motivoRechazo && (
          <div className="colab-rechazo" role="alert">
            <strong>Motivo del administrador:</strong> {negocio.motivoRechazo}
          </div>
        )}

        <p>Publicación: <strong>{negocio.estadoPublicacion}</strong></p>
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
            <label>
              Ubicación registrada
              <input
                disabled
                value={ubicacion}
              />
            </label>
          </div>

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
          {errorFormulario && <p role="alert" className="colab-alerta colab-alerta-error">{errorFormulario}</p>}

          <button type="submit" className="colab-btn-primario" disabled={guardando}>
            {guardando ? 'Enviando…' : 'Enviar cambios a revisión'}
          </button>
        </fieldset></form>
      </div>

      <aside className="colab-tarjeta colab-preview" aria-label="Vista previa de la ficha pública">
        <p className="colab-eyebrow">Vista previa de la ficha pública</p>
        <FotografiaPublicada src={foto?.urlArchivo} alt={foto?.textoAlternativo || titulo} />
        <h2>{titulo || 'Nombre del negocio'}</h2>
        <p className="colab-meta">
          {negocio.ubicacion.localidad} · {negocio.categorias.map((c) => c.nombre).join(' · ') || 'Negocio'}
        </p>
        {!negocio.abiertoHoy && (
          <p className="colab-cerrado-aviso">Cerrado temporalmente hoy</p>
        )}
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
