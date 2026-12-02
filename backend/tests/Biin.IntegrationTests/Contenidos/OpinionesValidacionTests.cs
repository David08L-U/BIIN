using Biin.Api.Configuration;
using Biin.Api.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using SkiaSharp;

namespace Biin.IntegrationTests.Contenidos;

public class OpinionesValidacionTests
{
    [Theory]
    [InlineData(nameof(OpinionesController.Crear))]
    [InlineData(nameof(OpinionesController.Editar))]
    [InlineData(nameof(OpinionesController.Eliminar))]
    public void Las_escrituras_exigen_la_politica_de_viajero(string accion)
    {
        var metodo = typeof(OpinionesController).GetMethod(accion)!;
        var autorizacion = Assert.Single(metodo.GetCustomAttributes(typeof(AuthorizeAttribute), false));
        Assert.Equal(PoliticasAutorizacion.RequiereViajero, ((AuthorizeAttribute)autorizacion).Policy);
    }

    [Fact]
    public async Task Rechaza_contenido_disfrazado_y_foto_que_excede_el_limite()
    {
        Assert.Null(await Decodificar([255, 216, 255, 0]));
        Assert.Null(await Decodificar(new byte[2 * 1024 * 1024 + 1]));
    }

    [Fact]
    public async Task Decodifica_el_PNG_y_reexporta_la_foto_en_JPEG()
    {
        using var muestra = new SKBitmap(8, 8);
        muestra.Erase(SKColors.Brown);
        using var png = muestra.Encode(SKEncodedImageFormat.Png, 100);
        var foto = await Decodificar(png.ToArray());
        Assert.NotNull(foto);
        Assert.Equal(new byte[] { 255, 216 }, foto[..2]);
        using var imagen = SKBitmap.Decode(foto);
        Assert.Equal(8, imagen.Width);
        Assert.Equal(8, imagen.Height);
    }

    private static async Task<byte[]?> Decodificar(byte[] contenido)
    {
        using var stream = new MemoryStream(contenido);
        var archivo = new FormFile(stream, 0, contenido.Length, "fotos", "viaje.jpg")
        {
            Headers = new HeaderDictionary(),
            ContentType = "image/jpeg"
        };
        return await OpinionesController.NormalizarFoto(archivo, CancellationToken.None);
    }
}
