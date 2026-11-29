import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../../../services/api'
import { colaboradorApi } from '../api'
import type {
  DetallesGiro,
  EstadoRevisionNegocio,
  HorarioVisitaColaborador,
  NegocioColaborador,
} from '../types'
import '../../../styles/colaborador.css'

const SERVICIOS_HOTEL = ['Wi-Fi', 'Estacionamiento', 'A/C', 'Alberca', 'Desayuno incluido'] as const

const ETIQUETA_REVISION: Record<EstadoRevisionNegocio, string> = {
  borrador: 'Borrador',
  pendiente: 'En revisión por el admin',
  aprobado: 'Aprobado y publicado',
  rechazado: 'Cambios rechazados',
}

function esHotelPorCategorias(negocio: NegocioColaborador): boolean {
  return negocio.categorias.some((c) =>
    /hotel|hospedaje|posada|cabañ|alojamiento/i.test(c.nombre),
  )
}

function horariosATexto(horarios: HorarioVisitaColaborador[]): string {
  return horarios
    .map((h) => `${h.diaSemana},${h.horaApertura.slice(0, 5)},${h.horaCierre.slice(0, 5)}`)
    .join('\n')
}

function parsearHorariosTexto(texto: string): HorarioVisitaColaborador[] {
  return texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((linea) => {
      const [diaStr, apertura, cierre] = linea.split(',').map((s) => s.trim())
      return {
        diaSemana: Number(diaStr),
        horaApertura: apertura.length === 5 ? `${apertura}:00` : apertura,
        horaCierre: cierre.length === 5 ? `${cierre}:00` : cierre,
      }
    })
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
            Actualiza tu información, servicios y horarios. Los cambios de ficha pasan por revisión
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
            Pide al administrador de BIIN que asigne tu restaurante, hotel o comercio a tu cuenta de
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
  const esHotel = esHotelPorCategorias(negocio)
  const d = negocio.detallesGiro

  const [titulo, setTitulo] = useState(negocio.titulo)
  const [descripcion, setDescripcion] = useState(negocio.descripcion ?? '')
  const [telefono, setTelefono] = useState(negocio.telefono ?? '')
  const [precioMin, setPrecioMin] = useState(negocio.precioMinimoAprox?.toString() ?? '')
  const [precioMax, setPrecioMax] = useState(negocio.precioMaximoAprox?.toString() ?? '')
  const [horariosTexto, setHorariosTexto] = useState(() => horariosATexto(negocio.horarios))

  // Campos de Restaurante
  const [rangoPrecio, setRangoPrecio] = useState(d?.rangoPrecio ?? '')
  const [platillos, setPlatillos] = useState(d?.platillosDestacados ?? '')
  const [horarioCocina, setHorarioCocina] = useState(d?.horarioCocina ?? '')
  const [aceptaTarjeta, setAceptaTarjeta] = useState(Boolean(d?.aceptaTarjeta))

  // Campos de Hotel / Hospedaje
  const [tarifaDesde, setTarifaDesde] = useState(d?.tarifaNocheDesde?.toString() ?? '')
  const [tarifaHasta, setTarifaHasta] = useState(d?.tarifaNocheHasta?.toString() ?? '')
  const [checkIn, setCheckIn] = useState(d?.checkIn ?? '15:00')
  const [checkOut, setCheckOut] = useState(d?.checkOut ?? '12:00')
  const [servicios, setServicios] = useState<string[]>(d?.servicios ?? [])
  const [contactoReserva, setContactoReserva] = useState(d?.contactoReserva ?? '')

  function alternarServicio(servicio: string) {
    setServicios((prev) =>
      prev.includes(servicio) ? prev.filter((s) => s !== servicio) : [...prev, servicio],
    )
  }

  function manejarSubmit(e: FormEvent) {
    e.preventDefault()
    const detallesGiro: DetallesGiro = esHotel
      ? {
          tarifaNocheDesde: tarifaDesde.trim() ? Number(tarifaDesde) : null,
          tarifaNocheHasta: tarifaHasta.trim() ? Number(tarifaHasta) : null,
          checkIn: checkIn.trim() || null,
          checkOut: checkOut.trim() || null,
          servicios,
          contactoReserva: contactoReserva.trim() || null,
        }
      : {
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
      horarios: parsearHorariosTexto(horariosTexto),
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
              {esHotel ? 'Hotel / Hospedaje' : 'Restaurante / Comercio'}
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

        <form className="colab-form" onSubmit={manejarSubmit}>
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
                value={`${negocio.ubicacion.localidad}, ${negocio.ubicacion.municipio}`}
              />
            </label>
          </div>

          {!esHotel ? (
            <fieldset className="colab-fieldset">
              <legend>Detalles de Restaurante</legend>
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
                  Horario de cocina
                  <input
                    value={horarioCocina}
                    onChange={(e) => setHorarioCocina(e.target.value)}
                    placeholder="Ej. 08:00 a 21:00"
                  />
                </label>
              </div>
              <label>
                Platillos destacados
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
          ) : (
            <fieldset className="colab-fieldset">
              <legend>Detalles de Hotel / Hospedaje</legend>
              <div className="colab-cols-2">
                <label>
                  Tarifa por noche desde (MXN)
                  <input type="number" min={0} value={tarifaDesde} onChange={(e) => setTarifaDesde(e.target.value)} />
                </label>
                <label>
                  Tarifa por noche hasta (MXN)
                  <input type="number" min={0} value={tarifaHasta} onChange={(e) => setTarifaHasta(e.target.value)} />
                </label>
              </div>
              <div className="colab-cols-2">
                <label>
                  Check-in
                  <input value={checkIn} onChange={(e) => setCheckIn(e.target.value)} placeholder="15:00" />
                </label>
                <label>
                  Check-out
                  <input value={checkOut} onChange={(e) => setCheckOut(e.target.value)} placeholder="12:00" />
                </label>
              </div>
              <label>
                Contacto para reservas
                <input
                  value={contactoReserva}
                  onChange={(e) => setContactoReserva(e.target.value)}
                  placeholder="WhatsApp, teléfono o correo de reservas"
                />
              </label>
              <div className="colab-servicios" role="group" aria-label="Servicios del hospedaje">
                <span>Servicios incluidos:</span>
                <div className="colab-servicios-grid">
                  {SERVICIOS_HOTEL.map((serv) => (
                    <label key={serv} className="colab-check">
                      <input
                        type="checkbox"
                        checked={servicios.includes(serv)}
                        onChange={() => alternarServicio(serv)}
                      />
                      {serv}
                    </label>
                  ))}
                </div>
              </div>
            </fieldset>
          )}

          <label>
            Horarios de atención (una línea: día 0-6,HH:mm,HH:mm)
            <textarea
              rows={3}
              value={horariosTexto}
              onChange={(e) => setHorariosTexto(e.target.value)}
              placeholder="1,09:00,20:00"
            />
          </label>

          <button type="submit" className="colab-btn-primario" disabled={guardando}>
            {guardando ? 'Enviando…' : 'Enviar cambios a revisión'}
          </button>
        </form>
      </div>

      <aside className="colab-tarjeta colab-preview" aria-label="Vista previa para el viajero">
        <p className="colab-eyebrow">Vista previa del viajero</p>
        <h2>{titulo || 'Nombre del negocio'}</h2>
        <p className="colab-meta">
          {negocio.ubicacion.localidad} · {negocio.categorias.map((c) => c.nombre).join(' · ') || 'Negocio'}
        </p>
        {!negocio.abiertoHoy && (
          <p className="colab-cerrado-aviso">Cerrado temporalmente hoy</p>
        )}
        <p>{descripcion || 'Sin descripción capturada.'}</p>
        {telefono && <p>Teléfono / WhatsApp: <strong>{telefono}</strong></p>}

        {esHotel ? (
          <div className="colab-preview-detalles">
            {(tarifaDesde || tarifaHasta) && (
              <p>
                Tarifa por noche: <strong>${tarifaDesde || '—'} – ${tarifaHasta || '—'} MXN</strong>
              </p>
            )}
            <p>Check-in: {checkIn || '—'} · Check-out: {checkOut || '—'}</p>
            {servicios.length > 0 && <p>Servicios: {servicios.join(', ')}</p>}
            {contactoReserva && <p>Reservas: {contactoReserva}</p>}
          </div>
        ) : (
          <div className="colab-preview-detalles">
            {rangoPrecio && <p>Rango de precios: <strong>{rangoPrecio}</strong></p>}
            {platillos && <p>Platillos destacados: {platillos}</p>}
            {horarioCocina && <p>Horario de cocina: {horarioCocina}</p>}
            <p>{aceptaTarjeta ? 'Acepta pago con tarjeta' : 'Pago en efectivo'}</p>
          </div>
        )}
      </aside>
    </div>
  )
}
