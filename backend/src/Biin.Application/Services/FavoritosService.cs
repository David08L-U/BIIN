using Biin.Application.DTOs.Planificacion;
using Biin.Application.Interfaces;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Biin.Application.Services;

/// <summary>
/// Gestión de favoritos del viajero autenticado (RF10, CU-10, HU10).
/// Cada usuario solo ve y administra sus propios favoritos.
/// </summary>
public class FavoritosService(IAppDbContext db, IReloj reloj)
{
    public async Task<IReadOnlyList<FavoritoDto>> ListarAsync(
        int idUsuario,
        TipoRecurso? tipo = null,
        CancellationToken ct = default)
    {
        var consulta = ConsultaConDetalle()
            .AsNoTracking()
            .Where(f => f.IdUsuario == idUsuario);

        if (tipo.HasValue)
            consulta = consulta.Where(f => f.Recurso.Tipo == tipo.Value);

        var filas = await consulta
            .OrderByDescending(f => f.FechaGuardado)
            .ThenByDescending(f => f.IdRecurso)
            .ToListAsync(ct);

        return filas.Select(Mapear).ToList();
    }

    public async Task<IReadOnlyList<int>> ListarIdsAsync(int idUsuario, CancellationToken ct = default) =>
        await db.Favoritos
            .AsNoTracking()
            .Where(f => f.IdUsuario == idUsuario)
            .OrderByDescending(f => f.FechaGuardado)
            .ThenByDescending(f => f.IdRecurso)
            .Select(f => f.IdRecurso)
            .ToListAsync(ct);

    /// <summary>
    /// Agrega un recurso publicado a los favoritos del usuario. Es idempotente:
    /// si ya estaba guardado devuelve el favorito existente con <c>Creado = false</c>.
    /// </summary>
    public async Task<(FavoritoDto Favorito, bool Creado)> AgregarAsync(
        int idUsuario,
        int idRecurso,
        CancellationToken ct = default)
    {
        if (idRecurso <= 0)
            throw new ReglaNegocioException("El identificador del recurso debe ser mayor a cero.");

        var existente = await ConsultaConDetalle()
            .AsNoTracking()
            .SingleOrDefaultAsync(f => f.IdUsuario == idUsuario && f.IdRecurso == idRecurso, ct);
        if (existente is not null)
            return (Mapear(existente), false);

        // Cargamos con seguimiento para que EF Core mantenga el recurso como Unchanged al insertar el favorito
        var recurso = await db.Recursos
            .Include(r => r.Fotografias)
            .Include(r => r.Negocio!).ThenInclude(n => n.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(l => l.Municipio)
            .Include(r => r.Lugar!).ThenInclude(l => l.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(loc => loc.Municipio)
            .Include(r => r.Evento!).ThenInclude(e => e.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(l => l.Municipio)
            .Include(r => r.Ruta!).ThenInclude(rt => rt.Paradas).ThenInclude(p => p.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(l => l.Municipio)
            .SingleOrDefaultAsync(r => r.IdRecurso == idRecurso, ct)
            ?? throw new NoEncontradoException("El contenido que quieres guardar no existe.");

        if (recurso.EstadoPublicacion != EstadoPublicacion.Publicado)
            throw new ReglaNegocioException("Solo se pueden guardar contenidos publicados en favoritos.");

        if (recurso.Tipo == TipoRecurso.Ruta && recurso.Ruta is { Activa: false })
            throw new ReglaNegocioException("Esta ruta está inactiva y no puede guardarse en favoritos.");

        var favorito = new Favorito
        {
            IdUsuario = idUsuario,
            IdRecurso = recurso.IdRecurso,
            Recurso = recurso,
            FechaGuardado = reloj.AhoraUtc
        };
        db.Favoritos.Add(favorito);
        await db.SaveChangesAsync(ct);

        return (Mapear(favorito), true);
    }

    public async Task QuitarAsync(int idUsuario, int idRecurso, CancellationToken ct = default)
    {
        if (idRecurso <= 0)
            throw new ReglaNegocioException("El identificador del recurso debe ser mayor a cero.");

        var favorito = await db.Favoritos
            .SingleOrDefaultAsync(f => f.IdUsuario == idUsuario && f.IdRecurso == idRecurso, ct)
            ?? throw new NoEncontradoException("Favorito no encontrado.");

        db.Favoritos.Remove(favorito);
        await db.SaveChangesAsync(ct);
    }

    private IQueryable<Favorito> ConsultaConDetalle() =>
        db.Favoritos
            .Include(f => f.Recurso).ThenInclude(r => r.Fotografias)
            .Include(f => f.Recurso).ThenInclude(r => r.Negocio!).ThenInclude(n => n.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(l => l.Municipio)
            .Include(f => f.Recurso).ThenInclude(r => r.Lugar!).ThenInclude(l => l.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(loc => loc.Municipio)
            .Include(f => f.Recurso).ThenInclude(r => r.Evento!).ThenInclude(e => e.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(l => l.Municipio)
            .Include(f => f.Recurso).ThenInclude(r => r.Ruta!).ThenInclude(rt => rt.Paradas).ThenInclude(p => p.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(l => l.Municipio);

    private static FavoritoDto Mapear(Favorito f)
    {
        var rec = f.Recurso;
        var ubicacion = ResolverUbicacion(rec);
        var foto = rec.Fotografias.OrderBy(p => p.Orden).Select(p => p.UrlArchivo).FirstOrDefault();
        var (disponible, aviso) = EvaluarDisponibilidad(rec);

        return new FavoritoDto(
            rec.IdRecurso,
            rec.Tipo,
            rec.Titulo,
            rec.Descripcion,
            ubicacion?.Localidad?.Nombre,
            ubicacion?.Localidad?.Municipio?.Nombre,
            foto,
            disponible,
            aviso,
            f.FechaGuardado);
    }

    private static Ubicacion? ResolverUbicacion(Recurso rec) =>
        rec.Negocio?.Ubicacion
        ?? rec.Lugar?.Ubicacion
        ?? rec.Evento?.Ubicacion
        ?? rec.Ruta?.Paradas.OrderByDescending(p => p.Orden).FirstOrDefault()?.Ubicacion;

    private static (bool Disponible, string? Aviso) EvaluarDisponibilidad(Recurso rec)
    {
        if (rec.EstadoPublicacion != EstadoPublicacion.Publicado)
            return (false, "Este contenido ya no está publicado en BIIN.");

        if (rec.Tipo == TipoRecurso.Ruta && rec.Ruta is { Activa: false })
            return (false, "Esta ruta de transporte se encuentra inactiva.");

        if (rec.Tipo == TipoRecurso.Evento && rec.Evento is not null)
        {
            if (rec.Evento.EstadoEvento == EstadoEvento.Cancelado)
                return (false, "Este evento fue cancelado.");
            if (rec.Evento.EstadoEvento == EstadoEvento.Finalizado)
                return (false, "Este evento ya finalizó.");
        }

        return (true, null);
    }
}
