using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Biin.Application.DTOs.Admin;
using Biin.Application.DTOs.Auth;
using Biin.Domain.Enums;

namespace Biin.IntegrationTests.BaseDatos;

/// <summary>RF12 / CU-12: flujo completo de AdminRutasController contra PostgreSQL real.</summary>
[Collection(ColeccionBdReal.Nombre)]
public class AdminRutasBdRealTests(BdRealFactory factory) : IClassFixture<BdRealFactory>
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
    public async Task Crear_configurar_publicar_y_archivar_ruta_contra_PostgreSQL()
    {
        using var admin = await ClienteAdminAsync();
        await using var db = BdPruebas.CrearContexto();
        var ubicaciones = db.Ubicaciones.Take(2).Select(u => u.IdUbicacion).ToList();
        Assert.True(ubicaciones.Count >= 2, "Se requieren al menos 2 ubicaciones en la BD de pruebas.");

        var codigo = $"TST-{Guid.NewGuid():N}"[..12].ToUpperInvariant();
        var creada = await LeerAsync<RutaAdminDetalleDto>(await admin.PostAsJsonAsync("/api/admin/rutas",
            new GuardarRutaRequest("Ruta prueba integración", "Creada por prueba BdReal", codigo, true)));
        Assert.Equal(EstadoPublicacion.Pendiente, creada.EstadoPublicacion);

        // Reemplazar paradas, puntos y horarios
        var conParadas = await LeerAsync<RutaAdminDetalleDto>(await admin.PutAsJsonAsync(
            $"/api/admin/rutas/{creada.IdRuta}/paradas",
            new ReemplazarParadasRutaRequest([
                new ParadaRutaAdminInput(ubicaciones[0], true, false),
                new ParadaRutaAdminInput(ubicaciones[1], false, true)
            ])));
        Assert.Equal(2, conParadas.Paradas.Count);

        var conPuntos = await LeerAsync<RutaAdminDetalleDto>(await admin.PutAsJsonAsync(
            $"/api/admin/rutas/{creada.IdRuta}/puntos",
            new ReemplazarPuntosRutaRequest([
                new PuntoRecorridoInput(20.9674m, -89.6237m),
                new PuntoRecorridoInput(20.7401m, -89.2861m)
            ])));
        Assert.Equal(2, conPuntos.Puntos.Count);

        var hoy = DateOnly.FromDateTime(DateTime.UtcNow);
        var conHorarios = await LeerAsync<RutaAdminDetalleDto>(await admin.PutAsJsonAsync(
            $"/api/admin/rutas/{creada.IdRuta}/horarios",
            new ReemplazarHorariosRutaRequest([
                new HorarioRutaInput(1, new TimeOnly(8, 30), hoy, null)
            ])));
        Assert.Single(conHorarios.Horarios);

        var publicada = await LeerAsync<RutaAdminDetalleDto>(
            await admin.PostAsync($"/api/admin/rutas/{creada.IdRuta}/publicar", null));
        Assert.Equal(EstadoPublicacion.Publicado, publicada.EstadoPublicacion);

        var archivada = await LeerAsync<RutaAdminDetalleDto>(
            await admin.PostAsync($"/api/admin/rutas/{creada.IdRuta}/archivar", null));
        Assert.Equal(EstadoPublicacion.Archivado, archivada.EstadoPublicacion);
    }
}
