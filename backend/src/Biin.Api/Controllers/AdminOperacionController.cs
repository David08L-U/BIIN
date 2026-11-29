using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Application.DTOs.Admin;
using Biin.Application.DTOs.Comun;
using Biin.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Biin.Api.Controllers;

/// <summary>Gestión administrativa de unidades (combis) y salidas programadas (RF12, CU-12).</summary>
[ApiController]
[Route("api/admin")]
[Authorize(Policy = PoliticasAutorizacion.RequiereAdministrador)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public class AdminOperacionController(AdminOperacionService operacion) : ControllerBase
{
    [HttpGet("unidades")]
    [ProducesResponseType<IReadOnlyList<UnidadAdminDto>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<UnidadAdminDto>> ListarUnidades([FromQuery] bool? soloActivas, CancellationToken ct) =>
        operacion.ListarUnidadesAsync(soloActivas, ct);

    [HttpPost("unidades")]
    [ProducesResponseType<UnidadAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UnidadAdminDto>> CrearUnidad(GuardarUnidadRequest req, CancellationToken ct)
    {
        var creada = await operacion.CrearUnidadAsync(User.IdUsuario(), req, ct);
        return StatusCode(StatusCodes.Status201Created, creada);
    }

    [HttpPut("unidades/{idUnidad:int}")]
    [ProducesResponseType<UnidadAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<UnidadAdminDto> ActualizarUnidad(int idUnidad, GuardarUnidadRequest req, CancellationToken ct) =>
        operacion.ActualizarUnidadAsync(User.IdUsuario(), idUnidad, req, ct);

    [HttpPatch("unidades/{idUnidad:int}/estado")]
    [ProducesResponseType<UnidadAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<UnidadAdminDto> CambiarEstadoUnidad(int idUnidad, CambiarEstadoUnidadRequest req, CancellationToken ct) =>
        operacion.CambiarEstadoUnidadAsync(User.IdUsuario(), idUnidad, req, ct);

    [HttpGet("salidas")]
    [ProducesResponseType<PaginaResultado<SalidaAdminDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public Task<PaginaResultado<SalidaAdminDto>> ListarSalidas([FromQuery] FiltroSalidasAdminRequest filtro, CancellationToken ct) =>
        operacion.ListarSalidasAsync(filtro, ct);

    [HttpPost("salidas")]
    [ProducesResponseType<SalidaAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<SalidaAdminDto>> CrearSalida(CrearSalidaAdminRequest req, CancellationToken ct)
    {
        var creada = await operacion.CrearSalidaAsync(User.IdUsuario(), req, ct);
        return StatusCode(StatusCodes.Status201Created, creada);
    }

    [HttpPatch("salidas/{idSalida:int}/estado")]
    [ProducesResponseType<SalidaAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<SalidaAdminDto> CambiarEstadoSalida(int idSalida, CambiarEstadoSalidaRequest req, CancellationToken ct) =>
        operacion.CambiarEstadoSalidaAsync(User.IdUsuario(), idSalida, req, ct);

    /// <summary>Genera salidas programadas en un rango de días a partir de los horarios vigentes de la ruta.</summary>
    [HttpPost("rutas/{idRuta:int}/salidas/generar")]
    [ProducesResponseType<GenerarSalidasResultadoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<GenerarSalidasResultadoDto> GenerarSalidas(int idRuta, GenerarSalidasRequest req, CancellationToken ct) =>
        operacion.GenerarSalidasDesdeHorariosAsync(User.IdUsuario(), idRuta, req, ct);
}
