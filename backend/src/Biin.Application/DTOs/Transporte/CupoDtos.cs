using Biin.Domain.Enums;

namespace Biin.Application.DTOs.Transporte;

public record RutaOperadorDto(
    int IdRuta,
    string Codigo,
    string Nombre,
    bool Activa);

public record SalidaOperadorDto(
    int IdSalida,
    int IdRuta,
    string CodigoRuta,
    string NombreRuta,
    int IdUnidad,
    string Unidad,
    DateTime SalidaProgramada,
    int CapacidadHabilitada,
    EstadoSalida Estado,
    string EstadoCupo,
    int? AsientosDisponibles,
    DateTime? ReporteRegistradoEn,
    DateTime? ReporteValidoHasta);

public record RegistrarReporteCupoRequest(
    int AsientosDisponibles,
    int? VigenciaMinutos = null,
    DateTime? ValidoHastaUtc = null);

public record ReporteCupoDto(
    int IdReporte,
    int IdSalida,
    int IdAutor,
    int AsientosDisponibles,
    int CapacidadHabilitada,
    DateTime RegistradoEn,
    DateTime ValidoHasta,
    string EstadoCupo);

public record ActualizarEstadoSalidaOperadorRequest(
    EstadoSalida Estado);

public record UnidadOperadorDto(int IdUnidad, string Identificador, int Capacidad, bool Activa = true, bool EsPropia = false);
public record GuardarCombiOperadorRequest(string Identificador, int Capacidad, bool Activa = true);
public record CrearSalidaOperadorRequest(int IdRuta, int IdUnidad, DateTime SalidaProgramada, int? CapacidadHabilitada = null);
