using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Biin.Application.DTOs.Admin;
using Biin.Application.DTOs.Auth;
using Biin.Domain.Enums;

namespace Biin.IntegrationTests.BaseDatos;

/// <summary>RF12 / CU-12: flujo completo de AdminOperacionController (unidades y salidas) contra PostgreSQL real.</summary>
[Collection(ColeccionBdReal.Nombre)]
public class AdminOperacionBdRealTests(BdRealFactory factory) : IClassFixture<BdRealFactory>
{
    private const string Contrasena = "AdminPrueba1234";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower) }
    };

    private async Task<HttpClient> ClienteAdminAsync()
    {
        var correo = await BdPruebas.CrearAdministradorAsync(Contrasena);
        var client = factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(correo, Contrasena));
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var token = (await login.Content.ReadFromJsonAsync<AuthResponse>())!.Token;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static async Task<T> LeerAsync<T>(HttpResponseMessage resp)
    {
        Assert.True(resp.IsSuccessStatusCode, $"{(int)resp.StatusCode}: {await resp.Content.ReadAsStringAsync()}");
        return (await resp.Content.ReadFromJsonAsync<T>(Json))!;
    }

    [FactBd]
    public async Task Gestionar_unidades_salidas_y_generacion_contra_PostgreSQL()
    {
        using var admin = await ClienteAdminAsync();
        await using var db = BdPruebas.CrearContexto();
        var idRuta = db.Rutas.Where(r => r.Activa).Select(r => r.IdRecurso).First();

        var identificador = $"UNI-{Guid.NewGuid():N}"[..12].ToUpperInvariant();
        var unidad = await LeerAsync<UnidadAdminDto>(await admin.PostAsJsonAsync("/api/admin/unidades",
            new GuardarUnidadRequest(identificador, 14, true)));
        Assert.Equal(14, unidad.Capacidad);
        Assert.True(unidad.Activa);

        var salida = await LeerAsync<SalidaAdminDto>(await admin.PostAsJsonAsync("/api/admin/salidas",
            new CrearSalidaAdminRequest(idRuta, unidad.IdUnidad, DateTime.UtcNow.AddHours(3), 12)));
        Assert.Equal(12, salida.CapacidadHabilitada);
        Assert.Equal(EstadoSalida.Programada, salida.Estado);

        var enCurso = await LeerAsync<SalidaAdminDto>(await admin.PatchAsJsonAsync(
            $"/api/admin/salidas/{salida.IdSalida}/estado",
            new CambiarEstadoSalidaRequest(EstadoSalida.EnCurso)));
        Assert.Equal(EstadoSalida.EnCurso, enCurso.Estado);

        var desactivada = await LeerAsync<UnidadAdminDto>(await admin.PatchAsJsonAsync(
            $"/api/admin/unidades/{unidad.IdUnidad}/estado",
            new CambiarEstadoUnidadRequest(false)));
        Assert.False(desactivada.Activa);
    }
}
