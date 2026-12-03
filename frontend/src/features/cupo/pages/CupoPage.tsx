import RutaOperacion from './RutaOperacion'
import { entradaYucatan, hoyYucatan } from '../../../utils/formatoDatos'
import MisCombis from './MisCombis'
import FormularioSalida from './FormularioSalida'
import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../../../services/api'
import * as serviciosOperador from '../api'
import type { EstadoSalidaOperador, RutaOperador, SalidaOperador } from '../types'
import '../../../styles/cupo.css'

const VIGENCIAS_MINUTOS = [15, 30, 60] as const

const ETIQUETA_ESTADO: Record<EstadoSalidaOperador, string> = {
  programada: 'Programada',
  en_curso: 'En curso',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada',
}

function formatearHoraLocal(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return iso
  return fecha.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Merida',
  })
}

function formatearFechaHoraCorta(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return iso
  return fecha.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Merida',
  })
}

function construirAtajosAsientos(capacidad: number): number[] {
  const candidatos = [0, 2, 4, 6, 10, capacidad]
  const unicos = Array.from(new Set(candidatos.filter((n) => n >= 0 && n <= capacidad)))
  return unicos.sort((a, b) => a - b)
}

export default function CupoPage({ servicios = serviciosOperador }: { servicios?: typeof serviciosOperador }) {
  const { actualizarEstadoSalidaOperador, listarRutasOperador, listarSalidasOperador, registrarReporteCupo } = servicios
  const [fechaOperacion, setFechaOperacion] = useState(hoyYucatan)
  const [borradorSalida, setBorradorSalida] = useState<{ idRuta: number; horario: string } | undefined>()
  const [viendoCombis, setViendoCombis] = useState(false)
  const [creando, setCreando] = useState(false)
  const [filtroEstado, setFiltroEstado] = useState<EstadoSalidaOperador | null>(null)
  const [rutas, setRutas] = useState<RutaOperador[]>([])
  const [salidas, setSalidas] = useState<SalidaOperador[]>([])
  const [rutaSeleccionada, setRutaSeleccionada] = useState<number | null>(null)
  const [salidaActivaId, setSalidaActivaId] = useState<number | null>(null)
  const [vigenciaMinutos, setVigenciaMinutos] = useState<number>(30)
  const [asientosPersonalizados, setAsientosPersonalizados] = useState<Record<number, number>>({})

  const [cargando, setCargando] = useState(true)
  const [guardandoId, setGuardandoId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const cargarDatos = useCallback(async (idRutaFiltro: number | null, signal?: AbortSignal) => {
    setCargando(true)
    setError(null)
    try {
      const [listaRutas, listaSalidas] = await Promise.all([
        listarRutasOperador(signal),
        listarSalidasOperador({ fecha: fechaOperacion, ...(idRutaFiltro ? { idRuta: idRutaFiltro } : {}) }, signal),
      ])
      setRutas(listaRutas)
      setSalidas(listaSalidas)
      setSalidaActivaId((actual) => {
        if (actual && listaSalidas.some((s) => s.idSalida === actual)) return actual
        const primeraOperable = listaSalidas.find(
          (s) => s.estado === 'programada' || s.estado === 'en_curso',
        )
        return primeraOperable?.idSalida ?? listaSalidas[0]?.idSalida ?? null
      })
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar tus salidas.')
    } finally {
      setCargando(false)
    }
  }, [fechaOperacion, listarRutasOperador, listarSalidasOperador])

  useEffect(() => {
    const controller = new AbortController()
    let cancelado = false
    Promise.all([
      listarRutasOperador(controller.signal),
      listarSalidasOperador({ fecha: fechaOperacion, ...(rutaSeleccionada ? { idRuta: rutaSeleccionada } : {}) }, controller.signal),
    ])
      .then(([listaRutas, listaSalidas]) => {
        if (cancelado) return
        setError(null)
        setRutas(listaRutas)
        setSalidas(listaSalidas)
        setSalidaActivaId((actual) => {
          if (actual && listaSalidas.some((s) => s.idSalida === actual)) return actual
          const primeraOperable = listaSalidas.find(
            (s) => s.estado === 'programada' || s.estado === 'en_curso',
          )
          return primeraOperable?.idSalida ?? listaSalidas[0]?.idSalida ?? null
        })
      })
      .catch((err) => {
        if (cancelado || (err as Error)?.name === 'AbortError') return
        setError(err instanceof ApiError ? err.message : 'No se pudieron cargar tus salidas.')
      })
      .finally(() => {
        if (!cancelado) setCargando(false)
      })
    return () => {
      cancelado = true
      controller.abort()
    }
  }, [rutaSeleccionada, fechaOperacion, listarRutasOperador, listarSalidasOperador])

  const salidasVisibles = filtroEstado ? salidas.filter(s => s.estado === filtroEstado) : salidas

  async function reportarAsientos(salida: SalidaOperador, asientos: number) {
    if (guardandoId !== null || !['programada', 'en_curso'].includes(salida.estado)) return
    setGuardandoId(salida.idSalida)
    setError(null)
    setAviso(null)
    try {
      const reporte = await registrarReporteCupo(salida.idSalida, {
        asientosDisponibles: asientos,
        vigenciaMinutos,
      })
      setSalidas((prev) =>
        prev.map((item) =>
          item.idSalida === salida.idSalida
            ? {
                ...item,
                estadoCupo: reporte.estadoCupo,
                asientosDisponibles: reporte.asientosDisponibles,
                reporteRegistradoEn: reporte.registradoEn,
                reporteValidoHasta: reporte.validoHasta,
              }
            : item,
        ),
      )
      setAviso(
        `Cupo actualizado para ${salida.codigoRuta} (${salida.unidad}): ${reporte.asientosDisponibles} asientos disponibles hasta las ${formatearHoraLocal(reporte.validoHasta)}.`,
      )
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el reporte de cupo.')
    } finally {
      setGuardandoId(null)
    }
  }

  async function cambiarEstado(salida: SalidaOperador, nuevoEstado: EstadoSalidaOperador) {
    if (guardandoId !== null) return
    const transicionValida =
      (salida.estado === 'programada' && nuevoEstado === 'en_curso') ||
      (salida.estado === 'en_curso' && nuevoEstado === 'finalizada')
    if (!transicionValida) return
    setGuardandoId(salida.idSalida)
    setError(null)
    setAviso(null)
    try {
      const actualizada = await actualizarEstadoSalidaOperador(salida.idSalida, nuevoEstado)
      setSalidas((prev) =>
        prev.map((item) => (item.idSalida === salida.idSalida ? actualizada : item)),
      )
      setAviso(
        `Estado de salida ${salida.codigoRuta} actualizado a "${ETIQUETA_ESTADO[nuevoEstado]}".`,
      )
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cambiar el estado de la salida.')
    } finally {
      setGuardandoId(null)
    }
  }

  return (
    <section className="cupo-pagina" aria-labelledby="cupo-titulo">
      <header className="cupo-encabezado">
        <div>
          <p className="cupo-eyebrow">Panel del operador · Transporte</p>
          <h1 id="cupo-titulo" className="cupo-titulo">
            Salidas y llegadas
          </h1>
          <p className="cupo-subtitulo">
            Registra los movimientos de tus combis, de Mérida al pueblo y de regreso.
          </p>
        </div>

        <div className="cupo-controles-globales">
          <button type="button" className="cupo-btn-estado" disabled={guardandoId !== null} onClick={() => { setCreando(false); setViendoCombis(true) }}>Mis combis</button>
          <button type="button" className="cupo-btn-estado" disabled={cargando || rutas.length === 0 || creando || guardandoId !== null} onClick={() => { setViendoCombis(false); setBorradorSalida({ idRuta: rutaSeleccionada ?? rutas[0].idRuta, horario: '' }); setCreando(true) }}>+ Asignar salida</button>
          <div className="cupo-vigencia" role="group" aria-label="Vigencia del reporte">
            <span className="cupo-vigencia-label">Vigencia del cupo:</span>
            {VIGENCIAS_MINUTOS.map((min) => (
              <button
                key={min}
                type="button"
                className={`cupo-pill ${vigenciaMinutos === min ? 'activo' : ''}`}
                aria-pressed={vigenciaMinutos === min}
                onClick={() => setVigenciaMinutos(min)}
              >
                {min} min
              </button>
            ))}
          </div>

          <button
            type="button"
            className="cupo-btn-refrescar"
            onClick={() => void cargarDatos(rutaSeleccionada)}
            disabled={cargando}
          >
            {cargando ? 'Actualizando…' : 'Actualizar salidas'}
          </button>
        </div>
      </header>

      <aside className="operador-guia">
        <strong>Tus rutas, en ambos sentidos</strong>
        <p>Registra la salida al partir y la llegada al destino. El administrador te asigna cada sentido; tú asignas las combis y programas sus salidas.</p>
      </aside>
      <nav className="operador-resumen" aria-label="Filtrar movimientos">
        {([
          [null, 'Todos los movimientos'],
          ['programada', 'Por salir'],
          ['en_curso', 'En camino'],
          ['finalizada', 'Llegadas'],
        ] as const).map(([estado, etiqueta]) => (
          <button key={estado ?? 'todos'} type="button" aria-pressed={filtroEstado === estado}
            onClick={() => setFiltroEstado(estado)}>
            <span>{etiqueta}</span>
            <strong>{cargando ? '—' : salidas.filter(s => estado === null || s.estado === estado).length}</strong>
          </button>
        ))}
      </nav>

      {rutas.length > 0 && (
        <nav className="cupo-filtro-rutas" aria-label="Filtrar por ruta asignada">
          <button
            type="button"
            className={`cupo-pill ${rutaSeleccionada === null ? 'activo' : ''}`}
            aria-pressed={rutaSeleccionada === null}
            onClick={() => setRutaSeleccionada(null)}
          >
            Todas mis rutas ({rutas.length})
          </button>
          {rutas.map((ruta) => (
            <button
              key={ruta.idRuta}
              type="button"
              className={`cupo-pill ${rutaSeleccionada === ruta.idRuta ? 'activo' : ''}`}
              aria-pressed={rutaSeleccionada === ruta.idRuta}
              onClick={() => setRutaSeleccionada(ruta.idRuta)}
            >
              {ruta.codigo} · {ruta.nombre}
            </button>
          ))}
        </nav>
      )}

      {!viendoCombis && !creando && rutas.length > 0 && <>
        {rutaSeleccionada === null && <p className="operacion-nota">Mostrando el recorrido de {rutas[0].codigo}. Selecciona una ruta para concentrar sus movimientos.</p>}
        <RutaOperacion idRuta={rutaSeleccionada ?? rutas[0].idRuta} rutas={rutas} fecha={fechaOperacion} servicios={servicios}
          cambiarFecha={fecha => { setCargando(true); setFechaOperacion(fecha) }}
          cambiarRuta={id => { setCargando(true); setRutaSeleccionada(id) }}
          programar={(idRuta, horario) => { setBorradorSalida({ idRuta, horario }); setCreando(true); setViendoCombis(false) }} />
      </>}

      {aviso && (
        <div className="cupo-alerta cupo-alerta-exito" role="status">
          {aviso}
        </div>
      )}

      {error && (
        <div className="cupo-alerta cupo-alerta-error" role="alert">
          {error}
        </div>
      )}

      {viendoCombis && <MisCombis servicios={servicios} cerrar={() => setViendoCombis(false)} />}
      {creando && <FormularioSalida key={(borradorSalida?.idRuta ?? 0) + (borradorSalida?.horario ?? "")} inicial={borradorSalida} rutas={rutas} servicios={servicios} cancelar={() => setCreando(false)} alCrear={salida => {
        setCreando(false); setFechaOperacion(entradaYucatan(salida.salidaProgramada).slice(0, 10)); setRutaSeleccionada(salida.idRuta); setFiltroEstado(null)
        setSalidas(prev => [...prev, salida].sort((a, b) => a.salidaProgramada.localeCompare(b.salidaProgramada)))
        setSalidaActivaId(salida.idSalida); setAviso('Salida asignada. Ya puedes registrar su salida y llegada.')
      }} />}
      <header className="operacion-movimientos"><div><p className="cupo-eyebrow">Control en terminal</p><h2>Movimientos de combis</h2></div><span>{fechaOperacion} · Hora de Yucatán</span></header>
      {cargando ? (
        <div className="cupo-estado-vacio">Cargando salidas asignadas…</div>
      ) : salidasVisibles.length === 0 ? (
        <div className="cupo-estado-vacio">
          <h2>{filtroEstado ? 'Sin movimientos en esta categoría' : rutas.length === 0 ? 'Aún no tienes rutas asignadas' : 'Sin salidas próximas asignadas'}</h2>
          <p>
            {filtroEstado ? 'Selecciona Todos los movimientos para consultar las demás salidas.' : rutas.length === 0 ? 'Solicita al administrador las rutas que vas a operar, incluyendo ida y regreso.' : 'Tienes rutas asignadas, pero no hay salidas en el periodo consultado. Usa Asignar salida para programar una combi.'}
          </p>
        </div>
      ) : (
        <div className="cupo-lista">
          {salidasVisibles.map((salida) => {
            const esActiva = salidaActivaId === salida.idSalida
            const esOperable = salida.estado === 'programada' || salida.estado === 'en_curso'
            const guardando = guardandoId !== null
            const atajos = construirAtajosAsientos(salida.capacidadHabilitada)
            const valorCustom =
              asientosPersonalizados[salida.idSalida] ??
              salida.asientosDisponibles ??
              Math.min(4, salida.capacidadHabilitada)

            return (
              <article
                key={salida.idSalida}
                className={`cupo-tarjeta ${esActiva ? 'seleccionada' : ''} ${!esOperable ? 'inactiva' : ''}`}
              >
                <button
                  type="button"
                  className="cupo-tarjeta-cabecera"
                  onClick={() => setSalidaActivaId(salida.idSalida)}
                  aria-expanded={esActiva}
                >
                  <div className="cupo-tarjeta-info">
                    <span className="cupo-codigo">{salida.codigoRuta}</span>
                    <strong className="cupo-nombre">{salida.nombreRuta}</strong>
                    <span className="cupo-meta">
                      {formatearFechaHoraCorta(salida.salidaProgramada)} · Unidad {salida.unidad} ·
                      Cap. {salida.capacidadHabilitada}
                    </span>
                  </div>

                  <div className="cupo-tarjeta-badges">
                    <span className={`cupo-badge cupo-badge-estado-${salida.estado}`}>
                      {ETIQUETA_ESTADO[salida.estado]}
                    </span>
                    <span
                      className={`cupo-badge ${
                        salida.estadoCupo === 'confirmado'
                          ? 'cupo-badge-confirmado'
                          : 'cupo-badge-no-confirmado'
                      }`}
                    >
                      {salida.estadoCupo === 'confirmado' && salida.asientosDisponibles !== null
                        ? `${salida.asientosDisponibles} libres · hasta ${formatearHoraLocal(salida.reporteValidoHasta!)}`
                        : 'Cupo sin confirmar'}
                    </span>
                  </div>
                </button>

                {esActiva && (
                  <div className="cupo-panel-accion">
                    <div className="cupo-estados-salida" role="group" aria-label="Estado de la salida">
                      <span className="cupo-ajuste-label">Estado de salida:</span>
                      {salida.estado === 'programada' && (
                        <button
                          type="button"
                          className="cupo-btn-estado"
                          disabled={guardando}
                          onClick={() => void cambiarEstado(salida, 'en_curso')}
                        >
                          Registrar salida
                        </button>
                      )}
                      {salida.estado === 'en_curso' && (
                        <>
                          <button
                            type="button"
                            className="cupo-btn-estado"
                            disabled={guardando}
                            onClick={() => void cambiarEstado(salida, 'finalizada')}
                          >
                            Registrar llegada
                          </button>
                        </>
                      )}
                    </div>
                    {esOperable ? (
                      <>
                        <p className="cupo-instruccion">
                          Toca un botón para reportar asientos disponibles (vigente {vigenciaMinutos}{' '}
                          min):
                        </p>

                        <div className="cupo-atajos">
                          {atajos.map((asientos) => (
                            <button
                              key={asientos}
                              type="button"
                              className={`cupo-btn-asientos ${asientos === 0 ? 'lleno' : ''}`}
                              disabled={guardando}
                              onClick={() => void reportarAsientos(salida, asientos)}
                            >
                              <span className="cupo-btn-numero">{asientos}</span>
                              <span className="cupo-btn-etiqueta">
                                {asientos === 0
                                  ? 'Lleno'
                                  : asientos === salida.capacidadHabilitada
                                    ? 'Vacía'
                                    : 'libres'}
                              </span>
                            </button>
                          ))}
                        </div>

                        <div className="cupo-ajuste-manual">
                          <span className="cupo-ajuste-label">Otro número:</span>
                          <div className="cupo-stepper">
                            <button
                              type="button"
                              aria-label="Restar un asiento"
                              disabled={guardando || valorCustom <= 0}
                              onClick={() =>
                                setAsientosPersonalizados((prev) => ({
                                  ...prev,
                                  [salida.idSalida]: Math.max(0, valorCustom - 1),
                                }))
                              }
                            >
                              −
                            </button>
                            <output className="cupo-stepper-valor">{valorCustom}</output>
                            <button
                              type="button"
                              aria-label="Sumar un asiento"
                              disabled={guardando || valorCustom >= salida.capacidadHabilitada}
                              onClick={() =>
                                setAsientosPersonalizados((prev) => ({
                                  ...prev,
                                  [salida.idSalida]: Math.min(
                                    salida.capacidadHabilitada,
                                    valorCustom + 1,
                                  ),
                                }))
                              }
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            className="cupo-btn-enviar-manual"
                            disabled={guardando}
                            onClick={() => void reportarAsientos(salida, valorCustom)}
                          >
                            {guardando ? 'Guardando…' : `Reportar ${valorCustom}`}
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="cupo-instruccion">
                        Esta salida está marcada como {ETIQUETA_ESTADO[salida.estado].toLowerCase()} y
                        no acepta nuevos reportes de cupo.
                      </p>
                    )}


                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
