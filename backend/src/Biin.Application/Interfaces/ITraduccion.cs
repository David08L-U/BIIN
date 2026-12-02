namespace Biin.Application.Interfaces;
public interface ITraduccion {
    Task<string[]> Traducir(string[] textos, string destino, CancellationToken ct);
}
