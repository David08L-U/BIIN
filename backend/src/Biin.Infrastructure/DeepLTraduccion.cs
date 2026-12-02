using System.Net.Http.Json;
using System.Net.Http.Headers;
using Biin.Application.Interfaces;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
namespace Biin.Infrastructure;
public sealed class DeepLOptions {
    public string ApiKey { get; set; } = "";
    public string UrlBase { get; set; } = "";
}
public sealed class DeepLTraduccion(HttpClient http, IMemoryCache cache, IOptions<DeepLOptions> options) : ITraduccion {
    public async Task<string[]> Traducir(string[] textos, string destino, CancellationToken ct) {
        var key = options.Value.ApiKey.Trim();
        if (key.Length == 0) throw new InvalidOperationException("El servicio de traducción no está configurado.");
        var missing = textos.Distinct().Where(t => !cache.TryGetValue<string>(("deepl", destino, t), out _)).ToArray();
        if (missing.Length > 0) {
            using var request = new HttpRequestMessage(HttpMethod.Post, key.EndsWith(":fx") ? "https://api-free.deepl.com/v2/translate" : "https://api.deepl.com/v2/translate");
            request.Headers.Authorization = new AuthenticationHeaderValue("DeepL-Auth-Key", key);
            request.Content = JsonContent.Create(new { text = missing, source_lang = "ES", target_lang = destino });
            using var response = await http.SendAsync(request, ct);
            response.EnsureSuccessStatusCode();
            var result = await response.Content.ReadFromJsonAsync<Respuesta>(cancellationToken: ct);
            if (result?.Translations.Length != missing.Length) throw new HttpRequestException("Respuesta de traducción inválida.");
            for (var i = 0; i < missing.Length; i++) cache.Set(("deepl", destino, missing[i]), result.Translations[i].Text, TimeSpan.FromHours(6));
        }
        return textos.Select(t => cache.Get<string>(("deepl", destino, t)) ?? t).ToArray();
    }
    public sealed record Respuesta(Item[] Translations);
    public sealed record Item(string Text);
}
