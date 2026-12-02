using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SkiaSharp;

namespace Biin.Api.Controllers;

[ApiController]
[Route("api/explorar/{idRecurso:int}/opiniones")]
public class OpinionesController(BiinDbContext db) : ControllerBase
{
    private const int MaxBytesFoto = 2 * 1024 * 1024;
    private const int TamanoPagina = 20;

    public record OpinionDto(int IdOpinion, string Autor, DateTime Fecha, string Comentario, int Estrellas, bool Propia, int[] Fotos);

    public sealed class Formulario
    {
        public string Comentario { get; set; } = "";
        public int Estrellas { get; set; }
        public List<int> ConservarFotos { get; set; } = [];
        public List<IFormFile> Fotos { get; set; } = [];
    }

    [HttpGet]
    [AllowAnonymous]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Listar(int idRecurso, [FromQuery] int pagina = 1, CancellationToken ct = default)
    {
        if (pagina is < 1 or > 100000) return BadRequest();
        if (!await Publicado(idRecurso, ct)) return NotFound();

        int? usuario = User.Identity?.IsAuthenticated == true ? User.IdUsuario() : null;
        var opiniones = db.Set<OpinionViajero>().AsNoTracking().Where(x => x.IdRecurso == idRecurso);
        var resumen = await opiniones.GroupBy(x => x.IdRecurso)
            .Select(x => new { Cantidad = x.Count(), Promedio = x.Average(o => o.Estrellas) }).SingleOrDefaultAsync(ct);
        var items = await opiniones.OrderByDescending(x => x.Fecha).ThenByDescending(x => x.IdOpinion)
            .Skip((pagina - 1) * TamanoPagina).Take(TamanoPagina)
            .Select(x => new OpinionDto(x.IdOpinion, x.Autor.Nombre.Contains("@") ? "Viajero de BIIN" : x.Autor.Nombre, x.Fecha, x.Comentario, x.Estrellas,
                x.IdUsuario == usuario, x.Fotos.OrderBy(f => f.IdFoto).Select(f => f.IdFoto).ToArray()))
            .ToListAsync(ct);
        var propia = usuario is null ? null : await opiniones.Where(x => x.IdUsuario == usuario)
            .Select(x => new OpinionDto(x.IdOpinion, x.Autor.Nombre.Contains("@") ? "Viajero de BIIN" : x.Autor.Nombre, x.Fecha, x.Comentario, x.Estrellas,
                true, x.Fotos.OrderBy(f => f.IdFoto).Select(f => f.IdFoto).ToArray())).SingleOrDefaultAsync(ct);
        return Ok(new { items, propia, cantidad = resumen?.Cantidad ?? 0, promedio = resumen?.Promedio, tamanoPagina = TamanoPagina });
    }

    [HttpGet("fotos/{idFoto:int}")]
    [AllowAnonymous]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Fotografia(int idRecurso, int idFoto, CancellationToken ct)
    {
        if (!await Publicado(idRecurso, ct)) return NotFound();
        var imagen = await db.Set<FotoOpinion>().AsNoTracking()
            .Where(x => x.IdFoto == idFoto && x.Opinion.IdRecurso == idRecurso)
            .Select(x => x.Imagen).SingleOrDefaultAsync(ct);
        return imagen is null ? NotFound() : File(imagen, "image/jpeg");
    }

    [HttpPost]
    [Authorize(Policy = PoliticasAutorizacion.RequiereViajero)]
    [RequestSizeLimit(7 * 1024 * 1024)]
    public Task<IActionResult> Crear(int idRecurso, [FromForm] Formulario formulario, CancellationToken ct) =>
        Guardar(idRecurso, null, formulario, ct);

    [HttpPut("{idOpinion:int}")]
    [Authorize(Policy = PoliticasAutorizacion.RequiereViajero)]
    [RequestSizeLimit(7 * 1024 * 1024)]
    public Task<IActionResult> Editar(int idRecurso, int idOpinion, [FromForm] Formulario formulario, CancellationToken ct) =>
        Guardar(idRecurso, idOpinion, formulario, ct);

    [HttpDelete("{idOpinion:int}")]
    [Authorize(Policy = PoliticasAutorizacion.RequiereViajero)]
    public async Task<IActionResult> Eliminar(int idRecurso, int idOpinion, CancellationToken ct)
    {
        if (!await Publicado(idRecurso, ct)) return NotFound();
        var usuario = User.IdUsuario();
        var cantidad = await db.Set<OpinionViajero>()
            .Where(x => x.IdRecurso == idRecurso && x.IdOpinion == idOpinion && x.IdUsuario == usuario)
            .ExecuteDeleteAsync(ct);
        return cantidad == 0 ? NotFound() : NoContent();
    }

    private async Task<IActionResult> Guardar(int idRecurso, int? idOpinion, Formulario formulario, CancellationToken ct)
    {
        if (!await Publicado(idRecurso, ct)) return NotFound();
        var usuario = User.IdUsuario();
        var comentario = formulario.Comentario.Trim();
        var conservar = formulario.ConservarFotos.ToHashSet();
        if (comentario.Length is < 1 or > 1000 || formulario.Estrellas is < 1 or > 5)
            return Problem("Escribe hasta 1000 caracteres y elige entre 1 y 5 estrellas.", statusCode: 400);
        if (conservar.Count + formulario.Fotos.Count > 3 || (idOpinion is null && conservar.Count > 0))
            return Problem("Puedes adjuntar hasta 3 fotografías.", statusCode: 400);

        var opinion = idOpinion is null
            ? new OpinionViajero { IdRecurso = idRecurso, IdUsuario = usuario, Fecha = DateTime.UtcNow }
            : await db.Set<OpinionViajero>().Include(x => x.Fotos).SingleOrDefaultAsync(
                x => x.IdRecurso == idRecurso && x.IdOpinion == idOpinion && x.IdUsuario == usuario, ct);
        if (opinion is null) return NotFound();
        if (conservar.Any(id => opinion.Fotos.All(f => f.IdFoto != id))) return BadRequest();

        var nuevas = new List<FotoOpinion>();
        foreach (var archivo in formulario.Fotos)
        {
            var foto = await NormalizarFoto(archivo, ct);
            if (foto is null)
                return Problem("Cada fotografía debe ser un JPEG o PNG válido de hasta 2 MB y 12 megapíxeles.", statusCode: 400);
            nuevas.Add(new FotoOpinion { Imagen = foto });
        }
        db.RemoveRange(opinion.Fotos.Where(x => !conservar.Contains(x.IdFoto)).ToArray());
        opinion.Fotos.AddRange(nuevas);
        opinion.Comentario = comentario;
        opinion.Estrellas = formulario.Estrellas;
        opinion.Revision++;
        if (idOpinion is null) db.Add(opinion);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Problem("La opinión cambió. Actualiza la lista antes de volver a editarla.", statusCode: 409);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return Problem("Ya publicaste una opinión de este sitio. Actualiza la lista para editarla.", statusCode: 409);
        }
        return NoContent();
    }

    private Task<bool> Publicado(int id, CancellationToken ct) => db.Recursos.AnyAsync(
        x => x.IdRecurso == id && x.EstadoPublicacion == EstadoPublicacion.Publicado && x.Tipo != TipoRecurso.Ruta, ct);

    internal static async Task<byte[]?> NormalizarFoto(IFormFile archivo, CancellationToken ct)
    {
        if (archivo.Length is <= 0 or > MaxBytesFoto) return null;
        using var entrada = new MemoryStream((int)archivo.Length);
        await archivo.CopyToAsync(entrada, ct);
        entrada.Position = 0;
        using var codec = SKCodec.Create(entrada);
        if (codec is null || codec.EncodedFormat is not (SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png))
            return null;
        var info = codec.Info;
        if (info.Width <= 0 || info.Height <= 0 || (long)info.Width * info.Height > 12_000_000) return null;
        var pixels = new SKImageInfo(info.Width, info.Height, SKColorType.Rgba8888, SKAlphaType.Premul);
        using var imagen = new SKBitmap(pixels);
        if (codec.GetPixels(pixels, imagen.GetPixels()) != SKCodecResult.Success) return null;

        var origen = codec.EncodedOrigin;
        var gira = origen is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
        var ancho = gira ? info.Height : info.Width;
        var alto = gira ? info.Width : info.Height;
        var escala = Math.Min(1, 1600.0 / Math.Max(ancho, alto));
        using var limpia = new SKBitmap(Math.Max(1, (int)(ancho * escala)), Math.Max(1, (int)(alto * escala)));
        using var lienzo = new SKCanvas(limpia);
        lienzo.Clear(SKColors.White);
        lienzo.Translate(limpia.Width / 2f, limpia.Height / 2f);
        lienzo.Scale((float)escala);
        var (angulo, reflejo) = origen switch
        {
            SKEncodedOrigin.TopRight => (0, true),
            SKEncodedOrigin.BottomRight => (180, false),
            SKEncodedOrigin.BottomLeft => (180, true),
            SKEncodedOrigin.LeftTop => (90, true),
            SKEncodedOrigin.RightTop => (90, false),
            SKEncodedOrigin.RightBottom => (270, true),
            SKEncodedOrigin.LeftBottom => (270, false),
            _ => (0, false),
        };
        lienzo.RotateDegrees(angulo);
        if (reflejo) lienzo.Scale(-1, 1);
        lienzo.DrawBitmap(imagen, -info.Width / 2f, -info.Height / 2f);
        using var salida = limpia.Encode(SKEncodedImageFormat.Jpeg, 82);
        return salida is not null && salida.Size <= MaxBytesFoto ? salida.ToArray() : null;
    }
}
