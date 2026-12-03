using Biin.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Biin.Infrastructure.Persistence.Configurations;

public class FotosBinariasConfiguration :
    IEntityTypeConfiguration<FotoPerfil>,
    IEntityTypeConfiguration<FotoRecursoBinario>
{
    public void Configure(EntityTypeBuilder<FotoPerfil> b)
    {
        b.ToTable("fotos_perfil");
        b.HasKey(x => x.IdUsuario);
        b.Property(x => x.ActualizadoEn).HasDefaultValueSql("now()");
        b.HasOne(x => x.Usuario).WithOne().HasForeignKey<FotoPerfil>(x => x.IdUsuario);
    }

    public void Configure(EntityTypeBuilder<FotoRecursoBinario> b)
    {
        b.ToTable("fotos_recursos_binario");
        b.HasKey(x => x.IdFotografia);
        b.Property(x => x.ActualizadoEn).HasDefaultValueSql("now()");
        b.HasOne(x => x.Fotografia).WithOne().HasForeignKey<FotoRecursoBinario>(x => x.IdFotografia);
    }
}
