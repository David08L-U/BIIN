using Biin.Application.DTOs.Admin;
using Biin.Application.DTOs.Comun;
using Biin.Application.Interfaces;
using Biin.Application.Validators;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Biin.Application.Services;

/// <summary>
/// Administración operativa de transporte: unidades (combis) y salidas programadas,
/// incluyendo generación automática desde horarios vigentes de una ruta (RF12, CU-12).
/// </summary>
public class AdminOperacionService(IAppDbContext db, IBitacoraAdmin bitacora)
{
    public async Task<IReadOnlyList<UnidadAdminDto>> ListarUnidadesAsync(
        bool? soloActivas = null,
        CancellationToken ct = default)
    {
        var consulta = db.Unidades.AsNoTracking().AsQueryable();
        if (soloActivas.HasValue)
            consulta = consulta.Where(u => u.Activa == soloActivas.Value);

        return await consulta
            .OrderBy(u => u.Identificador)
            .Select(u => new UnidadAdminDto(u.IdUnidad, u.Identificador, u.Capacidad, u.Activa))
            .ToListAsync(ct);
    }

    public async Task<UnidadAdminDto> CrearUnidadAsync(
        int idAdmin,
        GuardarUnidadRequest req,
        CancellationToken ct = default)
    {
        var identificador = NormalizarIdentificador(req.Identificador);
        ValidarCapacidad(req.Capacidad);

        var idLower = identificador.ToLowerInvariant();
        if (await db.Unidades.AnyAsync(u => u.Identificador.Trim().ToLower() == idLower, ct))
            throw new ConflictoException($"Ya existe una unidad con el identificador «{identificador}».");

        var unidad = new Unidad
        {
            Identificador = identificador,
            Capacidad = req.Capacidad,
            Activa = req.Activa
        };
        db.Unidades.Add(unidad);
        await db.SaveChangesAsync(ct);

        bitacora.Registrar(idAdmin, AccionesBitacora.Crear, "unidades", unidad.IdUnidad.ToString(),
            new { identificador, capacidad = unidad.Capacidad, activa = unidad.Activa });
        await db.SaveChangesAsync(ct);

        return new UnidadAdminDto(unidad.IdUnidad, unidad.Identificador, unidad.Capacidad, unidad.Activa);
    }

    public async Task<UnidadAdminDto> ActualizarUnidadAsync(
        int idAdmin,
        int idUnidad,
        GuardarUnidadRequest req,
        CancellationToken ct = default)
    {
        if (idUnidad <= 0)
            throw new ReglaNegocioException("El identificador de unidad debe ser mayor a cero.");

        var identificador = NormalizarIdentificador(req.Identificador);
        ValidarCapacidad(req.Capacidad);

        var unidad = await db.Unidades.SingleOrDefaultAsync(u => u.IdUnidad == idUnidad, ct)
            ?? throw new NoEncontradoException("Unidad no encontrada.");

        var idLower = identificador.ToLowerInvariant();
        if (await db.Unidades.AnyAsync(u => u.IdUnidad != idUnidad && u.Identificador.Trim().ToLower() == idLower, ct))
            throw new ConflictoException($"Ya existe otra unidad con el identificador «{identificador}».");

        unidad.Identificador = identificador;
        unidad.Capacidad = req.Capacidad;
        unidad.Activa = req.Activa;

        bitacora.Registrar(idAdmin, AccionesBitacora.Editar, "unidades", idUnidad.ToString(),
            new { identificador, capacidad = unidad.Capacidad, activa = unidad.Activa });
        await db.SaveChangesAsync(ct);

        return new UnidadAdminDto(unidad.IdUnidad, unidad.Identificador, unidad.Capacidad, unidad.Activa);
    }

    public async Task<UnidadAdminDto> CambiarEstadoUnidadAsync(
        int idAdmin,
        int idUnidad,
        CambiarEstadoUnidadRequest req,
        CancellationToken ct = default)
    {
        if (idUnidad <= 0)
            throw new ReglaNegocioException("El identificador de unidad debe ser mayor a cero.");

        var unidad = await db.Unidades.SingleOrDefaultAsync(u => u.IdUnidad == idUnidad, ct)
            ?? throw new NoEncontradoException("Unidad no encontrada.");

        if (unidad.Activa != req.Activa)
        {
            unidad.Activa = req.Activa;
            bitacora.Registrar(idAdmin, AccionesBitacora.Editar, "unidades", idUnidad.ToString(),
                new { activa = req.Activa });
            await db.SaveChangesAsync(ct);
        }

        return new UnidadAdminDto(unidad.IdUnidad, unidad.Identificador, unidad.Capacidad, unidad.Activa);
    }

    public async Task<PaginaResultado<SalidaAdminDto>> ListarSalidasAsync(
        FiltroSalidasAdminRequest filtro,
        CancellationToken ct = default)
    {
        if (filtro.Desde.HasValue && filtro.Hasta.HasValue && filtro.Hasta < filtro.Desde)
            throw new ReglaNegocioException("La fecha 'hasta' no puede ser anterior a 'desde'.");

        var (pagina, tamano) = Paginacion.Normalizar(filtro.Pagina, filtro.Tamano);
        var consulta = db.Salidas
            .AsNoTracking()
            .AsQueryable();

        if (filtro.IdRuta.HasValue)
            consulta = consulta.Where(s => s.IdRuta == filtro.IdRuta.Value);

        if (filtro.Estado.HasValue)
            consulta = consulta.Where(s => s.Estado == filtro.Estado.Value);

        if (filtro.Desde.HasValue)
        {
            var desdeUtc = ZonaYucatan.InicioDelDiaUtc(filtro.Desde.Value);
            consulta = consulta.Where(s => s.SalidaProgramada >= desdeUtc);
        }

        if (filtro.Hasta.HasValue)
        {
            var hastaUtc = ZonaYucatan.InicioDelDiaUtc(filtro.Hasta.Value.AddDays(1));
            consulta = consulta.Where(s => s.SalidaProgramada < hastaUtc);
        }

        var total = await consulta.CountAsync(ct);
        var filas = await consulta
            .OrderByDescending(s => s.SalidaProgramada)
            .ThenByDescending(s => s.IdSalida)
            .Skip(Paginacion.Saltar(pagina, tamano))
            .Take(tamano)
            .Select(s => new SalidaAdminDto(
                s.IdSalida,
                s.IdRuta,
                s.Ruta.Codigo,
                s.Ruta.Recurso.Titulo,
                s.IdUnidad,
                s.Unidad.Identificador,
                s.SalidaProgramada,
                s.CapacidadHabilitada,
                s.Estado))
            .ToListAsync(ct);

        return new PaginaResultado<SalidaAdminDto>(filas, total, pagina, tamano);
    }

    public async Task<SalidaAdminDto> CrearSalidaAsync(
        int idAdmin,
        CrearSalidaAdminRequest req,
        CancellationToken ct = default)
    {
        var salidaUtc = ValidacionContenido.AUtc(req.SalidaProgramada, "La hora de salida");

        var ruta = await db.Rutas
            .Include(r => r.Recurso)
            .SingleOrDefaultAsync(r => r.IdRecurso == req.IdRuta, ct)
            ?? throw new NoEncontradoException("Ruta no encontrada.");

        var unidad = await db.Unidades
            .SingleOrDefaultAsync(u => u.IdUnidad == req.IdUnidad, ct)
            ?? throw new NoEncontradoException("Unidad no encontrada.");

        if (!unidad.Activa)
            throw new ReglaNegocioException("No se puede programar una salida con una unidad inactiva.");

        var capacidad = req.CapacidadHabilitada ?? unidad.Capacidad;
        if (capacidad < 1 || capacidad > unidad.Capacidad)
            throw new ReglaNegocioException($"La capacidad habilitada debe estar entre 1 y {unidad.Capacidad} asientos.");

        if (await db.Salidas.AnyAsync(s =>
            s.IdRuta == ruta.IdRecurso &&
            s.IdUnidad == unidad.IdUnidad &&
            s.SalidaProgramada == salidaUtc, ct))
            throw new ConflictoException("Ya existe una salida programada para esa ruta, unidad y horario.");

        var salida = new Salida
        {
            IdRuta = ruta.IdRecurso,
            Ruta = ruta,
            IdUnidad = unidad.IdUnidad,
            Unidad = unidad,
            SalidaProgramada = salidaUtc,
            CapacidadHabilitada = capacidad,
            Estado = EstadoSalida.Programada
        };
        db.Salidas.Add(salida);
        await db.SaveChangesAsync(ct);

        bitacora.Registrar(idAdmin, AccionesBitacora.Crear, "salidas", salida.IdSalida.ToString(),
            new { idRuta = ruta.IdRecurso, idUnidad = unidad.IdUnidad, salidaUtc, capacidad });
        await db.SaveChangesAsync(ct);

        return ASalidaDto(salida);
    }

    public async Task<SalidaAdminDto> CambiarEstadoSalidaAsync(
        int idAdmin,
        int idSalida,
        CambiarEstadoSalidaRequest req,
        CancellationToken ct = default)
    {
        if (idSalida <= 0)
            throw new ReglaNegocioException("El identificador de la salida debe ser mayor a cero.");

        var salida = await db.Salidas
            .Include(s => s.Ruta).ThenInclude(r => r.Recurso)
            .Include(s => s.Unidad)
            .SingleOrDefaultAsync(s => s.IdSalida == idSalida, ct)
            ?? throw new NoEncontradoException("Salida no encontrada.");

        if (salida.Estado != req.Estado)
        {
            var anterior = salida.Estado;
            salida.Estado = req.Estado;
            bitacora.Registrar(idAdmin, AccionesBitacora.Editar, "salidas", idSalida.ToString(),
                new { estadoAnterior = anterior.ToString().ToLowerInvariant(), estadoNuevo = req.Estado.ToString().ToLowerInvariant() });
            await db.SaveChangesAsync(ct);
        }

        return ASalidaDto(salida);
    }

    /// <summary>
    /// Genera salidas programadas para un rango de fechas (máx. 31 días) tomando los
    /// <c>horarios_ruta</c> vigentes en cada día (hora de Yucatán) sin duplicar salidas ya creadas.
    /// </summary>
    public async Task<GenerarSalidasResultadoDto> GenerarSalidasDesdeHorariosAsync(
        int idAdmin,
        int idRuta,
        GenerarSalidasRequest req,
        CancellationToken ct = default)
    {
        if (idRuta <= 0)
            throw new ReglaNegocioException("El identificador de la ruta debe ser mayor a cero.");
        if (req.Hasta < req.Desde)
            throw new ReglaNegocioException("La fecha 'hasta' no puede ser anterior a 'desde'.");
        if (req.Hasta.DayNumber - req.Desde.DayNumber + 1 > 31)
            throw new ReglaNegocioException("Solo se pueden generar salidas hasta 31 días por operación.");

        var ruta = await db.Rutas
            .Include(r => r.Recurso)
            .Include(r => r.Horarios)
            .SingleOrDefaultAsync(r => r.IdRecurso == idRuta, ct)
            ?? throw new NoEncontradoException("Ruta no encontrada.");

        if (ruta.Horarios.Count == 0)
            throw new ReglaNegocioException("La ruta no tiene horarios de salida configurados.");

        var unidad = await db.Unidades
            .SingleOrDefaultAsync(u => u.IdUnidad == req.IdUnidad, ct)
            ?? throw new NoEncontradoException("Unidad no encontrada.");

        if (!unidad.Activa)
            throw new ReglaNegocioException("No se pueden generar salidas con una unidad inactiva.");

        var capacidad = req.CapacidadHabilitada ?? unidad.Capacidad;
        if (capacidad < 1 || capacidad > unidad.Capacidad)
            throw new ReglaNegocioException($"La capacidad habilitada debe estar entre 1 y {unidad.Capacidad} asientos.");

        var inicioUtc = ZonaYucatan.InicioDelDiaUtc(req.Desde);
        var finUtc = ZonaYucatan.InicioDelDiaUtc(req.Hasta.AddDays(1));

        var existentes = (await db.Salidas
            .AsNoTracking()
            .Where(s => s.IdRuta == idRuta && s.IdUnidad == unidad.IdUnidad && s.SalidaProgramada >= inicioUtc && s.SalidaProgramada < finUtc)
            .Select(s => s.SalidaProgramada)
            .ToListAsync(ct)).ToHashSet();

        var creadas = new List<Salida>();
        var omitidas = 0;

        for (var dia = req.Desde; dia <= req.Hasta; dia = dia.AddDays(1))
        {
            var diaSemana = (short)dia.DayOfWeek;
            var horariosDelDia = ruta.Horarios
                .Where(h => h.DiaSemana == diaSemana && h.VigenteDesde <= dia && (h.VigenteHasta == null || h.VigenteHasta >= dia))
                .OrderBy(h => h.HoraSalida)
                .ToList();

            foreach (var horario in horariosDelDia)
            {
                var momentoUtc = ZonaYucatan.AUtc(dia, horario.HoraSalida);
                if (!existentes.Add(momentoUtc))
                {
                    omitidas++;
                    continue;
                }

                var salida = new Salida
                {
                    IdRuta = ruta.IdRecurso,
                    Ruta = ruta,
                    IdUnidad = unidad.IdUnidad,
                    Unidad = unidad,
                    SalidaProgramada = momentoUtc,
                    CapacidadHabilitada = capacidad,
                    Estado = EstadoSalida.Programada
                };
                db.Salidas.Add(salida);
                creadas.Add(salida);
            }
        }

        if (creadas.Count > 0)
        {
            await db.SaveChangesAsync(ct);
            bitacora.Registrar(idAdmin, AccionesBitacora.Crear, "salidas", idRuta.ToString(),
                new { idRuta, idUnidad = unidad.IdUnidad, desde = req.Desde, hasta = req.Hasta, creadas = creadas.Count, omitidas });
            await db.SaveChangesAsync(ct);
        }

        return new GenerarSalidasResultadoDto(
            idRuta,
            creadas.Count,
            omitidas,
            creadas.Select(ASalidaDto).ToList());
    }

    private static string NormalizarIdentificador(string identificador)
    {
        var limpio = (identificador ?? string.Empty).Trim().ToUpperInvariant();
        if (limpio.Length is < 2 or > 40)
            throw new ReglaNegocioException("El identificador de la unidad debe tener entre 2 y 40 caracteres.");
        return limpio;
    }

    private static void ValidarCapacidad(int capacidad)
    {
        if (capacidad is < 1 or > 60)
            throw new ReglaNegocioException("La capacidad de la unidad debe estar entre 1 y 60 asientos.");
    }

    private static SalidaAdminDto ASalidaDto(Salida s) => new(
        s.IdSalida,
        s.IdRuta,
        s.Ruta.Codigo,
        s.Ruta.Recurso.Titulo,
        s.IdUnidad,
        s.Unidad.Identificador,
        s.SalidaProgramada,
        s.CapacidadHabilitada,
        s.Estado);
}
