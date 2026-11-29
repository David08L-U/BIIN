using Biin.Domain.Enums;

namespace Biin.Domain.Entities;

public class Negocio
{
    public int IdRecurso { get; set; }
    public int IdUbicacion { get; set; }
    public string? Telefono { get; set; }
    public decimal? PrecioMinimoAprox { get; set; }
    public decimal? PrecioMaximoAprox { get; set; }
    public string? DetallesGiro { get; set; }
    public EstadoRevisionNegocio EstadoRevision { get; set; } = EstadoRevisionNegocio.Aprobado;
    public string? MotivoRechazo { get; set; }
    public bool AbiertoHoy { get; set; } = true;

    public Recurso Recurso { get; set; } = null!;
    public Ubicacion Ubicacion { get; set; } = null!;
    public ICollection<ColaboradorNegocio> Colaboradores { get; set; } = new List<ColaboradorNegocio>();
}
