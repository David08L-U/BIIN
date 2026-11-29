import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { favoritosApi } from '../favoritosApi'

interface Props {
  idRecurso: number
  titulo: string
  guardado: boolean
  onCambiar: (idRecurso: number, guardado: boolean) => void
  compacto?: boolean
}

/**
 * Botón reutilizable para guardar/quitar favoritos sincronizados en PostgreSQL (RF10, CU-10).
 * Respeta RF01: los visitantes sin sesión pueden ver todo el contenido y reciben un enlace a /login al pulsar.
 */
export default function BotonFavorito({ idRecurso, titulo, guardado, onCambiar, compacto = false }: Props) {
  const { usuario, tieneRol } = useAuth()
  const ubicacion = useLocation()
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [pedirLogin, setPedirLogin] = useState(false)

  const desde = `${ubicacion.pathname}${ubicacion.search}${ubicacion.hash}`

  async function alternar() {
    if (ocupado) return
    setAviso(null)
    setPedirLogin(false)

    if (!usuario) {
      setPedirLogin(true)
      setAviso('Inicia sesión para guardar favoritos en tu cuenta.')
      return
    }

    if (!tieneRol('viajero')) {
      setAviso('Solo las cuentas con rol viajero pueden guardar favoritos.')
      return
    }

    setOcupado(true)
    try {
      if (guardado) {
        await favoritosApi.quitar(idRecurso)
        onCambiar(idRecurso, false)
      } else {
        await favoritosApi.agregar(idRecurso)
        onCambiar(idRecurso, true)
      }
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'No se pudo actualizar tu favorito.')
    } finally {
      setOcupado(false)
    }
  }

  const etiqueta = guardado ? `Quitar ${titulo} de favoritos` : `Guardar ${titulo} en favoritos`

  return (
    <div className={compacto ? 'favorito-control favorito-control--compacto' : 'favorito-control'}>
      <button
        type="button"
        className={guardado ? 'favorito-boton favorito-boton--activo' : 'favorito-boton'}
        aria-label={etiqueta}
        aria-pressed={guardado}
        disabled={ocupado}
        onClick={() => void alternar()}
      >
        <span className="biin-icon" aria-hidden="true">
          {guardado ? 'favorite' : 'favorite_border'}
        </span>
        {!compacto && <span>{ocupado ? 'Guardando…' : guardado ? 'En favoritos' : 'Guardar en favoritos'}</span>}
      </button>
      {aviso && (
        <p className="favorito-aviso" role="status">
          {aviso}{' '}
          {pedirLogin && (
            <Link to="/login" state={{ desde }}>
              Iniciar sesión
            </Link>
          )}
        </p>
      )}
    </div>
  )
}
