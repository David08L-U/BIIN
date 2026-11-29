using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Biin.Application.DTOs.Admin;
using Biin.Application.DTOs.Auth;
using Biin.Application.DTOs.Transporte;
using Biin.Domain.Enums;

namespace Biin.IntegrationTests.BaseDatos;

/// <summary>RF04 / CU-04: flujo completo de OperadorCupoController con trigger PostgreSQL fn_validar_reporte_cupo.</summary>
[Collection(ColeccionBdReal.Nombre)]
public class OperadorCupoBdRealTests(BdRealFactory factory) : IClassFixture<BdRealFactory>
{
    private const string Contrasena = "OperadorPrueba1234";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower) }
    };

    private async Task<HttpClient> ClienteConLoginAsync(string correo)
    {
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
    public async Task Reporte_de_cupo_valida_autorizacion_capacidad_y_persiste_en_PostgreSQL()
    {
        // 401 anónimo
        using var anonimo = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonimo.GetAsync("/api/operador/salidas")).StatusCode);

        // Crear admin, unidad, salida y operador asignado a esa ruta
        using var admin = await ClienteConLoginAsync(await BdPruebas.CrearAdministradorAsync(Contrasena));
        await using var db = BdPruebas.CrearContexto();
        var rutasActivas = db.Rutas.Where(r => r.Activa).Select(r => r.IdRecurso).Take(2).ToList();
        Assert.NotEmpty(rutasActivas);
        var idRuta = rutasActivas[0];

        var unidad = await LeerAsync<UnidadAdminDto>(await admin.PostAsJsonAsync("/api/admin/unidades",
            new GuardarUnidadRequest($"OP-{Guid.NewGuid():N}"[..10].ToUpperInvariant(), 15, true)));
        var salida = await LeerAsync<SalidaAdminDto>(await admin.PostAsJsonAsync("/api/admin/salidas",
            new CrearSalidaAdminRequest(idRuta, unidad.IdUnidad, DateTime.UtcNow.AddHours(1), 15)));

        var correoOperador = BdPruebas.CorreoUnico("operador-cupo");
        await LeerAsync<UsuarioResumenDto>(await admin.PostAsJsonAsync("/api/admin/usuarios",
            new CrearUsuarioAdminRequest("Operador Cupo", correoOperador, Contrasena, ["operador"], [idRuta])));

        using var operador = await ClienteConLoginAsync(correoOperador);

        var rutasOp = await LeerAsync<List<RutaOperadorDto>>(await operador.GetAsync("/api/operador/rutas"));
        Assert.Contains(rutasOp, r => r.IdRuta == idRuta);

        // 400 al superar la capacidad habilitada
        var exceso = await operador.PostAsJsonAsync(
            $"/api/operador/salidas/{salida.IdSalida}/cupo",
            new RegistrarReporteCupoRequest(AsientosDisponibles: 20, VigenciaMinutos: 30));
        Assert.Equal(HttpStatusCode.BadRequest, exceso.StatusCode);

        // 201 éxito al reportar cupo válido (valida servicio + trigger PostgreSQL)
        var reporteResp = await operador.PostAsJsonAsync(
            $"/api/operador/salidas/{salida.IdSalida}/cupo",
            new RegistrarReporteCupoRequest(AsientosDisponibles: 7, VigenciaMinutos: 30));
        Assert.Equal(HttpStatusCode.Created, reporteResp.StatusCode);
        var reporte = (await reporteResp.Content.ReadFromJsonAsync<ReporteCupoDto>(Json))!;
        Assert.Equal(7, reporte.AsientosDisponibles);
        Assert.Equal("confirmado", reporte.EstadoCupo);

        // Al listar salidas se refleja el cupo confirmado
        var salidasOp = await LeerAsync<List<SalidaOperadorDto>>(await operador.GetAsync("/api/operador/salidas"));
        var encontrada = Assert.Single(salidasOp, s => s.IdSalida == salida.IdSalida);
        Assert.Equal("confirmado", encontrada.EstadoCupo);
        Assert.Equal(7, encontrada.AsientosDisponibles);

        // Operador sin asignación recibe 403
        var correoOtro = BdPruebas.CorreoUnico("operador-otro");
        await LeerAsync<UsuarioResumenDto>(await admin.PostAsJsonAsync("/api/admin/usuarios",
            new CrearUsuarioAdminRequest("Otro Operador", correoOtro, Contrasena, ["operador"], [])));
        using var otroOperador = await ClienteConLoginAsync(correoOtro);
        var denegado = await otroOperador.PostAsJsonAsync(
            $"/api/operador/salidas/{salida.IdSalida}/cupo",
            new RegistrarReporteCupoRequest(AsientosDisponibles: 3, VigenciaMinutos: 15));
        Assert.Equal(HttpStatusCode.Forbidden, denegado.StatusCode);
    }
}
