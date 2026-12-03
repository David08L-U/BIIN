import { useEffect, useState } from 'react'
import EditorNegocioColaborador from '../components/EditorNegocioColaborador'
import FormularioCrearNegocio from '../components/FormularioCrearNegocio'
import ResumenNegocio from '../components/ResumenNegocio'
import { ApiError } from '../../../services/api'
import { colaboradorApi } from '../api'
import type {
  NegocioColaborador,
} from '../types'
import '../../../styles/colaborador.css'

export default function MiNegocioPage() {
  const [creando, setCreando] = useState(false)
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
          <h1 id="colab-titulo">Mi negocio</h1>
          <p className="colab-subtitulo">
            Actualiza tu restaurante o comercio local, productos, precios y horarios. Los cambios de ficha pasan por revisión
            del administrador; el estado de apertura diaria se aplica al instante.
          </p>
        </div>
        <button type="button" className="colab-btn-primario" disabled={cargando || guardando || creando} onClick={() => { setCreando(true); setError(null); setAviso(null) }}>+ Crear negocio</button>
      </header>

      {!creando && negocios.length > 1 && (
        <nav className="colab-selector" aria-label="Seleccionar negocio asignado">
          {negocios.map((n) => (
            <button
              key={n.idRecurso}
              type="button"
              className={`colab-pill ${n.idRecurso === seleccionadoId ? 'activo' : ''}`}
              onClick={() => {
                setCreando(false)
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
      ) : creando ? (
        <FormularioCrearNegocio cancelar={() => setCreando(false)} alCrear={nuevo => {
          setNegocios(prev => [...prev, nuevo]); setSeleccionadoId(nuevo.idRecurso); setCreando(false)
          setAviso('Negocio creado. En revisión por el admin. Puedes seguir completando tu ficha.')
        }} />
      ) : !negocioActivo ? (
        <div className="colab-vacio">
          <h2>Aún no tienes negocios asignados</h2>
          <p>
            Crea tu restaurante o comercio local y envíalo a revisión del administrador.
          </p>
          <button type="button" className="colab-btn-primario" onClick={() => setCreando(true)}>Crear mi primer negocio</button>
        </div>
      ) : (
        <>
        <ResumenNegocio key={`${negocioActivo.idRecurso}:${negocioActivo.estadoPublicacion}`} negocio={negocioActivo} />
        <div id="colab-edicion" tabIndex={-1}>
        <EditorNegocioColaborador
          key={`${negocioActivo.idRecurso}:${negocioActivo.actualizadoEn}`}
          negocio={negocioActivo}
          guardando={guardando}
          onAlternarDia={() => void alternarAbiertoHoy(negocioActivo)}
          onSubirFoto={async (archivo, texto) => {
            setError(null)
            setAviso(null)
            const actualizado = await colaboradorApi.subirFoto(negocioActivo.idRecurso, archivo, texto)
            actualizarEnLista(actualizado)
            setAviso('Fotografía agregada al negocio.')
          }}
          onQuitarFoto={async (idFotografia) => {
            setError(null)
            setAviso(null)
            const actualizado = await colaboradorApi.quitarFoto(negocioActivo.idRecurso, idFotografia)
            actualizarEnLista(actualizado)
            setAviso('Fotografía eliminada del negocio.')
          }}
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
        </div>
        </>
      )}
    </section>
  )
}
