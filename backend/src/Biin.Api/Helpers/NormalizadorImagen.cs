using SkiaSharp;

namespace Biin.Api.Helpers;

/// <summary>Valida, orienta, redimensiona y recodifica fotografías subidas (JPG, PNG o WEBP) a JPEG limpio sin EXIF.</summary>
public static class NormalizadorImagen
{
    public const long MaxBytesEntrada = 5 * 1024 * 1024;
    public const int MaxBytesSalida = 2 * 1024 * 1024;

    public static async Task<byte[]?> NormalizarAsync(
        IFormFile? archivo,
        int maxLado = 1600,
        int calidad = 82,
        CancellationToken ct = default)
    {
        if (archivo is null || archivo.Length is <= 0 or > MaxBytesEntrada) return null;

        using var entrada = new MemoryStream((int)archivo.Length);
        await archivo.CopyToAsync(entrada, ct);
        entrada.Position = 0;

        using var codec = SKCodec.Create(entrada);
        if (codec is null || codec.EncodedFormat is not (
            SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png or SKEncodedImageFormat.Webp))
            return null;

        var info = codec.Info;
        if (info.Width <= 0 || info.Height <= 0 || (long)info.Width * info.Height > 16_000_000)
            return null;

        var pixels = new SKImageInfo(info.Width, info.Height, SKColorType.Rgba8888, SKAlphaType.Premul);
        using var imagen = new SKBitmap(pixels);
        if (codec.GetPixels(pixels, imagen.GetPixels()) != SKCodecResult.Success)
            return null;

        var origen = codec.EncodedOrigin;
        var gira = origen is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
        var ancho = gira ? info.Height : info.Width;
        var alto = gira ? info.Width : info.Height;
        var escala = Math.Min(1.0, (double)maxLado / Math.Max(ancho, alto));

        using var limpia = new SKBitmap(Math.Max(1, (int)(ancho * escala)), Math.Max(1, (int)(alto * escala)));
        using var lienzo = new SKCanvas(limpia);
        lienzo.Clear(SKColors.White);
        lienzo.Translate(limpia.Width / 2f, limpia.Height / 2f);
        lienzo.Scale((float)escala);

        var (angulo, reflejo) = origen switch
        {
            SKEncodedOrigin.TopRight => (0, true),
            SKEncodedOrigin.BottomRight => (180, false),
            SKEncodedOrigin.BottomLeft => (180, true),
            SKEncodedOrigin.LeftTop => (90, true),
            SKEncodedOrigin.RightTop => (90, false),
            SKEncodedOrigin.RightBottom => (270, true),
            SKEncodedOrigin.LeftBottom => (270, false),
            _ => (0, false),
        };
        lienzo.RotateDegrees(angulo);
        if (reflejo) lienzo.Scale(-1, 1);
        lienzo.DrawBitmap(imagen, -info.Width / 2f, -info.Height / 2f);

        using var salida = limpia.Encode(SKEncodedImageFormat.Jpeg, calidad);
        return salida is not null && salida.Size <= MaxBytesSalida ? salida.ToArray() : null;
    }
}
