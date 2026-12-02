using Biin.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
namespace Biin.Api.Controllers;
[ApiController]
[Route("api/traduccion")]
[EnableRateLimiting("autenticacion")]
public sealed class TraduccionController(ITraduccion servicio) : ControllerBase {
    public sealed record Solicitud(string[]? Textos, string? IdiomaDestino);
    [HttpPost]
    [RequestSizeLimit(131072)]
    public async Task<IActionResult> Post(Solicitud solicitud, CancellationToken ct) {
        if (solicitud.Textos is not { Length: > 0 and <= 50 } textos ||
            textos.Any(t => string.IsNullOrWhiteSpace(t) || t.Length > 2000) ||
            textos.Sum(t => t.Length) > 10000 || solicitud.IdiomaDestino is not ("EN" or "EN-US"))
            return BadRequest(new ProblemDetails { Detail = "Envía de 1 a 50 textos, hasta 2000 caracteres por texto y 10000 por lote, con destino EN o EN-US." });
        try { return Ok(new { textos = await servicio.Traducir(textos, solicitud.IdiomaDestino, ct) }); }
        catch (InvalidOperationException) { return Problem(statusCode: 503, detail: "El servicio de traducción no está configurado."); }
        catch (HttpRequestException) { return Problem(statusCode: 502, detail: "El servicio de traducción no está disponible temporalmente."); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return Problem(statusCode: 504, detail: "El servicio de traducción tardó demasiado."); }
    }
}
