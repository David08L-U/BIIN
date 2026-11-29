namespace Biin.Domain.Entities;

/// <summary>Asignación explícita de un negocio a un usuario con rol colaborador (tabla colaborador_negocio).</summary>
public class ColaboradorNegocio
{
    public int IdUsuario { get; set; }
    public int IdNegocio { get; set; }
    public int? AsignadoPor { get; set; }
    public DateTime CreadoEn { get; set; }

    public Usuario Usuario { get; set; } = null!;
    public Negocio Negocio { get; set; } = null!;
    public Usuario? Asignador { get; set; }
}
