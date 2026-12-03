using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Api.Helpers;
using Biin.Application.DTOs.Admin;
using Biin.Application.DTOs.Comun;
using Biin.Application.DTOs.Contenidos;
using Biin.Application.Services;
using Biin.Domain.Entities;
using Biin.Domain.Exceptions;
using Biin.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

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
    BiinDbContext db) : ControllerBase
{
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

    /// <summary>Devuelve la ficha completa editable de un lugar o evento (ubicación, categorías, horarios, fotos y campos específicos).</summary>
    [HttpGet("{id:int}/detalle")]
    [ProducesResponseType<ContenidoAdminDetalleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public Task<ContenidoAdminDetalleDto> ObtenerDetalle(int id, CancellationToken ct) =>
        contenidos.ObtenerDetalleAsync(id, ct);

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

    /// <summary>Sube una imagen real (JPG/PNG/WEBP, máx. 5 MB) y la almacena en PostgreSQL asociada al contenido.</summary>
    [HttpPost("{id:int}/fotografias/archivo")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(NormalizadorImagen.MaxBytesEntrada + 1024 * 128)]
    [ProducesResponseType<ContenidoAdminDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ContenidoAdminDto> SubirFotografia(
        int id,
        [FromForm] IFormFile? archivo,
        [FromForm] string? textoAlternativo,
        CancellationToken ct)
    {
        // Validamos antes que el contenido exista
        _ = await contenidos.ObtenerAsync(id, ct);

        var bytes = await NormalizadorImagen.NormalizarAsync(archivo, maxLado: 1600, calidad: 82, ct)
            ?? throw new ReglaNegocioException("Selecciona una imagen JPG, PNG o WEBP válida de hasta 5 MB.");

        var siguienteOrden = (await db.Fotografias
            .Where(f => f.IdRecurso == id)
            .Select(f => (int?)f.Orden)
            .MaxAsync(ct) ?? 0) + 1;

        var texto = string.IsNullOrWhiteSpace(textoAlternativo) ? "Fotografía del sitio" : textoAlternativo.Trim();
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

        return await contenidos.ObtenerAsync(id, ct);
    }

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
