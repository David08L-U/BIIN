export type EstadoRevisionNegocio = 'borrador' | 'pendiente' | 'aprobado' | 'rechazado'

export interface DetallesGiro {
  // Restaurante
  rangoPrecio?: string | null
  platillosDestacados?: string | null
  horarioCocina?: string | null
  aceptaTarjeta?: boolean | null
  // Hotel / Hospedaje
  tarifaNocheDesde?: number | null
  tarifaNocheHasta?: number | null
  checkIn?: string | null
  checkOut?: string | null
  servicios?: string[] | null
  contactoReserva?: string | null
}

export interface HorarioVisitaColaborador {
  diaSemana: number
  horaApertura: string
  horaCierre: string
}

export interface NegocioColaborador {
  idRecurso: number
  titulo: string
  descripcion: string | null
  telefono: string | null
  precioMinimoAprox: number | null
  precioMaximoAprox: number | null
  estadoPublicacion: 'pendiente' | 'publicado' | 'archivado'
  estadoRevision: EstadoRevisionNegocio
  motivoRechazo: string | null
  abiertoHoy: boolean
  detallesGiro: DetallesGiro | null
  ubicacion: {
    idUbicacion: number
    direccionReferencia: string | null
    latitud: number
    longitud: number
    localidad: string
    municipio: string
  }
  categorias: Array<{ idCategoria: number; nombre: string }>
  fotografias: Array<{ idFotografia: number; urlArchivo: string; textoAlternativo: string; orden: number }>
  horarios: HorarioVisitaColaborador[]
  actualizadoEn: string
}

export interface ActualizarNegocioColaboradorPayload {
  titulo: string
  descripcion: string | null
  telefono: string | null
  precioMinimoAprox: number | null
  precioMaximoAprox: number | null
  detallesGiro: DetallesGiro | null
  horarios?: HorarioVisitaColaborador[]
}
