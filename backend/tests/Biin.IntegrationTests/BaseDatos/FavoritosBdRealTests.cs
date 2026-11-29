using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Biin.Application.DTOs.Planificacion;
using Biin.Domain.Enums;

namespace Biin.IntegrationTests.BaseDatos;

/// <summary>CU-10 de punta a punta contra PostgreSQL con los datos demo.</summary>
[Collection(ColeccionBdReal.Nombre)]
public class FavoritosBdRealTests(BdRealFactory factory) : IClassFixture<BdRealFactory>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower) }
    };

    private async Task<HttpClient> ClienteViajeroAsync()
    {
        var client = factory.CreateClient();
        var token = (await factory.RegistrarViajeroAsync(
            client, "Viajero Favoritos", BdPruebas.CorreoUnico("favoritos"), "Prueba1234")).Token;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    [FactBd]
    public async Task Guardar_listar_filtrar_y_quitar_favoritos_en_PostgreSQL()
    {
        using var client = await ClienteViajeroAsync();
        await using var db = BdPruebas.CrearContexto();
        var idPublicado = db.Recursos
            .Where(r => r.EstadoPublicacion == EstadoPublicacion.Publicado && r.Tipo == TipoRecurso.Lugar)
            .Select(r => r.IdRecurso)
            .First();

        var creado = await client.PostAsync($"/api/favoritos/{idPublicado}", null);
        Assert.Equal(HttpStatusCode.Created, creado.StatusCode);

        // Idempotente en segunda llamada
        var repetido = await client.PostAsync($"/api/favoritos/{idPublicado}", null);
        Assert.Equal(HttpStatusCode.OK, repetido.StatusCode);

        var ids = await client.GetFromJsonAsync<List<int>>("/api/favoritos/ids", Json);
        Assert.Contains(idPublicado, ids!);

        var lista = await client.GetFromJsonAsync<List<FavoritoDto>>("/api/favoritos?tipo=lugar", Json);
        Assert.Contains(lista!, f => f.IdRecurso == idPublicado && f.Disponible);

        var eliminado = await client.DeleteAsync($"/api/favoritos/{idPublicado}");
        Assert.Equal(HttpStatusCode.NoContent, eliminado.StatusCode);

        var idsDespues = await client.GetFromJsonAsync<List<int>>("/api/favoritos/ids", Json);
        Assert.DoesNotContain(idPublicado, idsDespues!);
    }
}
