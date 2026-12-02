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
            return new(HttpStatusCode.OK) { Content = new StringContent("{\"translations\":[{\"text\":\"Hello\"}]}", System.Text.Encoding.UTF8, "application/json") };
        }
    }
    [Fact] public async Task CacheYOrigen() {
        var handler = new Handler();
        var service = new DeepLTraduccion(new HttpClient(handler), new MemoryCache(new MemoryCacheOptions()), Options.Create(new DeepLOptions { ApiKey = "test:fx" }));
        Assert.Equal(new[] { "Hello" }, await service.Traducir(["Hola"], "EN", default));
        await service.Traducir(["Hola"], "EN", default);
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
