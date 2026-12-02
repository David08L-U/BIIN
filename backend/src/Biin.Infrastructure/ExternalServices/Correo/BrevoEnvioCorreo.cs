using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Biin.Application.Interfaces;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Biin.Infrastructure.ExternalServices.Correo;

/// <summary>
/// Envía correos transaccionales vía Brevo HTTP API (HTTPS puerto 443), compatible con entornos
/// gratuitos como Render Free que bloquean puertos SMTP salientes (RF01).
/// </summary>
public class BrevoEnvioCorreo(
    IHttpClientFactory httpClientFactory,
    IOptions<CorreoOptions> opciones,
    ILogger<BrevoEnvioCorreo> logger) : IEnvioCorreo
{
    public const string HostApi = "api.brevo.com";
    public const int PuertoApi = 443;
    private const string UrlEnvio = "https://api.brevo.com/v3/smtp/email";

    private readonly CorreoOptions _o = opciones.Value;

    public Task EnviarCodigoVerificacionAsync(
        string correo, string nombre, string codigo, DateTime expiraEnUtc, CancellationToken ct = default) =>
        EnviarMensajeAsync(
            correo,
            nombre,
            PlantillaCodigoVerificacion.Asunto,
            PlantillaCodigoVerificacion.Texto(nombre, codigo, expiraEnUtc),
            PlantillaCodigoVerificacion.Html(nombre, codigo, expiraEnUtc),
            "código de confirmación",
            ct);

    public Task EnviarCodigoRecuperacionAsync(
        string correo, string nombre, string codigo, DateTime expiraEnUtc, CancellationToken ct = default) =>
        EnviarMensajeAsync(
            correo,
            nombre,
            PlantillaRecuperacionContrasena.Asunto,
            PlantillaRecuperacionContrasena.Texto(nombre, codigo, expiraEnUtc),
            PlantillaRecuperacionContrasena.Html(nombre, codigo, expiraEnUtc),
            "código de recuperación de contraseña",
            ct);

    internal async Task EnviarMensajeAsync(
        string correo,
        string? nombreDestinatario,
        string asunto,
        string textoPlano,
        string? html,
        string propositoLog,
        CancellationToken ct)
    {
        var observaciones = _o.ValidarConfiguracion();
        if (observaciones.Count > 0)
            throw new InvalidOperationException($"Configuración de correo inválida: {string.Join(" ", observaciones)}");

        var apiKey = _o.BrevoApiKey.Trim();
        var remitente = _o.RemitenteEfectivo.Trim();

        var cuerpo = new BrevoEmailPayload(
            Sender: new BrevoContacto(remitente, string.IsNullOrWhiteSpace(_o.NombreRemitente) ? "BIIN Yucatán" : _o.NombreRemitente),
            To: [new BrevoContacto(correo, string.IsNullOrWhiteSpace(nombreDestinatario) ? null : nombreDestinatario)],
            Subject: asunto,
            TextContent: textoPlano,
            HtmlContent: string.IsNullOrWhiteSpace(html) ? null : html);

        var cliente = httpClientFactory.CreateClient("BrevoCorreo");
        using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        cts.CancelAfter(TimeSpan.FromSeconds(Math.Clamp(_o.TimeoutSegundos, 3, 120)));

        using var req = new HttpRequestMessage(HttpMethod.Post, UrlEnvio);
        req.Headers.Add("api-key", apiKey);
        req.Headers.Add("Accept", "application/json");
        req.Content = JsonContent.Create(cuerpo);

        try
        {
            using var resp = await cliente.SendAsync(req, cts.Token);
            if (!resp.IsSuccessStatusCode)
            {
                var detalle = await resp.Content.ReadAsStringAsync(ct);
                if (detalle.Length > 300) detalle = detalle[..300];
                logger.LogError(
                    "Brevo rechazó el {Proposito} para {Correo} con HTTP {Status}: {Detalle}",
                    propositoLog, correo, (int)resp.StatusCode, detalle);
                throw new InvalidOperationException($"No se pudo enviar el {propositoLog} mediante Brevo (HTTP {(int)resp.StatusCode}).");
            }
        }
        catch (InvalidOperationException)
        {
            throw;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogError(ex, "Error de red enviando {Proposito} a {Correo} mediante Brevo.", propositoLog, correo);
            throw new InvalidOperationException($"No se pudo conectar con Brevo para enviar el {propositoLog}.", ex);
        }
    }

    private sealed record BrevoEmailPayload(
        [property: JsonPropertyName("sender")] BrevoContacto Sender,
        [property: JsonPropertyName("to")] IReadOnlyList<BrevoContacto> To,
        [property: JsonPropertyName("subject")] string Subject,
        [property: JsonPropertyName("textContent")] string TextContent,
        [property: JsonPropertyName("htmlContent"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? HtmlContent);

    private sealed record BrevoContacto(
        [property: JsonPropertyName("email")] string Email,
        [property: JsonPropertyName("name"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Name);
}
