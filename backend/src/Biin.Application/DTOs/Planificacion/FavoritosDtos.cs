using Biin.Domain.Enums;

namespace Biin.Application.DTOs.Planificacion;

/// <summary>Contenido guardado en favoritos por el viajero autenticado (RF10, CU-10, RNF07).</summary>
public record FavoritoDto(
    int IdRecurso,
    TipoRecurso Tipo,
    string Titulo,
    string? Descripcion,
    string? Localidad,
    string? Municipio,
    string? FotoPrincipal,
    bool Disponible,
    string? Aviso,
    DateTime FechaGuardado);
