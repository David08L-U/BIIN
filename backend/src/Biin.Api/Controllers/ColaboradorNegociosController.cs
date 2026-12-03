using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Application.DTOs.Contenidos;
using Biin.Application.Services;
using Biin.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Biin.Api.Controllers;

/// <summary>Panel Mi Negocio para colaboradores de restaurantes, hoteles y comercios locales.</summary>
[ApiController]
[Route("api/colaborador/negocios")]
[Authorize(Policy = PoliticasAutorizacion.RequiereColaboradorOAdministrador)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public class ColaboradorNegociosController(ColaboradorNegociosService colaboradores) : ControllerBase
{
    /// <summary>Lista únicamente los negocios asignados al colaborador autenticado.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<NegocioColaboradorDto>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<NegocioColaboradorDto>> Listar(CancellationToken ct) =>
        colaboradores.ListarAsignadosAsync(User.IdUsuario(), User.IsInRole(Roles.Administrador), ct);

    /// <summary>Crea un negocio propio y lo envía a revisión administrativa.</summary>
    [HttpPost]
    [ProducesResponseType<NegocioColaboradorDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<NegocioColaboradorDto>> Crear([FromBody] CrearNegocioColaboradorRequest req, CancellationToken ct)
    {
        var creado = await colaboradores.CrearAsync(User.IdUsuario(), req, ct);
        return Created($"/api/colaborador/negocios/{creado.IdRecurso}", creado);
    }

    /// <summary>Actualiza la ficha del negocio asignado y la envía a revisión del administrador.</summary>
    [HttpPut("{id:int}")]
    [ProducesResponseType<NegocioColaboradorDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<NegocioColaboradorDto> Actualizar(
        int id,
        [FromBody] ActualizarNegocioColaboradorRequest req,
        CancellationToken ct) =>
        colaboradores.ActualizarAsync(User.IdUsuario(), User.IsInRole(Roles.Administrador), id, req, ct);

    /// <summary>Cambia al instante si el negocio está abierto hoy o cerrado temporalmente.</summary>
    [HttpPatch("{id:int}/estado-dia")]
    [ProducesResponseType<NegocioColaboradorDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<NegocioColaboradorDto> CambiarEstadoDia(
        int id,
        [FromBody] CambiarEstadoDiaNegocioRequest req,
        CancellationToken ct) =>
        colaboradores.CambiarEstadoDiaAsync(User.IdUsuario(), User.IsInRole(Roles.Administrador), id, req.AbiertoHoy, ct);
}
