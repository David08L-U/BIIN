using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Application.DTOs.Admin;
using Biin.Application.DTOs.Comun;
using Biin.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Biin.Api.Controllers;

/// <summary>Gestión administrativa de rutas de transporte, paradas, trazo y horarios (RF12, CU-12).</summary>
[ApiController]
[Route("api/admin/rutas")]
[Authorize(Policy = PoliticasAutorizacion.RequiereAdministrador)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public class AdminRutasController(AdminRutasService rutas) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<PaginaResultado<RutaAdminResumenDto>>(StatusCodes.Status200OK)]
    public Task<PaginaResultado<RutaAdminResumenDto>> Listar([FromQuery] FiltroRutasAdminRequest filtro, CancellationToken ct) =>
        rutas.ListarAsync(filtro, ct);

    [HttpGet("{idRuta:int}")]
    [ProducesResponseType<RutaAdminDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<RutaAdminDetalleDto> Obtener(int idRuta, CancellationToken ct) =>
        rutas.ObtenerAsync(idRuta, ct);

    [HttpPost]
    [ProducesResponseType<RutaAdminDetalleDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<RutaAdminDetalleDto>> Crear(GuardarRutaRequest req, CancellationToken ct)
    {
        var creada = await rutas.CrearAsync(User.IdUsuario(), req, ct);
        return CreatedAtAction(nameof(Obtener), new { idRuta = creada.IdRuta }, creada);
    }

    [HttpPut("{idRuta:int}")]
    [ProducesResponseType<RutaAdminDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<RutaAdminDetalleDto> Actualizar(int idRuta, GuardarRutaRequest req, CancellationToken ct) =>
        rutas.ActualizarAsync(User.IdUsuario(), idRuta, req, ct);

    [HttpPut("{idRuta:int}/paradas")]
    [ProducesResponseType<RutaAdminDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<RutaAdminDetalleDto> ReemplazarParadas(int idRuta, ReemplazarParadasRutaRequest req, CancellationToken ct) =>
        rutas.ReemplazarParadasAsync(User.IdUsuario(), idRuta, req, ct);

    [HttpPut("{idRuta:int}/puntos")]
    [ProducesResponseType<RutaAdminDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<RutaAdminDetalleDto> ReemplazarPuntos(int idRuta, ReemplazarPuntosRutaRequest req, CancellationToken ct) =>
        rutas.ReemplazarPuntosAsync(User.IdUsuario(), idRuta, req, ct);

    [HttpPut("{idRuta:int}/horarios")]
    [ProducesResponseType<RutaAdminDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<RutaAdminDetalleDto> ReemplazarHorarios(int idRuta, ReemplazarHorariosRutaRequest req, CancellationToken ct) =>
        rutas.ReemplazarHorariosAsync(User.IdUsuario(), idRuta, req, ct);

    [HttpPost("{idRuta:int}/publicar")]
    [ProducesResponseType<RutaAdminDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<RutaAdminDetalleDto> Publicar(int idRuta, CancellationToken ct) =>
        rutas.PublicarAsync(User.IdUsuario(), idRuta, ct);

    [HttpPost("{idRuta:int}/archivar")]
    [ProducesResponseType<RutaAdminDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<RutaAdminDetalleDto> Archivar(int idRuta, CancellationToken ct) =>
        rutas.ArchivarAsync(User.IdUsuario(), idRuta, ct);
}
