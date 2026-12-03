using Biin.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Biin.Infrastructure.Persistence.Configurations;

public class OpinionesConfiguration : IEntityTypeConfiguration<OpinionViajero>, IEntityTypeConfiguration<FotoOpinion>
{
    public void Configure(EntityTypeBuilder<OpinionViajero> b)
    {
        b.ToTable("opiniones_viajeros");
        b.HasKey(x => x.IdOpinion);
        b.HasIndex(x => new { x.IdRecurso, x.IdUsuario }).IsUnique();
        b.Property(x => x.Revision).IsConcurrencyToken();
        b.HasOne(x => x.Autor).WithMany().HasForeignKey(x => x.IdUsuario);
        b.HasOne(x => x.Recurso).WithMany().HasForeignKey(x => x.IdRecurso);
    }

    public void Configure(EntityTypeBuilder<FotoOpinion> b)
    {
        b.ToTable("fotos_opiniones");
        b.HasKey(x => x.IdFoto);
        b.HasOne(x => x.Opinion).WithMany(x => x.Fotos).HasForeignKey(x => x.IdOpinion);
    }
}
