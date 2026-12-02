import { useState } from 'react'
import { useNavigate } from 'react-router'
import { authApi } from '../../auth/api'
import { useAuth } from '../../auth/useAuth'
import { useConsultaApi } from '../../../hooks/useConsultaApi'
import { itinerariosApi } from '../../mi-viaje/api'
import { favoritosApi, rutaDeFavorito } from '../../mi-viaje/favoritosApi'
import { colaboradorApi } from '../../colaborador/api'
import { perfilApi } from '../api'
import PerfilVista from '../components/PerfilVista'

export default function PerfilPage() {
  const { usuario, accesoGoogle = false, cerrarSesion, actualizarUsuario } = useAuth()
  const navegar = useNavigate()
  if (!usuario) return null
  return (
    <PerfilCuenta
      key={`${usuario.idUsuario}:${usuario.roles.includes('colaborador')}`}
      esNegocio={usuario.roles.includes('colaborador')}
      idUsuario={usuario.idUsuario}
      nombre={usuario.nombre}
      correo={usuario.correo}
      accesoGoogle={accesoGoogle}
      cerrar={() => { cerrarSesion(); navegar('/login', { replace: true }) }}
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
        navegar('/login', { replace: true })
      }}
      onDesactivarCuenta={async contrasenaActual => {
        await perfilApi.desactivarCuenta({ contrasenaActual })
        cerrarSesion()
        navegar('/login', { replace: true })
      }}
    />
  )
}

function PerfilCuenta({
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
  const consulta = useConsultaApi(`perfil-viajes:${idUsuario}:${esNegocio}`, signal => esNegocio ? Promise.resolve([]) : itinerariosApi.listar(signal))
  const consultaFavoritos = useConsultaApi(`perfil-favoritos:${idUsuario}:${esNegocio}`, signal => esNegocio ? Promise.resolve([]) : favoritosApi.listar(undefined, signal))
  const negocios = useConsultaApi(`perfil-negocios:${idUsuario}:${esNegocio}`, signal => esNegocio ? colaboradorApi.listarMisNegocios(signal) : Promise.resolve([]))
  const recientes = [...(consulta.datos ?? [])].sort((a, b) => Date.parse(b.fechaCreacion) - Date.parse(a.fechaCreacion)).slice(0, 2)
  const favoritosRecientes = (consultaFavoritos.datos ?? []).slice(0, 4)
  return (
    <>
      <PerfilVista
        datos={{
          esNegocio,
          negocios: negocios.datos ?? [],
          cargandoNegocios: negocios.cargando,
          errorNegocios: negocios.error,
          nombre,
          correo,
          accesoGoogle,
          periodo,
          movilidad: [null, null, null],
          cargandoItinerarios: consulta.cargando,
          errorItinerarios: consulta.error,
          itinerarios: recientes.map(i => ({ id: String(i.idItinerario), nombre: i.nombre, paradas: i.totalActividades, url: `/mi-viaje/${i.idItinerario}`, icono: 'navigation', guardadoEn: i.fechaCreacion })),
          favoritos: favoritosRecientes.map(f => ({ idRecurso: f.idRecurso, titulo: f.titulo, tipo: f.tipo, localidad: f.localidad, disponible: f.disponible, url: rutaDeFavorito(f) })),
          cargandoFavoritos: consultaFavoritos.cargando,
        }}
        onCerrarSesion={cerrar}
        onActualizarPerfil={onActualizarPerfil}
        onCambiarContrasena={onCambiarContrasena}
        onDesactivarCuenta={onDesactivarCuenta}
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
