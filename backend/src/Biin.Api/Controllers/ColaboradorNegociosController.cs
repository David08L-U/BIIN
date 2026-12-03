using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Api.Helpers;
using Biin.Application.DTOs.Contenidos;
using Biin.Application.Services;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Biin.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Biin.Api.Controllers;

/// <summary>Panel Mi Negocio para colaboradores de restaurantes, hoteles y comercios locales.</summary>
[ApiController]
[Route("api/colaborador/negocios")]
[Authorize(Policy = PoliticasAutorizacion.RequiereColaboradorOAdministrador)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public class ColaboradorNegociosController(ColaboradorNegociosService colaboradores, BiinDbContext db) : ControllerBase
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

    /// <summary>Sube una fotografía real (JPG, PNG o WEBP, máx. 5 MB) al negocio del colaborador.</summary>
    [HttpPost("{id:int}/fotografias")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(NormalizadorImagen.MaxBytesEntrada + 1024 * 128)]
    [ProducesResponseType<NegocioColaboradorDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<NegocioColaboradorDto> SubirFotografia(
        int id,
        [FromForm] IFormFile? archivo,
        [FromForm] string? textoAlternativo,
        CancellationToken ct)
    {
        await colaboradores.AsegurarPuedeGestionarAsync(User.IdUsuario(), User.IsInRole(Roles.Administrador), id, ct);

        var totalActual = await db.Fotografias.CountAsync(f => f.IdRecurso == id, ct);
        if (totalActual >= 8)
            throw new ReglaNegocioException("Cada negocio admite hasta 8 fotografías.");

        var bytes = await NormalizadorImagen.NormalizarAsync(archivo, maxLado: 1600, calidad: 82, ct)
            ?? throw new ReglaNegocioException("Selecciona una imagen JPG, PNG o WEBP válida de hasta 5 MB.");

        var siguienteOrden = (await db.Fotografias
            .Where(f => f.IdRecurso == id)
            .Select(f => (int?)f.Orden)
            .MaxAsync(ct) ?? 0) + 1;

        var texto = string.IsNullOrWhiteSpace(textoAlternativo) ? "Fotografía del negocio" : textoAlternativo.Trim();
        if (texto.Length > 255) texto = texto[..255];

        var foto = new Fotografia
        {
            IdRecurso = id,
            UrlArchivo = "/api/fotografias/pendiente",
            TextoAlternativo = texto,
            Orden = siguienteOrden
        };
        db.Fotografias.Add(foto);
        await db.SaveChangesAsync(ct);

        foto.UrlArchivo = $"/api/fotografias/{foto.IdFotografia}";
        db.Set<FotoRecursoBinario>().Add(new FotoRecursoBinario
        {
            IdFotografia = foto.IdFotografia,
            Imagen = bytes,
            ActualizadoEn = DateTime.UtcNow
        });
        await db.SaveChangesAsync(ct);

        return await colaboradores.ObtenerDetalleAdminAsync(id, ct);
    }

    /// <summary>Elimina una fotografía del negocio del colaborador.</summary>
    [HttpDelete("{id:int}/fotografias/{idFotografia:int}")]
    [ProducesResponseType<NegocioColaboradorDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<NegocioColaboradorDto> QuitarFotografia(int id, int idFotografia, CancellationToken ct)
    {
        await colaboradores.AsegurarPuedeGestionarAsync(User.IdUsuario(), User.IsInRole(Roles.Administrador), id, ct);

        var foto = await db.Fotografias.SingleOrDefaultAsync(f => f.IdRecurso == id && f.IdFotografia == idFotografia, ct)
            ?? throw new NoEncontradoException("Fotografía no encontrada.");

        db.Fotografias.Remove(foto);
        await db.SaveChangesAsync(ct);

        return await colaboradores.ObtenerDetalleAdminAsync(id, ct);
    }
}
