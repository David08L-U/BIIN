using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Application.DTOs.Admin;
using Biin.Application.DTOs.Comun;
using Biin.Application.DTOs.Contenidos;
using Biin.Application.Services;
using Biin.Domain.Exceptions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Biin.Api.Controllers;

/// <summary>Gestión de negocios, eventos y lugares por el administrador (CU-12, RF12, RNF04).</summary>
[ApiController]
[Route("api/admin/contenidos")]
[Authorize(Policy = PoliticasAutorizacion.RequiereAdministrador)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public class AdminContenidosController(
    AdminContenidosService contenidos,
    ColaboradorNegociosService colaboradores,
    IWebHostEnvironment env) : ControllerBase
{
    private const long TamanoMaximoFotoBytes = 5 * 1024 * 1024;
    private static readonly Dictionary<string, string[]> ExtensionesPermitidas = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = ["image/jpeg", "image/jpg", "image/pjpeg"],
        [".jpeg"] = ["image/jpeg", "image/jpg", "image/pjpeg"],
        [".png"] = ["image/png"],
        [".webp"] = ["image/webp"]
    };
    /// <summary>Lista contenidos en cualquier estado (pendiente, publicado, archivado).</summary>
    [HttpGet]
    [ProducesResponseType<PaginaResultado<ContenidoAdminDto>>(StatusCodes.Status200OK)]
    public Task<PaginaResultado<ContenidoAdminDto>> Listar([FromQuery] FiltroContenidosAdminRequest filtro, CancellationToken ct) =>
        contenidos.ListarAsync(filtro, ct);

    [HttpGet("{id:int}")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> Obtener(int id, CancellationToken ct) =>
        contenidos.ObtenerAsync(id, ct);

    [HttpPost("negocios")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ContenidoAdminDto>> CrearNegocio(GuardarNegocioRequest req, CancellationToken ct) =>
        Creado(await contenidos.CrearNegocioAsync(User.IdUsuario(), req, ct));

    [HttpPut("negocios/{id:int}")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> ActualizarNegocio(int id, GuardarNegocioRequest req, CancellationToken ct) =>
        contenidos.ActualizarNegocioAsync(User.IdUsuario(), id, req, ct);

    [HttpPost("lugares")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ContenidoAdminDto>> CrearLugar(GuardarLugarRequest req, CancellationToken ct) =>
        Creado(await contenidos.CrearLugarAsync(User.IdUsuario(), req, ct));

    [HttpPut("lugares/{id:int}")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> ActualizarLugar(int id, GuardarLugarRequest req, CancellationToken ct) =>
        contenidos.ActualizarLugarAsync(User.IdUsuario(), id, req, ct);

    [HttpPost("eventos")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ContenidoAdminDto>> CrearEvento(GuardarEventoRequest req, CancellationToken ct) =>
        Creado(await contenidos.CrearEventoAsync(User.IdUsuario(), req, ct));

    [HttpPut("eventos/{id:int}")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> ActualizarEvento(int id, GuardarEventoRequest req, CancellationToken ct) =>
        contenidos.ActualizarEventoAsync(User.IdUsuario(), id, req, ct);

    /// <summary>Programado, cancelado o finalizado (independiente de la publicación).</summary>
    [HttpPatch("eventos/{id:int}/estado")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> CambiarEstadoEvento(int id, CambiarEstadoEventoRequest req, CancellationToken ct) =>
        contenidos.CambiarEstadoEventoAsync(User.IdUsuario(), id, req, ct);

    [HttpPost("{id:int}/publicar")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> Publicar(int id, CancellationToken ct) =>
        contenidos.PublicarAsync(User.IdUsuario(), id, ct);

    /// <summary>Retira el contenido sin borrarlo.</summary>
    [HttpPost("{id:int}/archivar")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> Archivar(int id, CancellationToken ct) =>
        contenidos.ArchivarAsync(User.IdUsuario(), id, ct);

    [HttpPut("{id:int}/horarios")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> ReemplazarHorarios(int id, ReemplazarHorariosRequest req, CancellationToken ct) =>
        contenidos.ReemplazarHorariosAsync(User.IdUsuario(), id, req, ct);

    [HttpPost("{id:int}/fotografias")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> AgregarFotografia(int id, AgregarFotografiaRequest req, CancellationToken ct) =>
        contenidos.AgregarFotografiaAsync(User.IdUsuario(), id, req, ct);

    /// <summary>Sube una imagen real (JPG/PNG/WEBP, máx. 5 MB) y la asocia al contenido (17.2.3, RNF06).</summary>
    [HttpPost("{id:int}/fotografias/archivo")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(TamanoMaximoFotoBytes + 1024 * 128)]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ContenidoAdminDto> SubirFotografia(
        int id,
        [FromForm] IFormFile? archivo,
        [FromForm] string? textoAlternativo,
        CancellationToken ct)
    {
        if (archivo is null || archivo.Length == 0)
            throw new ReglaNegocioException("Debes seleccionar una imagen para subir.");
        if (archivo.Length > TamanoMaximoFotoBytes)
            throw new ReglaNegocioException("La imagen no puede superar los 5 MB.");

        var ext = Path.GetExtension(archivo.FileName ?? string.Empty).ToLowerInvariant();
        if (!ExtensionesPermitidas.TryGetValue(ext, out var mimesPermitidos) ||
            (!string.IsNullOrWhiteSpace(archivo.ContentType) &&
             !mimesPermitidos.Any(m => string.Equals(archivo.ContentType, m, StringComparison.OrdinalIgnoreCase))))
            throw new ReglaNegocioException("Solo se permiten imágenes JPG, PNG o WEBP.");

        var firma = new byte[12];
        await using (var lector = archivo.OpenReadStream())
        {
            var leidos = await lector.ReadAsync(firma.AsMemory(0, firma.Length), ct);
            if (!FirmaImagenValida(ext, firma.AsSpan(0, leidos)))
                throw new ReglaNegocioException("El contenido del archivo no corresponde a una imagen válida.");
        }

        // Validamos antes que el contenido exista para no dejar archivos huérfanos
        _ = await contenidos.ObtenerAsync(id, ct);

        var carpetaBase = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        var carpetaDestino = Path.Combine(carpetaBase, "uploads", "contenidos");
        Directory.CreateDirectory(carpetaDestino);

        var nombreArchivo = $"{Guid.NewGuid():N}{ext}";
        var rutaFisica = Path.Combine(carpetaDestino, nombreArchivo);

        try
        {
            await using (var destino = System.IO.File.Create(rutaFisica))
                await archivo.CopyToAsync(destino, ct);

            var urlRelativa = $"/uploads/contenidos/{nombreArchivo}";
            return await contenidos.AgregarFotografiaAsync(
                User.IdUsuario(),
                id,
                new AgregarFotografiaRequest(urlRelativa, textoAlternativo ?? string.Empty),
                ct);
        }
        catch
        {
            if (System.IO.File.Exists(rutaFisica))
                System.IO.File.Delete(rutaFisica);
            throw;
        }
    }

    private static bool FirmaImagenValida(string ext, ReadOnlySpan<byte> bytes) => ext switch
    {
        ".jpg" or ".jpeg" => bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
        ".png" => bytes.Length >= 8 && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47,
        ".webp" => bytes.Length >= 12 && bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
                   bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50,
        _ => false
    };

    [HttpDelete("{id:int}/fotografias/{idFotografia:int}")]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDto> QuitarFotografia(int id, int idFotografia, CancellationToken ct) =>
        contenidos.QuitarFotografiaAsync(User.IdUsuario(), id, idFotografia, ct);

    /// <summary>Cola de negocios con cambios enviados por colaboradores pendientes de revisión.</summary>
    [HttpGet("negocios/pendientes")]
    [ProducesResponseType<IReadOnlyList<NegocioPendienteRevisionDto>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<NegocioPendienteRevisionDto>> ListarNegociosPendientes(CancellationToken ct) =>
        colaboradores.ListarPendientesRevisionAsync(ct);

    /// <summary>Consulta el detalle completo de un negocio (ficha, ubicación, horarios y fotografías).</summary>
    [HttpGet("negocios/{id:int}")]
    [ProducesResponseType<NegocioColaboradorDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<NegocioColaboradorDto> ObtenerNegocio(int id, CancellationToken ct) =>
        colaboradores.ObtenerDetalleAdminAsync(id, ct);

    /// <summary>Aprueba los cambios propuestos por un colaborador y publica el negocio.</summary>
    [HttpPost("negocios/{id:int}/aprobar")]
    [ProducesResponseType<NegocioColaboradorDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<NegocioColaboradorDto> AprobarNegocio(int id, CancellationToken ct) =>
        colaboradores.AprobarNegocioAsync(User.IdUsuario(), id, ct);

    /// <summary>Rechaza los cambios de un negocio registrando el motivo para el colaborador.</summary>
    [HttpPost("negocios/{id:int}/rechazar")]
    [ProducesResponseType<NegocioColaboradorDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<NegocioColaboradorDto> RechazarNegocio(int id, [FromBody] RechazarNegocioRequest req, CancellationToken ct) =>
        colaboradores.RechazarNegocioAsync(User.IdUsuario(), id, req.Motivo, ct);

    private CreatedAtActionResult Creado(ContenidoAdminDto dto) =>
        CreatedAtAction(nameof(Obtener), new { id = dto.IdRecurso }, dto);
}
