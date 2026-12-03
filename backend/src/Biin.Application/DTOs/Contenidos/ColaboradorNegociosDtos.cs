using System.ComponentModel.DataAnnotations;
using Biin.Domain.Enums;

namespace Biin.Application.DTOs.Contenidos;

/// <summary>Campos opcionales por giro guardados en negocios.detalles_giro (jsonb).</summary>
public record DetallesGiroDto(
    // Restaurante / Comercio local
    string? RangoPrecio = null,
    string? PlatillosDestacados = null,
    string? HorarioCocina = null,
    bool? AceptaTarjeta = null);

public record OpinionRecienteNegocioDto(
    int IdOpinion,
    string Autor,
    DateTime Fecha,
    string Comentario,
    int Estrellas,
    IReadOnlyList<int> Fotos);

public record ResumenActividadNegocioDto(
    double? PromedioCalificacion,
    int TotalOpiniones,
    int TotalFavoritos,
    IReadOnlyList<OpinionRecienteNegocioDto> OpinionesRecientes);

public record NegocioColaboradorDto(
    int IdRecurso,
    string Titulo,
    string? Descripcion,
    string? Telefono,
    decimal? PrecioMinimoAprox,
    decimal? PrecioMaximoAprox,
    EstadoPublicacion EstadoPublicacion,
    EstadoRevisionNegocio EstadoRevision,
    string? MotivoRechazo,
    bool AbiertoHoy,
    DetallesGiroDto? DetallesGiro,
    UbicacionDto Ubicacion,
    IReadOnlyList<CategoriaResumenDto> Categorias,
    IReadOnlyList<FotografiaDto> Fotografias,
    IReadOnlyList<HorarioVisitaDto> Horarios,
    DateTime ActualizadoEn,
    bool? AbiertoAhora = null,
    ResumenActividadNegocioDto? Actividad = null);

public record ActualizarNegocioColaboradorRequest(
    [Required(ErrorMessage = "El nombre del negocio es obligatorio.")]
    [StringLength(150, MinimumLength = 3, ErrorMessage = "El nombre debe tener entre 3 y 150 caracteres.")]
    string Titulo,
    string? Descripcion,
    [StringLength(20, ErrorMessage = "El teléfono no puede pasar de 20 caracteres.")]
    string? Telefono,
    decimal? PrecioMinimoAprox,
    decimal? PrecioMaximoAprox,
    DetallesGiroDto? DetallesGiro = null,
    IReadOnlyList<HorarioVisitaDto>? Horarios = null,
    [StringLength(250, ErrorMessage = "La dirección de referencia no puede pasar de 250 caracteres.")]
    string? DireccionReferencia = null);

public record CambiarEstadoDiaNegocioRequest(bool AbiertoHoy);

public record RechazarNegocioRequest(
    [StringLength(500, ErrorMessage = "El motivo no puede pasar de 500 caracteres.")]
    string? Motivo);

public record NegocioPendienteRevisionDto(
    int IdRecurso,
    string Titulo,
    string? Descripcion,
    string Localidad,
    EstadoPublicacion EstadoPublicacion,
    EstadoRevisionNegocio EstadoRevision,
    string? MotivoRechazo,
    bool AbiertoHoy,
    IReadOnlyList<string> Categorias,
    DetallesGiroDto? DetallesGiro,
    DateTime ActualizadoEn,
    bool? AbiertoAhora = null,
    string? FotoPrincipal = null,
    int TotalFotografias = 0,
    IReadOnlyList<HorarioVisitaDto>? Horarios = null);

/// <summary>Alta autónoma: las coordenadas omitidas se toman de una ubicación registrada de la localidad.</summary>
public record CrearNegocioColaboradorRequest(
    [Required, StringLength(150, MinimumLength = 3)] string Titulo,
    string? Descripcion,
    [StringLength(20)] string? Telefono,
    decimal? PrecioMinimoAprox,
    decimal? PrecioMaximoAprox,
    [Range(1, int.MaxValue)] int IdLocalidad,
    [Required, MinLength(1)] IReadOnlyList<int> IdCategorias,
    string? DireccionReferencia = null,
    decimal? Latitud = null,
    decimal? Longitud = null,
    DetallesGiroDto? DetallesGiro = null,
    IReadOnlyList<HorarioVisitaDto>? Horarios = null);
