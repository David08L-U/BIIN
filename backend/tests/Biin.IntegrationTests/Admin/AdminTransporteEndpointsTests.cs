using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Biin.IntegrationTests.Admin;

/// <summary>Pruebas HTTP para AdminRutas, AdminOperacion y subida de fotografías (RF12, CU-12, RNF04).</summary>
public class AdminTransporteEndpointsTests : IClassFixture<AdminTransporteEndpointsTests.AdminTransporteFactory>
{
    private const string ClaveJwt = "clave-admin-transporte-biin-con-al-menos-32-caracteres";
    private readonly AdminTransporteFactory _factory;
    private readonly JwtGeneradorToken _generador;

    public AdminTransporteEndpointsTests(AdminTransporteFactory factory)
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
    public async Task Endpoints_admin_transporte_exigen_rol_administrador()
    {
        using var anonimo = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync("/api/admin/rutas")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync("/api/admin/unidades")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync("/api/admin/salidas")).StatusCode);

        using var viajero = ClienteConRoles(Roles.Viajero);
        Assert.Equal(HttpStatusCode.Forbidden, (await viajero.GetAsync("/api/admin/rutas")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await viajero.GetAsync("/api/admin/unidades")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await viajero.PostAsJsonAsync("/api/admin/rutas/1/salidas/generar", new { idUnidad = 1, desde = "2026-12-01", hasta = "2026-12-02" })).StatusCode);
    }

    [Fact]
    public async Task Validaciones_de_payload_y_subida_de_foto_invalida_devuelven_400()
    {
        using var admin = ClienteConRoles(Roles.Administrador);

        var rutaInvalida = await admin.PostAsJsonAsync("/api/admin/rutas", new { titulo = "ab", codigo = "X" });
        Assert.Equal(HttpStatusCode.BadRequest, rutaInvalida.StatusCode);

        var unidadInvalida = await admin.PostAsJsonAsync("/api/admin/unidades", new { identificador = "A", capacidad = 0 });
        Assert.Equal(HttpStatusCode.BadRequest, unidadInvalida.StatusCode);

        // Archivo .txt con firma no-imagen rechazado antes de tocar BD
        using var form = new MultipartFormDataContent();
        var archivo = new ByteArrayContent("no soy imagen"u8.ToArray());
        archivo.Headers.ContentType = new MediaTypeHeaderValue("text/plain");
        form.Add(archivo, "archivo", "malicioso.txt");
        form.Add(new StringContent("Descripción válida"), "textoAlternativo");

        var subidaInvalida = await admin.PostAsync("/api/admin/contenidos/1/fotografias/archivo", form);
        Assert.Equal(HttpStatusCode.BadRequest, subidaInvalida.StatusCode);
    }

    private HttpClient ClienteConRoles(params string[] roles)
    {
        var usuario = new Usuario { IdUsuario = 1, Nombre = "Admin", Correo = "admin@biin.test" };
        var (token, _) = _generador.Generar(usuario, roles);
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    public class AdminTransporteFactory : WebApplicationFactory<Program>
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
