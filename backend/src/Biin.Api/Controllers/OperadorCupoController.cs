using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Application.DTOs.Transporte;
using Biin.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Biin.Api.Controllers;

/// <summary>Operación en vivo y reporte de cupo disponible por conductores y checadores (RF04, CU-04).</summary>
[ApiController]
[Route("api/operador")]
[Authorize(Policy = PoliticasAutorizacion.RequiereOperador)]
public class OperadorCupoController(CupoService cupo) : ControllerBase
{
    [HttpGet("unidades")]
    public Task<IReadOnlyList<UnidadOperadorDto>> ListarUnidades(CancellationToken ct, [FromQuery] bool incluirInactivas = false) =>
        cupo.ListarUnidadesAsync(User.IdUsuario(), ct, incluirInactivas);

    [HttpPost("unidades")]
    public async Task<ActionResult<UnidadOperadorDto>> CrearCombi(GuardarCombiOperadorRequest solicitud, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await cupo.GuardarCombiAsync(User.IdUsuario(), null, solicitud, ct));

    [HttpPut("unidades/{idUnidad:int}")]
    public Task<UnidadOperadorDto> ActualizarCombi(int idUnidad, GuardarCombiOperadorRequest solicitud, CancellationToken ct) =>
        cupo.GuardarCombiAsync(User.IdUsuario(), idUnidad, solicitud, ct);

    [HttpPost("salidas")]
    public async Task<ActionResult<SalidaOperadorDto>> CrearSalida(CrearSalidaOperadorRequest solicitud, CancellationToken ct)
    {
        var salida = await cupo.CrearSalidaAsync(User.IdUsuario(), solicitud, ct);
        return StatusCode(StatusCodes.Status201Created, salida);
    }

    /// <summary>Lista las rutas activas asignadas al operador autenticado.</summary>
    [HttpGet("rutas")]
    [ProducesResponseType<IReadOnlyList<RutaOperadorDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public Task<IReadOnlyList<RutaOperadorDto>> ListarRutas(CancellationToken ct) =>
        cupo.ListarRutasAsignadasAsync(User.IdUsuario(), ct);

    /// <summary>Lista las salidas próximas o del día de las rutas asignadas al operador con su cupo vigente.</summary>
    [HttpGet("salidas")]
    [ProducesResponseType<IReadOnlyList<SalidaOperadorDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public Task<IReadOnlyList<SalidaOperadorDto>> ListarSalidas(
        [FromQuery] DateOnly? fecha,
        [FromQuery] int? idRuta,
        CancellationToken ct) =>
        cupo.ListarSalidasAsignadasAsync(User.IdUsuario(), fecha, idRuta, ct);

    /// <summary>Registra un reporte de asientos disponibles para una salida de una ruta asignada.</summary>
    [HttpPost("salidas/{idSalida:int}/cupo")]
    [ProducesResponseType<ReporteCupoDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ReporteCupoDto>> RegistrarReporte(
        int idSalida,
        [FromBody] RegistrarReporteCupoRequest solicitud,
        CancellationToken ct)
    {
        var reporte = await cupo.RegistrarReporteAsync(User.IdUsuario(), idSalida, solicitud, ct);
        return StatusCode(StatusCodes.Status201Created, reporte);
    }

    /// <summary>Actualiza el estado operativo de una salida asignada al operador.</summary>
    [HttpPatch("salidas/{idSalida:int}/estado")]
    [ProducesResponseType<SalidaOperadorDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<SalidaOperadorDto> ActualizarEstadoSalida(
        int idSalida,
        [FromBody] ActualizarEstadoSalidaOperadorRequest solicitud,
        CancellationToken ct) =>
        cupo.ActualizarEstadoSalidaAsync(User.IdUsuario(), idSalida, solicitud, ct);
}
