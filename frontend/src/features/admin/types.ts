/** Contratos TypeScript del panel de administración (/api/admin/*, RF12 / CU-12). */

export type EstadoPublicacion = 'pendiente' | 'publicado' | 'archivado'
export type TipoRecursoAdmin = 'ruta' | 'negocio' | 'evento' | 'lugar'
export type EstadoEventoAdmin = 'programado' | 'cancelado' | 'finalizado'
export type EstadoSalidaAdmin = 'programada' | 'en_curso' | 'completada' | 'cancelada'

export interface PaginaAdmin<T> {
  items: T[]
  total: number
  pagina: number
  tamano: number
}

// Rutas, paradas, puntos, horarios y tarifas
export interface RutaAdminResumen {
  idRuta: number
  codigo: string
  titulo: string
  descripcion: string | null
  estadoPublicacion: EstadoPublicacion
  activa: boolean
  totalParadas: number
  totalPuntos: number
  totalHorarios: number
  actualizadoEn: string
}

export interface ParadaAdmin {
  orden: number
  idUbicacion: number
  localidad: string
  municipio: string
  direccionReferencia: string | null
  latitud: number
  longitud: number
  permiteAbordar: boolean
  permiteDescender: boolean
}

export interface PuntoAdmin {
  orden: number
  latitud: number
  longitud: number
}

export interface HorarioRutaAdmin {
  idHorario: number
  diaSemana: number
  horaSalida: string
  vigenteDesde: string
  vigenteHasta: string | null
}

export interface RutaAdminDetalle {
  idRuta: number
  codigo: string
  titulo: string
  descripcion: string | null
  estadoPublicacion: EstadoPublicacion
  activa: boolean
  actualizadoEn: string
  paradas: ParadaAdmin[]
  puntos: PuntoAdmin[]
  horarios: HorarioRutaAdmin[]
}

export interface TarifaAdmin {
  idTarifa: number
  idRuta: number
  ordenOrigen: number
  localidadOrigen: string
  ordenDestino: number
  localidadDestino: string
  monto: number
  vigenteDesde: string
  vigenteHasta: string | null
  vigenteHoy: boolean
}

// Unidades y salidas
export interface UnidadAdmin {
  idUnidad: number
  identificador: string
  capacidad: number
  activa: boolean
}

export interface SalidaAdmin {
  idSalida: number
  idRuta: number
  codigoRuta: string
  tituloRuta: string
  idUnidad: number
  identificadorUnidad: string
  salidaProgramada: string
  capacidadHabilitada: number
  estado: EstadoSalidaAdmin
}

export interface GenerarSalidasResultado {
  idRuta: number
  salidasCreadas: number
  salidasOmitidasPorDuplicado: number
  salidas: SalidaAdmin[]
}

// Contenidos
export interface ContenidoAdmin {
  idRecurso: number
  tipo: TipoRecursoAdmin
  titulo: string
  descripcion: string | null
  estadoPublicacion: EstadoPublicacion
  creador: string
  revisor: string | null
  fechaRevision: string | null
  actualizadoEn: string
  localidad: string | null
  categorias: string[]
}

// Recorridos sugeridos
export interface RecorridoAdminResumen {
  idRecorrido: number
  titulo: string
  descripcion: string | null
  idLocalidadBase: number
  localidadBase: string
  estadoPublicacion: EstadoPublicacion
  totalEtapas: number
  duracionTotalMin: number
  actualizadoEn: string
}

export interface EtapaRecorridoAdmin {
  orden: number
  idRecurso: number
  tipo: TipoRecursoAdmin
  titulo: string
  descripcion: string | null
  duracionSugeridaMin: number | null
  localidad: string | null
  disponible: boolean
  aviso: string | null
}

export interface RecorridoAdminDetalle {
  idRecorrido: number
  titulo: string
  descripcion: string | null
  idLocalidadBase: number
  localidadBase: string
  idMunicipio: number
  municipio: string
  estadoPublicacion: EstadoPublicacion
  duracionTotalMin: number
  actualizadoEn: string
  etapas: EtapaRecorridoAdmin[]
}

// Geografía y catálogos
export interface MunicipioCatalogo {
  idMunicipio: number
  codigo: string
  nombre: string
}

export interface LocalidadCatalogo {
  idLocalidad: number
  idMunicipio: number
  municipio: string
  nombre: string
}

export interface UbicacionAdmin {
  idUbicacion: number
  direccionReferencia: string | null
  latitud: number
  longitud: number
  idLocalidad: number
  localidad: string
  idMunicipio: number
  municipio: string
}

export interface CategoriaCatalogo {
  idCategoria: number
  nombre: string
  totalRecursos: number
}

// Usuarios y roles
export interface RolAdmin {
  idRol: number
  nombre: string
}

export interface RutaOperadaAdmin {
  idRuta: number
  codigo: string
  titulo: string
  activa: boolean
  estadoPublicacion?: EstadoPublicacion
}

export interface NegocioColaboradoAdmin {
  idNegocio: number
  titulo: string
  estadoPublicacion: EstadoPublicacion
  estadoRevision: 'borrador' | 'pendiente' | 'aprobado' | 'rechazado'
  abiertoHoy: boolean
}

export interface DetalleUsuarioAdmin {
  idUsuario: number
  nombre: string
  correo: string
  activo: boolean
  fechaRegistro: string
  roles: string[]
  rutasOperadas: RutaOperadaAdmin[]
  negociosColaborados?: NegocioColaboradoAdmin[]
}

export interface UsuarioAdmin {
  idUsuario: number
  nombre: string
  correo: string
  activo: boolean
  fechaRegistro: string
  roles: string[]
  totalRutasOperadas: number
  totalNegociosColaborados?: number
}

export interface FotografiaAdmin {
  idFotografia: number
  urlArchivo: string
  textoAlternativo: string
  orden: number
}

export interface HorarioVisitaAdmin {
  diaSemana: number
  horaApertura: string
  horaCierre: string
}

export interface DetalleNegocioAdmin {
  idRecurso: number
  titulo: string
  descripcion: string | null
  telefono: string | null
  precioMinimoAprox: number | null
  precioMaximoAprox: number | null
  estadoPublicacion: EstadoPublicacion
  estadoRevision: 'borrador' | 'pendiente' | 'aprobado' | 'rechazado'
  motivoRechazo: string | null
  abiertoHoy: boolean
  ubicacion: UbicacionAdmin
  categorias: Array<{ idCategoria: number; nombre: string }>
  fotografias: FotografiaAdmin[]
  horarios: HorarioVisitaAdmin[]
  actualizadoEn: string
  abiertoAhora?: boolean | null
}

export interface DetalleContenidoAdmin {
  idRecurso: number
  tipo: TipoRecursoAdmin
  titulo: string
  descripcion: string | null
  estadoPublicacion: EstadoPublicacion
  creador: string
  revisor: string | null
  fechaRevision: string | null
  actualizadoEn: string
  ubicacion: UbicacionAdmin | null
  categorias: Array<{ idCategoria: number; nombre: string }>
  fotografias: FotografiaAdmin[]
  horarios: HorarioVisitaAdmin[]
  costoAcceso: number | null
  condicionesAcceso: string | null
  inicioEvento: string | null
  finEvento: string | null
  costoEntrada: number | null
  contactoOrganizador: string | null
  estadoEvento: EstadoEventoAdmin | null
}

export interface NegocioPendienteRevision {
  fotoPrincipal?: string | null
  totalFotografias?: number
  horarios?: Array<{ diaSemana: number; horaApertura: string; horaCierre: string }>
  idRecurso: number
  titulo: string
  descripcion: string | null
  localidad: string
  estadoPublicacion: EstadoPublicacion
  estadoRevision: 'borrador' | 'pendiente' | 'aprobado' | 'rechazado'
  motivoRechazo: string | null
  abiertoHoy: boolean
  categorias: string[]
  actualizadoEn: string
}

// Bitácora
export interface BitacoraEntrada {
  idBitacora: number
  idUsuario: number
  usuario: string
  accion: string
  tabla: string
  idRegistro: string
  detalle: string | null
  fecha: string
}

// Diagnóstico de correo SMTP
export interface EstadoCorreoAdmin {
  configurado: boolean
  modo: string
  servidor: string | null
  puerto: number
  usarSsl: boolean
  remitente: string | null
  timeoutSegundos: number
  configuracionValida: boolean
}

export interface PruebaCorreoResultadoAdmin {
  correoDestino: string
  servidor: string
  puerto: number
  enviadoEnUtc: string
}
