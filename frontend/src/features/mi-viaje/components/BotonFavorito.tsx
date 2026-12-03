import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { favoritosApi } from '../favoritosApi'

interface Props {
  idRecurso: number
  titulo: string
  guardado: boolean
  onCambiar: (idRecurso: number, guardado: boolean) => void
  compacto?: boolean
  cargando?: boolean
  ruta?: boolean
}

/**
 * Botón reutilizable para guardar/quitar favoritos sincronizados en PostgreSQL (RF10, CU-10).
 * Respeta RF01: los visitantes sin sesión pueden ver todo el contenido y reciben un enlace a /login al pulsar.
 */
export default function BotonFavorito(props: Props) {
  const { usuario } = useAuth()
  return <ControlFavorito key={`${usuario?.idUsuario ?? 'visitante'}:${props.idRecurso}`} {...props} />
}

function ControlFavorito({ idRecurso, titulo, guardado, onCambiar, compacto = false, cargando = false, ruta = false }: Props) {
  const { usuario, tieneRol } = useAuth()
  const ubicacion = useLocation()
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; confirmado: boolean } | null>(null)
  const [pedirLogin, setPedirLogin] = useState(false)
  const enProceso = useRef(false)
  const activo = useRef(true)
  useEffect(() => { activo.current = true; return () => { activo.current = false } }, [])
  useEffect(() => {
    if (!aviso?.confirmado) return
    const temporizador = window.setTimeout(() => setAviso(null), 3500)
    return () => window.clearTimeout(temporizador)
  }, [aviso])

  const desde = `${ubicacion.pathname}${ubicacion.search}${ubicacion.hash}`

  async function alternar() {
    if (enProceso.current || cargando) return
    setAviso(null)
    setPedirLogin(false)

    if (!usuario) {
      setPedirLogin(true)
      setAviso({ texto: ruta ? 'Inicia sesión para guardar esta ruta en tus favoritos.' : 'Inicia sesión para guardar favoritos en tu cuenta.', confirmado: false })
      return
    }

    if (!tieneRol('viajero')) {
      setAviso({ texto: 'Solo las cuentas con rol viajero pueden guardar favoritos.', confirmado: false })
      return
    }

    enProceso.current = true
    setOcupado(true)
    try {
      if (guardado) {
        await favoritosApi.quitar(idRecurso)
      } else {
        await favoritosApi.agregar(idRecurso)
      }
      if (!activo.current) return
      onCambiar(idRecurso, !guardado)
      setAviso({ texto: guardado ? 'Eliminado de favoritos' : 'Añadido a favoritos', confirmado: true })
    } catch (e) {
      if (activo.current) setAviso({ texto: e instanceof Error ? e.message : 'No se pudo actualizar tu favorito.', confirmado: false })
    } finally {
      enProceso.current = false
      if (activo.current) setOcupado(false)
    }
  }

  const etiqueta = guardado ? `Quitar ${titulo} de favoritos` : `Guardar ${titulo} en favoritos`

  return (
    <div className={compacto ? 'favorito-control favorito-control--compacto' : 'favorito-control'}>
      <button
        type="button"
        className={ruta ? 'destino-boton-icono destino-favorito' : guardado ? 'favorito-boton favorito-boton--activo' : 'favorito-boton'}
        aria-label={etiqueta}
        aria-pressed={guardado}
        disabled={ocupado || cargando}
        aria-busy={ocupado || cargando}
        onClick={() => void alternar()}
      >
        <span className="biin-icon notranslate" translate="no" aria-hidden="true">
          {guardado ? 'favorite' : 'favorite_border'}
        </span>
        {!compacto && <span>{ocupado ? 'Guardando…' : guardado ? 'En favoritos' : 'Guardar en favoritos'}</span>}
      </button>
      {createPortal(
        <div className={aviso ? 'favorito-aviso favorito-aviso--visible' : 'favorito-aviso'} role={aviso ? 'status' : undefined} aria-live="polite" aria-atomic="true">
          {aviso?.texto}
          {pedirLogin && (
            <Link to="/login" state={{ desde }}>
              Iniciar sesión
            </Link>
          )}
        </div>, document.body)}
    </div>
  )
}
