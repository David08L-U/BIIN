using Biin.Domain.Entities;
using Biin.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Biin.Api.Controllers;

/// <summary>Sirve fotografías de recursos y fotos de perfil almacenadas en PostgreSQL.</summary>
[ApiController]
public class FotografiasController(BiinDbContext db) : ControllerBase
{
    [HttpGet("/api/fotografias/{idFotografia:int}")]
    [AllowAnonymous]
    [ResponseCache(Duration = 3600, Location = ResponseCacheLocation.Any)]
    public async Task<IActionResult> ObtenerFotografiaRecurso(int idFotografia, CancellationToken ct)
    {
        var imagen = await db.Set<FotoRecursoBinario>()
            .AsNoTracking()
            .Where(x => x.IdFotografia == idFotografia)
            .Select(x => x.Imagen)
            .SingleOrDefaultAsync(ct);

        return imagen is null ? NotFound() : File(imagen, "image/jpeg");
    }

    [HttpGet("/api/usuarios/{idUsuario:int}/foto")]
    [AllowAnonymous]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> ObtenerFotoPerfil(int idUsuario, CancellationToken ct)
    {
        var imagen = await db.Set<FotoPerfil>()
            .AsNoTracking()
            .Where(x => x.IdUsuario == idUsuario)
            .Select(x => x.Imagen)
            .SingleOrDefaultAsync(ct);

        return imagen is null ? NotFound() : File(imagen, "image/jpeg");
    }
}
