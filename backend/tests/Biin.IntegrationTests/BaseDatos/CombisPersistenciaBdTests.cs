using Biin.Application.DTOs.Transporte;
using Biin.Application.Services;
using Biin.Domain.Entities;
using Biin.Domain.Exceptions;
using Biin.Infrastructure.Persistence;
using Biin.Infrastructure.Tiempo;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Biin.IntegrationTests.BaseDatos;

// No usa la limpieza global: todas las escrituras se revierten por transacción.
[Collection(ColeccionBdReal.Nombre)]
public class CombisPersistenciaBdTests
{
    [FactBd]
    public async Task Crear_releer_actualizar_y_proteger_propiedad_y_duplicados()
    {
        await using var conexion = new NpgsqlConnection(BdPruebas.Cadena);
        await conexion.OpenAsync();
        await using var tx = await conexion.BeginTransactionAsync();
        var opciones = new DbContextOptionsBuilder<BiinDbContext>()
            .UseNpgsql(conexion).UseSnakeCaseNamingConvention().Options;
        async Task<BiinDbContext> Contexto()
        {
            var db = new BiinDbContext(opciones);
            await db.Database.UseTransactionAsync(tx);
            return db;
        }
        var identificador = $"TEST-{Guid.NewGuid():N}-40";
        int id, propietario;
        await using (var db = await Contexto())
        {
            var usuario = new Usuario { Nombre = "Prueba transaccional", Correo = BdPruebas.CorreoUnico("combi"), HashContrasena = "sin-login" };
            db.Usuarios.Add(usuario);
            await db.SaveChangesAsync();
            propietario = usuario.IdUsuario;
            var servicio = new CupoService(db, new AutorizacionOperadorService(db), new RelojSistema());
            var creada = await servicio.GuardarCombiAsync(propietario, null, new(identificador.ToLowerInvariant(), 15, true));
            id = creada.IdUnidad;
        }
        await using (var db = await Contexto())
        {
            var servicio = new CupoService(db, new AutorizacionOperadorService(db), new RelojSistema());
            Assert.Contains(await servicio.ListarUnidadesAsync(propietario), u => u.IdUnidad == id && u.EsPropia);
            Assert.DoesNotContain(await servicio.ListarUnidadesAsync(-1), u => u.IdUnidad == id);
            await Assert.ThrowsAsync<AccesoDenegadoException>(() => servicio.GuardarCombiAsync(-1, id, new(identificador, 10, true)));
            await Assert.ThrowsAsync<ConflictoException>(() => servicio.GuardarCombiAsync(propietario, null, new(" " + identificador + " ", 15, true)));
            await servicio.GuardarCombiAsync(propietario, id, new(identificador, 12, false));
        }
        await using (var db = await Contexto())
        {
            var unidad = await db.Unidades.SingleAsync(u => u.IdUnidad == id);
            Assert.Equal(12, unidad.Capacidad);
            Assert.False(unidad.Activa);
            // Una escritura que omite el servicio también debe respetar el índice.
            db.Unidades.Add(new Unidad { Identificador = identificador.ToLowerInvariant(), Capacidad = 12 });
            var error = await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
            Assert.Equal(PostgresErrorCodes.UniqueViolation, Assert.IsType<PostgresException>(error.InnerException).SqlState);
        }
        await tx.RollbackAsync();
    }
}
