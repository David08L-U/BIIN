namespace Biin.Domain.Entities;

public class FotoPerfil
{
    public int IdUsuario { get; set; }
    public byte[] Imagen { get; set; } = [];
    public DateTime ActualizadoEn { get; set; } = DateTime.UtcNow;

    public Usuario Usuario { get; set; } = null!;
}

public class FotoRecursoBinario
{
    public int IdFotografia { get; set; }
    public byte[] Imagen { get; set; } = [];
    public DateTime ActualizadoEn { get; set; } = DateTime.UtcNow;

    public Fotografia Fotografia { get; set; } = null!;
}
