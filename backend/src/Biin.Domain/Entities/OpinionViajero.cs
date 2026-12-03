namespace Biin.Domain.Entities;

public class OpinionViajero
{
    public int IdOpinion { get; set; }
    public int IdRecurso { get; set; }
    public int IdUsuario { get; set; }
    public int Estrellas { get; set; }
    public string Comentario { get; set; } = "";
    public DateTime Fecha { get; set; }
    public int Revision { get; set; }
    public Usuario Autor { get; set; } = null!;
    public Recurso Recurso { get; set; } = null!;
    public List<FotoOpinion> Fotos { get; set; } = [];
}

public class FotoOpinion
{
    public int IdFoto { get; set; }
    public int IdOpinion { get; set; }
    public byte[] Imagen { get; set; } = [];
    public OpinionViajero Opinion { get; set; } = null!;
}
