import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { authApi } from '../../auth/api'
import { useAuth } from '../../auth/useAuth'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { ApiError } from '../../../services/api'
import {
  listarItinerariosOffline,
  listarRecorridosOffline,
  observarCopiasOffline,
  type RegistroOffline,
} from '../../../offline'
import { itinerariosApi, type ItinerarioDetalleDto, type ItinerarioResumenDto } from '../../mi-viaje/api'
import { favoritosApi, rutaDeFavorito } from '../../mi-viaje/favoritosApi'
import type { RecorridoDetalle } from '../../recorridos/types'
import { colaboradorApi } from '../../colaborador/api'
import { perfilApi } from '../api'
import PerfilVista, { type ItinerarioPerfil } from '../components/PerfilVista'

export default function PerfilPage() {
  const { usuario, accesoGoogle = false, cerrarSesion, actualizarUsuario } = useAuth()
  const navegar = useNavigate()
  if (!usuario) return null
  return (
    <PerfilCuenta
      key={`${usuario.idUsuario}:${usuario.roles.includes('colaborador')}:${usuario.roles.includes('operador')}`}
      esOperador={usuario.roles.includes('operador')}
      esNegocio={usuario.roles.includes('colaborador')}
      idUsuario={usuario.idUsuario}
      nombre={usuario.nombre}
      correo={usuario.correo}
      accesoGoogle={accesoGoogle}
      cerrar={() => { cerrarSesion(); navegar('/login', { replace: true, state: null }) }}
      onActualizarPerfil={async datos => {
        const actualizado = await perfilApi.actualizar(datos)
        actualizarUsuario?.({
          idUsuario: actualizado.idUsuario,
          nombre: actualizado.nombre,
          correo: actualizado.correo,
          roles: actualizado.roles,
        })
      }}
      onCambiarContrasena={async datos => {
        await authApi.cambiarContrasena(datos)
        cerrarSesion()
        navegar('/login', { replace: true, state: null })
      }}
      onDesactivarCuenta={async contrasenaActual => {
        await perfilApi.desactivarCuenta({ contrasenaActual })
        cerrarSesion()
        navegar('/login', { replace: true, state: null })
      }}
    />
  )
}

async function listarItinerariosPerfil(signal: AbortSignal): Promise<{ items: ItinerarioResumenDto[]; desdeOffline: boolean }> {
  try {
    return { items: await itinerariosApi.listar(signal), desdeOffline: false }
  } catch (error) {
    if (error instanceof ApiError && error.estado === 0) return { items: [], desdeOffline: true }
    throw error
  }
}

function PerfilCuenta({
  esOperador,
  esNegocio,
  idUsuario,
  nombre,
  correo,
  accesoGoogle,
  cerrar,
  onActualizarPerfil,
  onCambiarContrasena,
  onDesactivarCuenta,
}: {
  esOperador: boolean
  esNegocio: boolean
  idUsuario: number
  nombre: string
  correo: string
  accesoGoogle: boolean
  cerrar: () => void
  onActualizarPerfil: (datos: { nombre: string; correo: string }) => Promise<void>
  onCambiarContrasena: (datos: { contrasenaActual: string; contrasenaNueva: string }) => Promise<void>
  onDesactivarCuenta: (contrasenaActual: string) => Promise<void>
}) {
  const [periodo] = useState(() => new Date().toLocaleDateString('es-MX', { month: 'long' }))
  const [copiasItinerarios, setCopiasItinerarios] = useState<RegistroOffline<ItinerarioDetalleDto>[]>([])
  const [copiasRecorridos, setCopiasRecorridos] = useState<RegistroOffline<RecorridoDetalle>[]>([])
  const [fotoUrl, setFotoUrl] = useState<string | undefined>(`/api/usuarios/${idUsuario}/foto`)
  const consulta = useConsultaApi(`perfil-viajes:${idUsuario}:${esNegocio}`, signal =>
    esNegocio ? Promise.resolve({ items: [], desdeOffline: false }) : listarItinerariosPerfil(signal),
  )
  const consultaFavoritos = useConsultaApi(`perfil-favoritos:${idUsuario}:${esNegocio}`, signal => esNegocio ? Promise.resolve([]) : favoritosApi.listar(undefined, signal))
  const negocios = useConsultaApi(`perfil-negocios:${idUsuario}:${esNegocio}`, signal => esNegocio ? colaboradorApi.listarMisNegocios(signal) : Promise.resolve([]))

  useEffect(() => {
    if (esNegocio) return
    let cancelado = false
    const actualizar = () => {
      void Promise.all([
        listarItinerariosOffline<ItinerarioDetalleDto>(idUsuario).catch(() => []),
        listarRecorridosOffline<RecorridoDetalle>().catch(() => []),
      ]).then(([itinerarios, recorridos]) => {
        if (!cancelado) {
          setCopiasItinerarios(itinerarios)
          setCopiasRecorridos(recorridos)
        }
      })
    }
    actualizar()
    const dejar = observarCopiasOffline(actualizar)
    const alReconectar = () => {
      consulta.reintentar()
      consultaFavoritos.reintentar()
    }
    window.addEventListener('online', alReconectar)
    return () => {
      cancelado = true
      dejar()
      window.removeEventListener('online', alReconectar)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [esNegocio, idUsuario])

  const recientesServidor = [...(consulta.datos?.items ?? [])]
    .sort((a, b) => Date.parse(b.fechaCreacion) - Date.parse(a.fechaCreacion))
  const idsServidor = new Set(recientesServidor.map(i => i.idItinerario))

  const itinerariosCombinados: ItinerarioPerfil[] = [
    ...recientesServidor.map(i => ({
      id: `itinerario:${i.idItinerario}`,
      nombre: i.nombre,
      paradas: i.totalActividades,
      url: `/mi-viaje/${i.idItinerario}`,
      icono: 'navigation',
      guardadoEn: i.fechaCreacion,
    })),
    ...copiasItinerarios
      .filter(c => !idsServidor.has(c.id))
      .map(c => ({
        id: `offline-itinerario:${c.id}`,
        nombre: c.titulo,
        paradas: c.datos?.actividades?.length ?? 0,
        url: `/mi-viaje/${c.id}`,
        icono: 'navigation',
        guardadoEn: c.guardadoEn,
      })),
    ...copiasRecorridos.map(r => ({
      id: `offline-recorrido:${r.id}`,
      nombre: r.titulo,
      paradas: r.datos?.etapas?.length ?? 0,
      url: `/recorridos/${r.id}/itinerario`,
      icono: 'route',
      guardadoEn: r.guardadoEn,
    })),
  ].slice(0, 4)

  const favoritosRecientes = (consultaFavoritos.datos ?? []).slice(0, 4)
  return (
    <>
      <PerfilVista
        datos={{
          esOperador,
          esNegocio,
          negocios: negocios.datos ?? [],
          cargandoNegocios: negocios.cargando,
          errorNegocios: negocios.error,
          nombre,
          correo,
          foto: fotoUrl,
          accesoGoogle,
          periodo,
          movilidad: [null, null, null],
          cargandoItinerarios: consulta.cargando,
          errorItinerarios: consulta.error,
          itinerarios: itinerariosCombinados,
          favoritos: favoritosRecientes.map(f => ({ idRecurso: f.idRecurso, titulo: f.titulo, tipo: f.tipo, localidad: f.localidad, disponible: f.disponible, url: rutaDeFavorito(f) })),
          cargandoFavoritos: consultaFavoritos.cargando,
        }}
        onCerrarSesion={cerrar}
        onActualizarPerfil={onActualizarPerfil}
        onCambiarContrasena={onCambiarContrasena}
        onDesactivarCuenta={onDesactivarCuenta}
        onSubirFoto={async (archivo) => {
          const resp = await perfilApi.subirFoto(archivo)
          setFotoUrl(resp.fotoUrl)
        }}
        onQuitarFoto={async () => {
          await perfilApi.quitarFoto()
          setFotoUrl(undefined)
        }}
        onQuitarFavorito={async (idRecurso) => {
          await favoritosApi.quitar(idRecurso)
          consultaFavoritos.reintentar()
        }}
      />
      {negocios.error && <button type="button" onClick={negocios.reintentar}>Reintentar negocios</button>}
      {consulta.error && <button type="button" onClick={consulta.reintentar}>Reintentar itinerarios</button>}
    </>
  )
}
