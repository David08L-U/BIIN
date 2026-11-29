import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import { favoritosApi } from '../../mi-viaje/favoritosApi'

/**
 * Sincroniza el estado de favorito de una ruta con PostgreSQL (/api/favoritos, RF10 / CU-10).
 * Sin sesión (RF01) no guarda en localStorage e invita al viajero a iniciar sesión al pulsar.
 */
export function useFavoritoRuta(idRuta: number) {
  const { usuario, tieneRol } = useAuth()
  const puedeGuardar = usuario !== null && tieneRol('viajero')
  const [estado, setEstado] = useState<{
    idRuta: number
    idUsuario: number | null
    favorito: boolean
    ocupado: boolean
    requiereSesion: boolean
    aviso: string
  }>({
    idRuta,
    idUsuario: usuario?.idUsuario ?? null,
    favorito: false,
    ocupado: false,
    requiereSesion: false,
    aviso: puedeGuardar
      ? 'Tus favoritos se sincronizan con tu cuenta de BIIN.'
      : 'Inicia sesión para guardar esta ruta en tus favoritos.',
  })

  const vigente = estado.idRuta === idRuta && estado.idUsuario === (usuario?.idUsuario ?? null)
  const favoritoActual = vigente ? estado.favorito : false

  useEffect(() => {
    if (!puedeGuardar || !usuario) return
    const controlador = new AbortController()
    let activo = true
    favoritosApi
      .listarIds(controlador.signal)
      .then(ids => {
        if (!activo) return
        const guardado = ids.includes(idRuta)
        setEstado({
          idRuta,
          idUsuario: usuario.idUsuario,
          favorito: guardado,
          ocupado: false,
          requiereSesion: false,
          aviso: guardado
            ? 'Esta ruta está guardada en tus favoritos.'
            : 'Tus favoritos se sincronizan con tu cuenta de BIIN.',
        })
      })
      .catch(() => {
        if (!activo || controlador.signal.aborted) return
        setEstado(prev => ({
          ...prev,
          idRuta,
          idUsuario: usuario.idUsuario,
          favorito: false,
          ocupado: false,
        }))
      })
    return () => {
      activo = false
      controlador.abort()
    }
  }, [idRuta, puedeGuardar, usuario])

  async function alternarFavorito() {
    if (vigente && estado.ocupado) return

    if (!usuario) {
      setEstado({
        idRuta,
        idUsuario: null,
        favorito: false,
        ocupado: false,
        requiereSesion: true,
        aviso: 'Inicia sesión para guardar esta ruta en tus favoritos.',
      })
      return
    }

    if (!tieneRol('viajero')) {
      setEstado({
        idRuta,
        idUsuario: usuario.idUsuario,
        favorito: false,
        ocupado: false,
        requiereSesion: false,
        aviso: 'Solo las cuentas con rol viajero pueden guardar favoritos.',
      })
      return
    }

    const proximo = !favoritoActual
    setEstado({
      idRuta,
      idUsuario: usuario.idUsuario,
      favorito: favoritoActual,
      ocupado: true,
      requiereSesion: false,
      aviso: proximo ? 'Guardando en tus favoritos…' : 'Quitando de tus favoritos…',
    })

    try {
      if (proximo) {
        await favoritosApi.agregar(idRuta)
      } else {
        await favoritosApi.quitar(idRuta)
      }
      setEstado({
        idRuta,
        idUsuario: usuario.idUsuario,
        favorito: proximo,
        ocupado: false,
        requiereSesion: false,
        aviso: proximo
          ? 'Ruta guardada en tus favoritos de BIIN.'
          : 'Ruta eliminada de tus favoritos.',
      })
    } catch (e) {
      setEstado({
        idRuta,
        idUsuario: usuario.idUsuario,
        favorito: favoritoActual,
        ocupado: false,
        requiereSesion: false,
        aviso: e instanceof Error ? e.message : 'No se pudo actualizar tu favorito.',
      })
    }
  }

  return {
    favorito: favoritoActual,
    ocupado: vigente ? estado.ocupado : false,
    requiereSesion: vigente ? estado.requiereSesion : false,
    alternarFavorito,
    aviso: vigente
      ? estado.aviso
      : puedeGuardar
        ? 'Tus favoritos se sincronizan con tu cuenta de BIIN.'
        : 'Inicia sesión para guardar esta ruta en tus favoritos.',
  }
}
