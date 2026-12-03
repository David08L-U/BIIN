export type EstadoSalidaOperador = 'programada' | 'en_curso' | 'finalizada' | 'cancelada'

export type EstadoCupoOperador = 'confirmado' | 'no_confirmado'

export interface RutaOperador {
  idRuta: number
  codigo: string
  nombre: string
  activa: boolean
}

export interface SalidaOperador {
  idSalida: number
  idRuta: number
  codigoRuta: string
  nombreRuta: string
  idUnidad: number
  unidad: string
  salidaProgramada: string
  capacidadHabilitada: number
  estado: EstadoSalidaOperador
  estadoCupo: EstadoCupoOperador
  asientosDisponibles: number | null
  reporteRegistradoEn: string | null
  reporteValidoHasta: string | null
}

export interface RegistrarReporteCupoPayload {
  asientosDisponibles: number
  vigenciaMinutos?: number
}

export interface ReporteCupoRespuesta {
  idReporte: number
  idSalida: number
  idAutor: number
  asientosDisponibles: number
  capacidadHabilitada: number
  registradoEn: string
  validoHasta: string
  estadoCupo: EstadoCupoOperador
}

export interface UnidadOperador { idUnidad: number; identificador: string; capacidad: number; activa?: boolean; esPropia?: boolean }
export interface CrearSalidaPayload { idRuta: number; idUnidad: number; salidaProgramada: string; capacidadHabilitada?: number }

export interface GuardarCombiPayload { identificador: string; capacidad: number; activa: boolean }
