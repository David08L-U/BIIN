using Biin.Api.Extensions;
using Biin.Api.Helpers;
using Biin.Application.DTOs.Usuarios;
using Biin.Application.Services;
using Biin.Domain.Entities;
using Biin.Domain.Exceptions;
using Biin.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Biin.Api.Controllers;

/// <summary>Gestión del perfil propio del usuario autenticado (CU-01, RF01).</summary>
[ApiController]
[Route("api/usuarios")]
[Authorize]
public class UsuariosController(UsuariosService usuarios, BiinDbContext db) : ControllerBase
{
    /// <summary>Devuelve el perfil completo del usuario autenticado, incluyendo roles y rutas operadas.</summary>
    [HttpGet("perfil")]
    [ProducesResponseType<PerfilUsuarioDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public Task<PerfilUsuarioDto> ObtenerPerfil(CancellationToken ct) =>
        usuarios.ObtenerPerfilAsync(User.IdUsuario(), ct);

    /// <summary>Devuelve el perfil del usuario junto con los conteos reales de itinerarios y favoritos guardados.</summary>
    [HttpGet("perfil/resumen")]
    [ProducesResponseType<ResumenPerfilDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public Task<ResumenPerfilDto> ObtenerResumenPerfil(CancellationToken ct) =>
        usuarios.ObtenerResumenPerfilAsync(User.IdUsuario(), ct);

    /// <summary>Actualiza el nombre y correo del usuario autenticado.</summary>
    [HttpPut("perfil")]
    [ProducesResponseType<PerfilUsuarioDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public Task<PerfilUsuarioDto> ActualizarPerfil(ActualizarPerfilRequest req, CancellationToken ct) =>
        usuarios.ActualizarPerfilAsync(User.IdUsuario(), req, ct);

    /// <summary>Desactiva lógicamente la cuenta del usuario autenticado confirmando su contraseña.</summary>
    [HttpDelete("perfil")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> DesactivarCuenta([FromBody] DesactivarCuentaRequest req, CancellationToken ct)
    {
        await usuarios.DesactivarCuentaPropiaAsync(
            User.IdUsuario(),
            req,
            User.Jti(),
            User.ExpiraEnUtc(),
            ct);
        return NoContent();
    }

    /// <summary>Sube o reemplaza la fotografía de perfil del usuario autenticado (JPG, PNG o WEBP, máx. 5 MB).</summary>
    [HttpPut("perfil/foto")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(NormalizadorImagen.MaxBytesEntrada + 1024 * 128)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> SubirFotoPerfil([FromForm] IFormFile? archivo, CancellationToken ct)
    {
        var bytes = await NormalizadorImagen.NormalizarAsync(archivo, maxLado: 512, calidad: 84, ct)
            ?? throw new ReglaNegocioException("Selecciona una imagen JPG, PNG o WEBP válida de hasta 5 MB.");

        var idUsuario = User.IdUsuario();
        var ahora = DateTime.UtcNow;
        var existente = await db.Set<FotoPerfil>().SingleOrDefaultAsync(x => x.IdUsuario == idUsuario, ct);
        if (existente is null)
        {
            db.Set<FotoPerfil>().Add(new FotoPerfil { IdUsuario = idUsuario, Imagen = bytes, ActualizadoEn = ahora });
        }
        else
        {
            existente.Imagen = bytes;
            existente.ActualizadoEn = ahora;
        }
        await db.SaveChangesAsync(ct);

        var version = new DateTimeOffset(ahora).ToUnixTimeMilliseconds();
        return Ok(new { fotoUrl = $"/api/usuarios/{idUsuario}/foto?v={version}" });
    }

    /// <summary>Elimina la fotografía de perfil del usuario autenticado.</summary>
    [HttpDelete("perfil/foto")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> QuitarFotoPerfil(CancellationToken ct)
    {
        var idUsuario = User.IdUsuario();
        await db.Set<FotoPerfil>().Where(x => x.IdUsuario == idUsuario).ExecuteDeleteAsync(ct);
        return NoContent();
    }
}
