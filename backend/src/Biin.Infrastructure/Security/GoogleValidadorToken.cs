using System.IdentityModel.Tokens.Jwt;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Serialization;
using Biin.Application.Interfaces;
using Biin.Domain.Exceptions;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Biin.Infrastructure.Security;

/// <summary>
/// Valida tokens de Google (tanto ID Token JWT mediante JWKS oficial como Access Token OAuth2
/// verificado contra tokeninfo + userinfo) comprobando audiencia (<c>Google:ClientId</c>) y correo verificado.
/// </summary>
public class GoogleValidadorToken(
    IHttpClientFactory httpClientFactory,
    IOptions<GoogleAuthOptions> opciones,
    IMemoryCache cache) : IValidadorTokenGoogle
{
    private const string UrlCertsGoogle = "https://www.googleapis.com/oauth2/v3/certs";
    private const string UrlTokenInfo = "https://oauth2.googleapis.com/tokeninfo";
    private const string UrlUserInfo = "https://openidconnect.googleapis.com/v1/userinfo";
    private const string ClaveCacheJwks = "biin.google.jwks";

    private static readonly string[] EmisoresValidos = ["https://accounts.google.com", "accounts.google.com"];

    private readonly string _clientId = (opciones.Value.ClientId ?? string.Empty).Trim();

    public bool Habilitado => !string.IsNullOrWhiteSpace(_clientId);

    public string? ClientId => Habilitado ? _clientId : null;

    public async Task<IdentidadGoogle> ValidarAsync(string token, CancellationToken ct = default)
    {
        if (!Habilitado)
            throw new ServicioNoDisponibleException("El inicio de sesión con Google aún no está configurado en el servidor.");

        var tokenLimpio = (token ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(tokenLimpio))
            throw new NoAutenticadoException("El token de Google es inválido.");

        // Si tiene formato JWT (3 segmentos), se valida como ID Token con las llaves JWKS de Google;
        // si no, se valida como Access Token OAuth2 verificando audiencia (aud/azp) y perfil.
        if (tokenLimpio.Count(c => c == '.') == 2)
            return await ValidarIdTokenAsync(tokenLimpio, ct);

        return await ValidarAccessTokenAsync(tokenLimpio, ct);
    }

    private async Task<IdentidadGoogle> ValidarIdTokenAsync(string idToken, CancellationToken ct)
    {
        try
        {
            var llaves = await ObtenerLlavesGoogleAsync(ct);
            var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
            var parametros = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuers = EmisoresValidos,
                ValidateAudience = true,
                ValidAudience = _clientId,
                ValidateLifetime = true,
                ClockSkew = TimeSpan.FromMinutes(2),
                ValidateIssuerSigningKey = true,
                IssuerSigningKeys = llaves
            };

            var principal = handler.ValidateToken(idToken, parametros, out _);
            var correo = principal.FindFirst("email")?.Value;
            var nombre = principal.FindFirst("name")?.Value ?? string.Empty;
            var verificado = string.Equals(principal.FindFirst("email_verified")?.Value, "true", StringComparison.OrdinalIgnoreCase);

            if (string.IsNullOrWhiteSpace(correo))
                throw new NoAutenticadoException("Google no proporcionó el correo electrónico de la cuenta.");

            return new IdentidadGoogle(correo, nombre, verificado);
        }
        catch (NoAutenticadoException)
        {
            throw;
        }
        catch (SecurityTokenException)
        {
            throw new NoAutenticadoException("La sesión de Google no es válida o expiró. Inténtalo nuevamente.");
        }
        catch (HttpRequestException)
        {
            throw new ServicioNoDisponibleException("No se pudo conectar con Google para verificar tu cuenta.");
        }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new ServicioNoDisponibleException("Google tardó demasiado en responder. Inténtalo nuevamente.");
        }
    }

    private async Task<IdentidadGoogle> ValidarAccessTokenAsync(string accessToken, CancellationToken ct)
    {
        var cliente = httpClientFactory.CreateClient("GoogleAuth");

        try
        {
            using var respTokenInfo = await cliente.GetAsync(
                $"{UrlTokenInfo}?access_token={Uri.EscapeDataString(accessToken)}", ct);

            if (!respTokenInfo.IsSuccessStatusCode)
                throw new NoAutenticadoException("La sesión de Google no es válida o expiró. Inténtalo nuevamente.");

            var info = await JsonSerializer.DeserializeAsync<GoogleTokenInfoDto>(
                await respTokenInfo.Content.ReadAsStreamAsync(ct), cancellationToken: ct);

            var audienciaValida =
                string.Equals(info?.Aud, _clientId, StringComparison.Ordinal) ||
                string.Equals(info?.Azp, _clientId, StringComparison.Ordinal);

            if (!audienciaValida)
                throw new NoAutenticadoException("El token de Google no corresponde a esta aplicación.");

            using var reqPerfil = new HttpRequestMessage(HttpMethod.Get, UrlUserInfo);
            reqPerfil.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

            using var respPerfil = await cliente.SendAsync(reqPerfil, ct);
            if (!respPerfil.IsSuccessStatusCode)
                throw new NoAutenticadoException("No se pudieron obtener los datos de tu cuenta de Google.");

            var perfil = await JsonSerializer.DeserializeAsync<GoogleUserInfoDto>(
                await respPerfil.Content.ReadAsStreamAsync(ct), cancellationToken: ct);

            var correo = perfil?.Email ?? info?.Email;
            var verificado = perfil?.EmailVerified == true ||
                string.Equals(info?.EmailVerified, "true", StringComparison.OrdinalIgnoreCase);

            if (string.IsNullOrWhiteSpace(correo))
                throw new NoAutenticadoException("Google no proporcionó el correo electrónico de la cuenta.");

            return new IdentidadGoogle(correo, perfil?.Name ?? string.Empty, verificado);
        }
        catch (NoAutenticadoException)
        {
            throw;
        }
        catch (HttpRequestException)
        {
            throw new ServicioNoDisponibleException("No se pudo conectar con Google para verificar tu cuenta.");
        }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new ServicioNoDisponibleException("Google tardó demasiado en responder. Inténtalo nuevamente.");
        }
    }

    private async Task<IList<SecurityKey>> ObtenerLlavesGoogleAsync(CancellationToken ct)
    {
        if (cache.TryGetValue(ClaveCacheJwks, out IList<SecurityKey>? cacheadas) && cacheadas is not null)
            return cacheadas;

        var cliente = httpClientFactory.CreateClient("GoogleAuth");
        var jwksJson = await cliente.GetStringAsync(UrlCertsGoogle, ct);
        var jwks = new JsonWebKeySet(jwksJson);
        var llaves = jwks.GetSigningKeys();

        cache.Set(ClaveCacheJwks, llaves, TimeSpan.FromHours(6));
        return llaves;
    }

    private sealed class GoogleTokenInfoDto
    {
        [JsonPropertyName("aud")] public string? Aud { get; init; }
        [JsonPropertyName("azp")] public string? Azp { get; init; }
        [JsonPropertyName("email")] public string? Email { get; init; }
        [JsonPropertyName("email_verified")] public string? EmailVerified { get; init; }
    }

    private sealed class GoogleUserInfoDto
    {
        [JsonPropertyName("email")] public string? Email { get; init; }
        [JsonPropertyName("email_verified")] public bool? EmailVerified { get; init; }
        [JsonPropertyName("name")] public string? Name { get; init; }
    }
}
