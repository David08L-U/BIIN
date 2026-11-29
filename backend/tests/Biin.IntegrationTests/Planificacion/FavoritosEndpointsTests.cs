using System.Net;
using System.Net.Http.Headers;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Biin.IntegrationTests.Planificacion;

/// <summary>Pruebas HTTP de autorización y validación para /api/favoritos (RF10, CU-10, RNF04).</summary>
public class FavoritosEndpointsTests : IClassFixture<FavoritosEndpointsTests.FavoritosFactory>
{
    private const string ClaveJwt = "clave-favoritos-biin-con-al-menos-32-caracteres-seguros";
    private readonly FavoritosFactory _factory;
    private readonly JwtGeneradorToken _generador;

    public FavoritosEndpointsTests(FavoritosFactory factory)
    {
        _factory = factory;
        _generador = new JwtGeneradorToken(Options.Create(new JwtOptions
        {
            Emisor = "biin-api",
            Audiencia = "biin-web",
            Clave = ClaveJwt,
            MinutosExpiracion = 30
        }));
    }

    [Fact]
    public async Task Endpoints_de_favoritos_exigen_sesion_y_rol_viajero()
    {
        using var anonimo = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync("/api/favoritos")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync("/api/favoritos/ids")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.PostAsync("/api/favoritos/1", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.DeleteAsync("/api/favoritos/1")).StatusCode);

        using var operador = ClienteConRoles(Roles.Operador);
        Assert.Equal(HttpStatusCode.Forbidden, (await operador.GetAsync("/api/favoritos")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await operador.PostAsync("/api/favoritos/1", null)).StatusCode);
    }

    [Fact]
    public async Task Identificador_invalido_devuelve_400_para_viajero_autenticado()
    {
        using var viajero = ClienteConRoles(Roles.Viajero);

        Assert.Equal(HttpStatusCode.BadRequest, (await viajero.PostAsync("/api/favoritos/0", null)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await viajero.DeleteAsync("/api/favoritos/0")).StatusCode);
    }

    private HttpClient ClienteConRoles(params string[] roles)
    {
        var usuario = new Usuario { IdUsuario = 1, Nombre = "Viajero", Correo = "viajero@biin.test" };
        var (token, _) = _generador.Generar(usuario, roles);
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    public class FavoritosFactory : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("ConnectionStrings:Biin", "Host=localhost;Database=biin_test;Username=biin_app;Password=test");
            builder.UseSetting("Jwt:Clave", ClaveJwt);
            builder.UseSetting("Jwt:Emisor", "biin-api");
            builder.UseSetting("Jwt:Audiencia", "biin-web");

            builder.ConfigureServices(services =>
            {
                services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, o =>
                {
                    o.Events.OnTokenValidated = _ => Task.CompletedTask;
                });
            });
        }
    }
}
