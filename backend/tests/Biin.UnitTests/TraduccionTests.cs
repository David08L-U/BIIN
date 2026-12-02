using Biin.Api.Controllers;
using Biin.Application.Interfaces;
using Biin.Infrastructure;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using Microsoft.AspNetCore.Mvc;
using System.Net;
namespace Biin.UnitTests;
public class TraduccionTests {
    sealed class Handler : HttpMessageHandler {
        public int Calls;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct) {
            Calls++;
            Assert.Contains("\"source_lang\":\"ES\"", await r.Content!.ReadAsStringAsync(ct));
            Assert.Equal("api-free.deepl.com", r.RequestUri!.Host);
            return new(HttpStatusCode.OK) { Content = new StringContent("{\"translations\":[{\"text\":\"<biin-text>Hello</biin-text>\"}]}", System.Text.Encoding.UTF8, "application/json") };
        }
    }
    [Fact] public async Task CacheYOrigen() {
        var handler = new Handler();
        var service = new DeepLTraduccion(new HttpClient(handler), new MemoryCache(new MemoryCacheOptions()), Options.Create(new DeepLOptions { ApiKey = "test:fx" }));
        Assert.Equal(new[] { "Hello" }, await service.Traducir(["Hola"], "EN", default));
        await service.Traducir(["Hola"], "EN", default);
        Assert.Equal(1, handler.Calls);
    }
    sealed class NombresHandler : HttpMessageHandler {
        public int Calls;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct) {
            Calls++;
            using var documento = System.Text.Json.JsonDocument.Parse(await r.Content!.ReadAsStringAsync(ct));
            var body = documento.RootElement;
            Assert.Equal("xml", body.GetProperty("tag_handling").GetString());
            Assert.Equal("biin-nombre", body.GetProperty("ignore_tags")[0].GetString());
            var textos = body.GetProperty("text").EnumerateArray().Select(t => {
                var xml = System.Xml.Linq.XElement.Parse(t.GetString()!);
                Assert.NotEmpty(xml.Elements("biin-nombre"));
                // El proveedor solo conserva Homún cuando está protegido.
                foreach (var nodo in xml.Nodes().OfType<System.Xml.Linq.XText>())
                    nodo.Value = nodo.Value.Replace("Visita", "Visit").Replace("Homún", "Homunculus");
                return new { text = xml.ToString(System.Xml.Linq.SaveOptions.DisableFormatting) };
            }).ToArray();
            return new(HttpStatusCode.OK) { Content = System.Net.Http.Json.JsonContent.Create(new { translations = textos }) };
        }
    }
    [Fact] public async Task ConservaHomunEnFrasesVariantesYCache() {
        var handler = new NombresHandler();
        var service = new DeepLTraduccion(new HttpClient(handler), new MemoryCache(new MemoryCacheOptions()), Options.Create(new DeepLOptions { ApiKey = "test:fx" }));
        string[] textos = ["Homún", "Visita Homún", "Homún–Homún", "HOMÚN / Homun / homún", "Visita <Homún> & Homún"];
        string[] esperado = ["Homún", "Visit Homún", "Homún–Homún", "HOMÚN / Homun / homún", "Visit <Homún> & Homún"];
        Assert.Equal(esperado, await service.Traducir(textos, "EN-US", default));
        Assert.Equal(esperado, await service.Traducir(textos, "EN-US", default));
        Assert.Equal(1, handler.Calls);
    }
    sealed class Fake : ITraduccion {
        public Task<string[]> Traducir(string[] t, string d, CancellationToken ct) => Task.FromResult(t);
    }
    [Fact] public async Task ValidaEntradas() {
        var controller = new TraduccionController(new Fake());
        Assert.IsType<BadRequestObjectResult>(await controller.Post(new([], "EN"), default));
        Assert.IsType<BadRequestObjectResult>(await controller.Post(new([new string('a', 2001)], "EN"), default));
        Assert.IsType<OkObjectResult>(await controller.Post(new(["Hola"], "EN"), default));
    }
}
