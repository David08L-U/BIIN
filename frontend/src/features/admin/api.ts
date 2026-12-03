import { api } from '../../services/api'
import type {
  BitacoraEntrada,
  EstadoCorreoAdmin,
  PruebaCorreoResultadoAdmin,
  CategoriaCatalogo,
  ContenidoAdmin,
  DetalleContenidoAdmin,
  DetalleNegocioAdmin,
  DetalleUsuarioAdmin,
  EstadoEventoAdmin,
  EstadoPublicacion,
  EstadoSalidaAdmin,
  GenerarSalidasResultado,
  LocalidadCatalogo,
  MunicipioCatalogo,
  NegocioPendienteRevision,
  PaginaAdmin,
  RecorridoAdminDetalle,
  RecorridoAdminResumen,
  RolAdmin,
  RutaAdminDetalle,
  RutaAdminResumen,
  SalidaAdmin,
  TarifaAdmin,
  TipoRecursoAdmin,
  UbicacionAdmin,
  UnidadAdmin,
  UsuarioAdmin,
} from './types'

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v))
  }
  const texto = sp.toString()
  return texto ? `?${texto}` : ''
}

export const adminApi = {
  rutas: {
    listar: (f?: { busqueda?: string; estado?: EstadoPublicacion | ''; pagina?: number; tamano?: number }, signal?: AbortSignal) =>
      api.get<PaginaAdmin<RutaAdminResumen>>(`/admin/rutas${qs({ busqueda: f?.busqueda, estado: f?.estado, pagina: f?.pagina ?? 1, tamano: f?.tamano ?? 50 })}`, signal),
    obtener: (idRuta: number, signal?: AbortSignal) => api.get<RutaAdminDetalle>(`/admin/rutas/${idRuta}`, signal),
    crear: (datos: { titulo: string; descripcion: string | null; codigo: string; activa: boolean }) =>
      api.post<RutaAdminDetalle>('/admin/rutas', datos),
    actualizar: (idRuta: number, datos: { titulo: string; descripcion: string | null; codigo: string; activa: boolean }) =>
      api.put<RutaAdminDetalle>(`/admin/rutas/${idRuta}`, datos),
    reemplazarParadas: (idRuta: number, paradas: Array<{ idUbicacion: number; permiteAbordar: boolean; permiteDescender: boolean }>) =>
      api.put<RutaAdminDetalle>(`/admin/rutas/${idRuta}/paradas`, { paradas }),
    reemplazarPuntos: (idRuta: number, puntos: Array<{ latitud: number; longitud: number }>) =>
      api.put<RutaAdminDetalle>(`/admin/rutas/${idRuta}/puntos`, { puntos }),
    reemplazarHorarios: (idRuta: number, horarios: Array<{ diaSemana: number; horaSalida: string; vigenteDesde: string; vigenteHasta: string | null }>) =>
      api.put<RutaAdminDetalle>(`/admin/rutas/${idRuta}/horarios`, { horarios }),
    publicar: (idRuta: number) => api.post<RutaAdminDetalle>(`/admin/rutas/${idRuta}/publicar`),
    archivar: (idRuta: number) => api.post<RutaAdminDetalle>(`/admin/rutas/${idRuta}/archivar`),
  },

  tarifas: {
    listar: (idRuta: number, signal?: AbortSignal) => api.get<TarifaAdmin[]>(`/admin/rutas/${idRuta}/tarifas`, signal),
    crear: (idRuta: number, datos: { ordenOrigen: number; ordenDestino: number; monto: number; vigenteDesde: string; vigenteHasta: string | null }) =>
      api.post<TarifaAdmin>(`/admin/rutas/${idRuta}/tarifas`, datos),
    cerrarVigencia: (idRuta: number, idTarifa: number, vigenteHasta: string) =>
      api.patch<TarifaAdmin>(`/admin/rutas/${idRuta}/tarifas/${idTarifa}/cerrar-vigencia`, { vigenteHasta }),
  },

  operacion: {
    listarUnidades: (signal?: AbortSignal) => api.get<UnidadAdmin[]>('/admin/unidades', signal),
    crearUnidad: (datos: { identificador: string; capacidad: number; activa: boolean }) =>
      api.post<UnidadAdmin>('/admin/unidades', datos),
    actualizarUnidad: (idUnidad: number, datos: { identificador: string; capacidad: number; activa: boolean }) =>
      api.put<UnidadAdmin>(`/admin/unidades/${idUnidad}`, datos),
    cambiarEstadoUnidad: (idUnidad: number, activa: boolean) =>
      api.patch<UnidadAdmin>(`/admin/unidades/${idUnidad}/estado`, { activa }),
    listarSalidas: (f?: { idRuta?: number; estado?: EstadoSalidaAdmin | ''; tamano?: number }, signal?: AbortSignal) =>
      api.get<PaginaAdmin<SalidaAdmin>>(`/admin/salidas${qs({ idRuta: f?.idRuta, estado: f?.estado, tamano: f?.tamano ?? 50 })}`, signal),
    crearSalida: (datos: { idRuta: number; idUnidad: number; salidaProgramada: string; capacidadHabilitada: number | null }) =>
      api.post<SalidaAdmin>('/admin/salidas', datos),
    cambiarEstadoSalida: (idSalida: number, estado: EstadoSalidaAdmin) =>
      api.patch<SalidaAdmin>(`/admin/salidas/${idSalida}/estado`, { estado }),
    generarSalidas: (idRuta: number, datos: { idUnidad: number; desde: string; hasta: string; capacidadHabilitada: number | null }) =>
      api.post<GenerarSalidasResultado>(`/admin/rutas/${idRuta}/salidas/generar`, datos),
  },

  contenidos: {
    listar: (f?: { tipo?: TipoRecursoAdmin | ''; estado?: EstadoPublicacion | ''; busqueda?: string; tamano?: number }, signal?: AbortSignal) =>
      api.get<PaginaAdmin<ContenidoAdmin>>(`/admin/contenidos${qs({ tipo: f?.tipo, estado: f?.estado, busqueda: f?.busqueda, tamano: f?.tamano ?? 50 })}`, signal),
    obtener: (id: number, signal?: AbortSignal) => api.get<ContenidoAdmin>(`/admin/contenidos/${id}`, signal),
    obtenerDetalle: (id: number, signal?: AbortSignal) => api.get<DetalleContenidoAdmin>(`/admin/contenidos/${id}/detalle`, signal),
    crearNegocio: (datos: { titulo: string; descripcion: string | null; idUbicacion: number; telefono: string | null; precioMinimoAprox: number | null; precioMaximoAprox: number | null; idCategorias: number[] }) =>
      api.post<ContenidoAdmin>('/admin/contenidos/negocios', datos),
    actualizarNegocio: (id: number, datos: { titulo: string; descripcion: string | null; idUbicacion: number; telefono: string | null; precioMinimoAprox: number | null; precioMaximoAprox: number | null; idCategorias: number[] }) =>
      api.put<ContenidoAdmin>(`/admin/contenidos/negocios/${id}`, datos),
    crearLugar: (datos: { titulo: string; descripcion: string | null; idUbicacion: number; costoAcceso: number | null; condicionesAcceso: string | null; idCategorias: number[] }) =>
      api.post<ContenidoAdmin>('/admin/contenidos/lugares', datos),
    actualizarLugar: (id: number, datos: { titulo: string; descripcion: string | null; idUbicacion: number; costoAcceso: number | null; condicionesAcceso: string | null; idCategorias: number[] }) =>
      api.put<ContenidoAdmin>(`/admin/contenidos/lugares/${id}`, datos),
    crearEvento: (datos: { titulo: string; descripcion: string | null; idUbicacion: number; inicio: string; fin: string; costoEntrada: number | null; contactoOrganizador: string | null; idCategorias: number[] }) =>
      api.post<ContenidoAdmin>('/admin/contenidos/eventos', datos),
    actualizarEvento: (id: number, datos: { titulo: string; descripcion: string | null; idUbicacion: number; inicio: string; fin: string; costoEntrada: number | null; contactoOrganizador: string | null; idCategorias: number[] }) =>
      api.put<ContenidoAdmin>(`/admin/contenidos/eventos/${id}`, datos),
    reemplazarHorarios: (id: number, horarios: Array<{ diaSemana: number; horaApertura: string; horaCierre: string }>) =>
      api.put<ContenidoAdmin>(`/admin/contenidos/${id}/horarios`, { horarios }),
    cambiarEstadoEvento: (id: number, estadoEvento: EstadoEventoAdmin) =>
      api.patch<ContenidoAdmin>(`/admin/contenidos/eventos/${id}/estado`, { estadoEvento }),
    publicar: (id: number) => api.post<ContenidoAdmin>(`/admin/contenidos/${id}/publicar`),
    archivar: (id: number) => api.post<ContenidoAdmin>(`/admin/contenidos/${id}/archivar`),
    agregarFotoUrl: (id: number, datos: { urlArchivo: string; textoAlternativo: string }) =>
      api.post<ContenidoAdmin>(`/admin/contenidos/${id}/fotografias`, datos),
    subirFotoArchivo: (id: number, archivo: File, textoAlternativo: string) => {
      const form = new FormData()
      form.append('archivo', archivo)
      form.append('textoAlternativo', textoAlternativo)
      return api.postForm<ContenidoAdmin>(`/admin/contenidos/${id}/fotografias/archivo`, form)
    },
    quitarFoto: (id: number, idFotografia: number) =>
      api.delete<ContenidoAdmin>(`/admin/contenidos/${id}/fotografias/${idFotografia}`),
    listarPendientesRevision: (signal?: AbortSignal) =>
      api.get<NegocioPendienteRevision[]>('/admin/contenidos/negocios/pendientes', signal),
    obtenerNegocio: (id: number, signal?: AbortSignal) =>
      api.get<DetalleNegocioAdmin>(`/admin/contenidos/negocios/${id}`, signal),
    cambiarEstadoDiaNegocio: (id: number, abiertoHoy: boolean) =>
      api.patch<DetalleNegocioAdmin>(`/colaborador/negocios/${id}/estado-dia`, { abiertoHoy }),
    aprobarNegocio: (id: number) =>
      api.post<unknown>(`/admin/contenidos/negocios/${id}/aprobar`),
    rechazarNegocio: (id: number, motivo: string | null) =>
      api.post<unknown>(`/admin/contenidos/negocios/${id}/rechazar`, { motivo }),
  },

  recorridos: {
    listar: (f?: { estado?: EstadoPublicacion | ''; busqueda?: string; tamano?: number }, signal?: AbortSignal) =>
      api.get<PaginaAdmin<RecorridoAdminResumen>>(`/admin/recorridos${qs({ estado: f?.estado, busqueda: f?.busqueda, tamano: f?.tamano ?? 50 })}`, signal),
    obtener: (idRecorrido: number, signal?: AbortSignal) => api.get<RecorridoAdminDetalle>(`/admin/recorridos/${idRecorrido}`, signal),
    crear: (datos: { titulo: string; descripcion: string | null; idLocalidadBase: number; etapas: Array<{ idRecurso: number; duracionSugeridaMin: number | null }> }) =>
      api.post<RecorridoAdminDetalle>('/admin/recorridos', datos),
    reemplazarEtapas: (idRecorrido: number, etapas: Array<{ idRecurso: number; duracionSugeridaMin: number | null }>) =>
      api.put<RecorridoAdminDetalle>(`/admin/recorridos/${idRecorrido}/etapas`, { etapas }),
    publicar: (idRecorrido: number) => api.post<RecorridoAdminDetalle>(`/admin/recorridos/${idRecorrido}/publicar`),
    archivar: (idRecorrido: number) => api.post<RecorridoAdminDetalle>(`/admin/recorridos/${idRecorrido}/archivar`),
  },

  geografia: {
    listarMunicipios: (signal?: AbortSignal) => api.get<MunicipioCatalogo[]>('/catalogos/municipios', signal),
    listarLocalidades: (idMunicipio?: number, signal?: AbortSignal) =>
      api.get<LocalidadCatalogo[]>(`/catalogos/localidades${qs({ idMunicipio })}`, signal),
    listarCategorias: (signal?: AbortSignal) => api.get<CategoriaCatalogo[]>('/catalogos/categorias', signal),
    crearLocalidad: (datos: { idMunicipio: number; nombre: string }) =>
      api.post<LocalidadCatalogo>('/admin/localidades', datos),
    actualizarLocalidad: (idLocalidad: number, datos: { idMunicipio: number; nombre: string }) =>
      api.put<LocalidadCatalogo>(`/admin/localidades/${idLocalidad}`, datos),
    listarUbicaciones: (idLocalidad: number, signal?: AbortSignal) =>
      api.get<UbicacionAdmin[]>(`/admin/localidades/${idLocalidad}/ubicaciones`, signal),
    crearUbicacion: (datos: { idLocalidad: number; direccionReferencia: string | null; latitud: number; longitud: number }) =>
      api.post<UbicacionAdmin>('/admin/ubicaciones', datos),
    actualizarUbicacion: (idUbicacion: number, datos: { idLocalidad: number; direccionReferencia: string | null; latitud: number; longitud: number }) =>
      api.put<UbicacionAdmin>(`/admin/ubicaciones/${idUbicacion}`, datos),
  },

  usuarios: {
    listarRoles: (signal?: AbortSignal) => api.get<RolAdmin[]>('/admin/roles', signal),
    listar: (f?: { busqueda?: string; rol?: string; activo?: string; tamano?: number }, signal?: AbortSignal) =>
      api.get<PaginaAdmin<UsuarioAdmin>>(`/admin/usuarios${qs({ busqueda: f?.busqueda, rol: f?.rol, activo: f?.activo, tamano: f?.tamano ?? 50 })}`, signal),
    obtener: (idUsuario: number, signal?: AbortSignal) =>
      api.get<DetalleUsuarioAdmin>(`/admin/usuarios/${idUsuario}`, signal),
    crear: (datos: { nombre: string; correo: string; contrasena: string; roles: string[]; idRutas?: number[]; idNegocios?: number[] }) =>
      api.post<DetalleUsuarioAdmin>('/admin/usuarios', datos),
    actualizarRoles: (idUsuario: number, roles: string[]) =>
      api.put<DetalleUsuarioAdmin>(`/admin/usuarios/${idUsuario}/roles`, { roles }),
    cambiarEstado: (idUsuario: number, activo: boolean) =>
      api.patch<DetalleUsuarioAdmin>(`/admin/usuarios/${idUsuario}/estado`, { activo }),
    actualizarRutasOperador: (idUsuario: number, idRutas: number[]) =>
      api.put<DetalleUsuarioAdmin>(`/admin/usuarios/${idUsuario}/rutas`, { idRutas }),
    actualizarNegociosColaborador: (idUsuario: number, idNegocios: number[]) =>
      api.put<DetalleUsuarioAdmin>(`/admin/usuarios/${idUsuario}/negocios`, { idNegocios }),
  },

  bitacora: {
    listar: (f?: { tabla?: string; accion?: string; desde?: string; hasta?: string; tamano?: number }, signal?: AbortSignal) =>
      api.get<PaginaAdmin<BitacoraEntrada>>(`/admin/bitacora${qs({ tabla: f?.tabla, accion: f?.accion, desde: f?.desde, hasta: f?.hasta, tamano: f?.tamano ?? 50 })}`, signal),
  },

  correo: {
    estado: (signal?: AbortSignal) => api.get<EstadoCorreoAdmin>('/admin/correo/estado', signal),
    probar: (correoDestino: string) =>
      api.post<PruebaCorreoResultadoAdmin>('/admin/correo/prueba', { correoDestino }),
  },
}
