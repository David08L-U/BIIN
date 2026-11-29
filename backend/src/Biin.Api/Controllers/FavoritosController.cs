using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Application.DTOs.Planificacion;
using Biin.Application.Services;
using Biin.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Biin.Api.Controllers;

/// <summary>Mi Viaje: favoritos del viajero autenticado (RF10, CU-10). Cada usuario solo accede a los suyos.</summary>
[ApiController]
[Route("api/favoritos")]
[Authorize(Policy = PoliticasAutorizacion.RequiereViajero)]
public class FavoritosController(FavoritosService favoritos) : ControllerBase
{
    /// <summary>Lista favoritos del viajero ordenados del más reciente al más antiguo, filtrables por tipo.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<FavoritoDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public Task<IReadOnlyList<FavoritoDto>> Listar([FromQuery] TipoRecurso? tipo, CancellationToken ct) =>
        favoritos.ListarAsync(User.IdUsuario(), tipo, ct);

    /// <summary>Identificadores de recursos guardados por el viajero (para marcar corazones en listados).</summary>
    [HttpGet("ids")]
    [ProducesResponseType<IReadOnlyList<int>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public Task<IReadOnlyList<int>> ListarIds(CancellationToken ct) =>
        favoritos.ListarIdsAsync(User.IdUsuario(), ct);

    /// <summary>Guarda un recurso publicado en favoritos (idempotente: 201 si se creó, 200 si ya existía).</summary>
    [HttpPost("{idRecurso:int}")]
    [ProducesResponseType<FavoritoDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<FavoritoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<FavoritoDto>> Agregar(int idRecurso, CancellationToken ct)
    {
        var (favorito, creado) = await favoritos.AgregarAsync(User.IdUsuario(), idRecurso, ct);
        return creado
            ? StatusCode(StatusCodes.Status201Created, favorito)
            : Ok(favorito);
    }

    /// <summary>Elimina un recurso de los favoritos del viajero.</summary>
    [HttpDelete("{idRecurso:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Quitar(int idRecurso, CancellationToken ct)
    {
        await favoritos.QuitarAsync(User.IdUsuario(), idRecurso, ct);
        return NoContent();
    }
}
