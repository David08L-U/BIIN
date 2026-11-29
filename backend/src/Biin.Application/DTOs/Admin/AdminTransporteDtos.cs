using System.ComponentModel.DataAnnotations;
using Biin.Domain.Enums;

namespace Biin.Application.DTOs.Admin;

// Administración de transporte: rutas, paradas, trazo, horarios, unidades y salidas (CU-12, RF12)

public record FiltroRutasAdminRequest(
    string? Busqueda = null,
    EstadoPublicacion? Estado = null,
    bool? Activa = null,
    int Pagina = 1,
    int Tamano = 20);

public record GuardarRutaRequest(
    [Required(ErrorMessage = "El título es obligatorio.")]
    [StringLength(150, MinimumLength = 3)]
    string Titulo,
    [StringLength(4000)]
    string? Descripcion,
    [Required(ErrorMessage = "El código de ruta es obligatorio.")]
    [StringLength(30, MinimumLength = 2)]
    string Codigo,
    bool Activa = true);

public record ParadaRutaAdminInput(
    [Range(1, int.MaxValue)]
    int IdUbicacion,
    bool PermiteAbordar = true,
    bool PermiteDescender = true);

public record ReemplazarParadasRutaRequest(
    [Required]
    IReadOnlyList<ParadaRutaAdminInput> Paradas);

public record PuntoRecorridoInput(decimal Latitud, decimal Longitud);

public record ReemplazarPuntosRutaRequest(
    [Required]
    IReadOnlyList<PuntoRecorridoInput> Puntos);

public record HorarioRutaInput(
    [Range(0, 6)]
    short DiaSemana,
    TimeOnly HoraSalida,
    DateOnly VigenteDesde,
    DateOnly? VigenteHasta = null);

public record ReemplazarHorariosRutaRequest(
    [Required]
    IReadOnlyList<HorarioRutaInput> Horarios);

public record RutaAdminResumenDto(
    int IdRuta,
    string Codigo,
    string Titulo,
    string? Descripcion,
    EstadoPublicacion EstadoPublicacion,
    bool Activa,
    int TotalParadas,
    int TotalPuntos,
    int TotalHorarios,
    DateTime ActualizadoEn);

public record ParadaAdminDto(
    int Orden,
    int IdUbicacion,
    string Localidad,
    string Municipio,
    string? DireccionReferencia,
    decimal Latitud,
    decimal Longitud,
    bool PermiteAbordar,
    bool PermiteDescender);

public record PuntoAdminDto(int Orden, decimal Latitud, decimal Longitud);

public record HorarioRutaAdminDto(
    int IdHorario,
    short DiaSemana,
    TimeOnly HoraSalida,
    DateOnly VigenteDesde,
    DateOnly? VigenteHasta);

public record RutaAdminDetalleDto(
    int IdRuta,
    string Codigo,
    string Titulo,
    string? Descripcion,
    EstadoPublicacion EstadoPublicacion,
    bool Activa,
    DateTime ActualizadoEn,
    IReadOnlyList<ParadaAdminDto> Paradas,
    IReadOnlyList<PuntoAdminDto> Puntos,
    IReadOnlyList<HorarioRutaAdminDto> Horarios);

// Unidades y salidas

public record GuardarUnidadRequest(
    [Required(ErrorMessage = "El identificador es obligatorio.")]
    [StringLength(40, MinimumLength = 2)]
    string Identificador,
    [Range(1, 60, ErrorMessage = "La capacidad debe estar entre 1 y 60 asientos.")]
    int Capacidad,
    bool Activa = true);

public record CambiarEstadoUnidadRequest(bool Activa);

public record UnidadAdminDto(
    int IdUnidad,
    string Identificador,
    int Capacidad,
    bool Activa);

public record FiltroSalidasAdminRequest(
    int? IdRuta = null,
    DateOnly? Desde = null,
    DateOnly? Hasta = null,
    EstadoSalida? Estado = null,
    int Pagina = 1,
    int Tamano = 30);

public record CrearSalidaAdminRequest(
    [Range(1, int.MaxValue)]
    int IdRuta,
    [Range(1, int.MaxValue)]
    int IdUnidad,
    DateTime SalidaProgramada,
    [Range(1, 60)]
    int? CapacidadHabilitada = null);

public record CambiarEstadoSalidaRequest(EstadoSalida Estado);

public record GenerarSalidasRequest(
    [Range(1, int.MaxValue)]
    int IdUnidad,
    DateOnly Desde,
    DateOnly Hasta,
    [Range(1, 60)]
    int? CapacidadHabilitada = null);

public record SalidaAdminDto(
    int IdSalida,
    int IdRuta,
    string CodigoRuta,
    string TituloRuta,
    int IdUnidad,
    string IdentificadorUnidad,
    DateTime SalidaProgramada,
    int CapacidadHabilitada,
    EstadoSalida Estado);

public record GenerarSalidasResultadoDto(
    int IdRuta,
    int SalidasCreadas,
    int SalidasOmitidasPorDuplicado,
    IReadOnlyList<SalidaAdminDto> Salidas);
