using Biin.Application.DTOs.Transporte;
using Biin.Application.Interfaces;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Biin.Application.Services;

/// <summary>
/// Operación en vivo y reporte de cupo disponible para conductores y checadores (RF04 / CU-04 / RNF07).
/// Valida en el servicio la asignación en <c>operador_ruta</c>, la capacidad habilitada y la vigencia.
/// </summary>
public class CupoService(
    IAppDbContext db,
    IAutorizacionOperador autorizacionOperador,
    IReloj reloj)
{
    public async Task<IReadOnlyList<UnidadOperadorDto>> ListarUnidadesAsync(int idOperador, CancellationToken ct = default, bool incluirInactivas = false)
    {
        return await db.Unidades.AsNoTracking()
            .Where(u => (u.IdOperador == idOperador || u.IdOperador == null) && (incluirInactivas || u.Activa))
            .OrderBy(u => u.Identificador)
            .Select(u => new UnidadOperadorDto(u.IdUnidad, u.Identificador, u.Capacidad, u.Activa, u.IdOperador == idOperador)).ToListAsync(ct);
    }

    public async Task<UnidadOperadorDto> GuardarCombiAsync(int idOperador, int? idUnidad, GuardarCombiOperadorRequest req, CancellationToken ct = default)
    {
        Unidad unidad;
        if (idUnidad.HasValue)
        {
            unidad = await db.Unidades.SingleOrDefaultAsync(u => u.IdUnidad == idUnidad, ct)
                ?? throw new NoEncontradoException("Combi no encontrada.");
            if (unidad.IdOperador != idOperador) throw new AccesoDenegadoException("Solo puedes editar tus propias combis.");
        }
        else unidad = new Unidad { IdOperador = idOperador };
        var identificador = (req.Identificador ?? "").Trim().ToUpperInvariant();
        if (identificador.Length is < 2 or > 40) throw new ReglaNegocioException("El identificador debe tener entre 2 y 40 caracteres.");
        if (req.Capacidad is < 1 or > 60) throw new ReglaNegocioException("La capacidad debe estar entre 1 y 60 asientos.");
        if (await db.Unidades.AnyAsync(u => u.IdUnidad != (idUnidad ?? 0) && u.Identificador.Trim().ToUpper() == identificador, ct))
            throw new ConflictoException("Ya existe una combi con ese identificador.");
        if (idUnidad.HasValue && await db.Salidas.AnyAsync(s => s.IdUnidad == idUnidad &&
            (s.Estado == EstadoSalida.EnCurso || (s.Estado == EstadoSalida.Programada && s.SalidaProgramada >= reloj.AhoraUtc)) &&
            (!req.Activa || s.CapacidadHabilitada > req.Capacidad), ct))
            throw new ReglaNegocioException("La combi tiene salidas pendientes o en curso. Conserva su disponibilidad y la capacidad necesaria.");
        unidad.Identificador = identificador; unidad.Capacidad = req.Capacidad; unidad.Activa = req.Activa;
        if (!idUnidad.HasValue) db.Unidades.Add(unidad);
        await db.SaveChangesAsync(ct);
        return new UnidadOperadorDto(unidad.IdUnidad, unidad.Identificador, unidad.Capacidad, unidad.Activa, true);
    }

    public async Task<SalidaOperadorDto> CrearSalidaAsync(int idOperador, CrearSalidaOperadorRequest req, CancellationToken ct = default)
    {
        if (!await autorizacionOperador.PuedeOperarRutaAsync(idOperador, req.IdRuta, ct))
            throw new AccesoDenegadoException("Solo puedes programar salidas en tus rutas asignadas.");
        var ruta = await db.Rutas.Include(r => r.Recurso).SingleOrDefaultAsync(r => r.IdRecurso == req.IdRuta && r.Activa, ct)
            ?? throw new ReglaNegocioException("La ruta debe estar activa.");
        var unidad = await db.Unidades.SingleOrDefaultAsync(u => u.IdUnidad == req.IdUnidad && u.Activa && (u.IdOperador == idOperador || u.IdOperador == null), ct)
            ?? throw new ReglaNegocioException("Selecciona una unidad activa.");
        var momento = Biin.Application.Validators.ValidacionContenido.AUtc(req.SalidaProgramada, "La hora de salida");
        if (momento < reloj.AhoraUtc) throw new ReglaNegocioException("La salida no puede programarse en el pasado.");
        var capacidad = req.CapacidadHabilitada ?? unidad.Capacidad;
        if (capacidad < 1 || capacidad > unidad.Capacidad)
            throw new ReglaNegocioException("La capacidad habilitada debe respetar la capacidad de la unidad.");
        if (await db.Salidas.AnyAsync(s => s.IdUnidad == req.IdUnidad && s.SalidaProgramada == momento && s.Estado != EstadoSalida.Cancelada, ct))
            throw new ConflictoException("La combi ya tiene una salida en ese horario.");
        var salida = new Salida { IdRuta = req.IdRuta, Ruta = ruta, IdUnidad = req.IdUnidad, Unidad = unidad,
            SalidaProgramada = momento, CapacidadHabilitada = capacidad, Estado = EstadoSalida.Programada };
        db.Salidas.Add(salida);
        await db.SaveChangesAsync(ct);
        return MapearSalida(salida, reloj.AhoraUtc);
    }

    public const int VigenciaMinimaMinutos = 5;
    public const int VigenciaDefectoMinutos = 30;
    public const int VigenciaMaximaMinutos = 120;

    public const string EstadoCupoConfirmado = "confirmado";
    public const string EstadoCupoNoConfirmado = "no_confirmado";

    public async Task<IReadOnlyList<RutaOperadorDto>> ListarRutasAsignadasAsync(
        int idOperador,
        CancellationToken ct = default)
    {
        return await db.OperadorRutas
            .AsNoTracking()
            .Where(or => or.IdUsuario == idOperador && or.Ruta.Activa)
            .OrderBy(or => or.Ruta.Codigo)
            .Select(or => new RutaOperadorDto(
                or.IdRuta,
                or.Ruta.Codigo,
                or.Ruta.Recurso.Titulo,
                or.Ruta.Activa))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<SalidaOperadorDto>> ListarSalidasAsignadasAsync(
        int idOperador,
        DateOnly? fecha = null,
        int? idRuta = null,
        CancellationToken ct = default)
    {
        var rutasAsignadas = await db.OperadorRutas
            .AsNoTracking()
            .Where(or => or.IdUsuario == idOperador)
            .Select(or => or.IdRuta)
            .ToListAsync(ct);

        if (rutasAsignadas.Count == 0)
            return [];

        if (idRuta.HasValue && !rutasAsignadas.Contains(idRuta.Value))
            throw new AccesoDenegadoException("No tienes permiso para consultar salidas de esta ruta.");

        var ahoraUtc = reloj.AhoraUtc;
        DateTime desdeUtc;
        DateTime hastaUtc;

        if (fecha.HasValue)
        {
            desdeUtc = ZonaYucatan.InicioDelDiaUtc(fecha.Value);
            hastaUtc = ZonaYucatan.InicioDelDiaUtc(fecha.Value.AddDays(1));
        }
        else
        {
            var hoyLocal = DateOnly.FromDateTime(ZonaYucatan.ALocal(ahoraUtc));
            desdeUtc = ahoraUtc.AddHours(-2);
            hastaUtc = ZonaYucatan.InicioDelDiaUtc(hoyLocal.AddDays(2));
        }

        var rutasFiltro = idRuta.HasValue ? new[] { idRuta.Value } : rutasAsignadas.ToArray();

        var salidas = await db.Salidas
            .AsNoTracking()
            .Include(s => s.Ruta)
                .ThenInclude(r => r.Recurso)
            .Include(s => s.Unidad)
            .Include(s => s.ReportesCupo)
            .Where(s => rutasFiltro.Contains(s.IdRuta)
                && s.SalidaProgramada >= desdeUtc
                && s.SalidaProgramada < hastaUtc)
            .OrderBy(s => s.SalidaProgramada)
            .ToListAsync(ct);

        return salidas.Select(s => MapearSalida(s, ahoraUtc)).ToList();
    }

    public async Task<ReporteCupoDto> RegistrarReporteAsync(
        int idOperador,
        int idSalida,
        RegistrarReporteCupoRequest solicitud,
        CancellationToken ct = default)
    {
        if (idSalida <= 0)
            throw new ReglaNegocioException("El identificador de salida debe ser mayor a cero.");

        var salida = await db.Salidas
            .FirstOrDefaultAsync(s => s.IdSalida == idSalida, ct)
            ?? throw new NoEncontradoException($"No se encontró la salida {idSalida}.");

        var autorizado = await autorizacionOperador.PuedeOperarRutaAsync(idOperador, salida.IdRuta, ct);
        if (!autorizado)
            throw new AccesoDenegadoException("No estás autorizado para reportar cupo en esta ruta.");

        if (salida.Estado is not (EstadoSalida.Programada or EstadoSalida.EnCurso))
            throw new ReglaNegocioException("Solo se puede reportar cupo en salidas programadas o en curso.");

        if (solicitud.AsientosDisponibles < 0)
            throw new ReglaNegocioException("Los asientos disponibles no pueden ser negativos.");

        if (solicitud.AsientosDisponibles > salida.CapacidadHabilitada)
            throw new ReglaNegocioException(
                $"Los asientos disponibles ({solicitud.AsientosDisponibles}) superan la capacidad habilitada ({salida.CapacidadHabilitada}).");

        var registradoEn = reloj.AhoraUtc;
        var validoHasta = CalcularValidoHasta(registradoEn, solicitud);

        var reporte = new ReporteCupo
        {
            IdSalida = salida.IdSalida,
            IdAutor = idOperador,
            AsientosDisponibles = solicitud.AsientosDisponibles,
            RegistradoEn = registradoEn,
            ValidoHasta = validoHasta
        };

        db.ReportesCupo.Add(reporte);
        await db.SaveChangesAsync(ct);

        return new ReporteCupoDto(
            reporte.IdReporte,
            reporte.IdSalida,
            reporte.IdAutor,
            reporte.AsientosDisponibles,
            salida.CapacidadHabilitada,
            reporte.RegistradoEn,
            reporte.ValidoHasta,
            EstadoCupoConfirmado);
    }

    public async Task<SalidaOperadorDto> ActualizarEstadoSalidaAsync(
        int idOperador,
        int idSalida,
        ActualizarEstadoSalidaOperadorRequest solicitud,
        CancellationToken ct = default)
    {
        if (idSalida <= 0)
            throw new ReglaNegocioException("El identificador de salida debe ser mayor a cero.");

        var salida = await db.Salidas
            .Include(s => s.Ruta)
                .ThenInclude(r => r.Recurso)
            .Include(s => s.Unidad)
            .Include(s => s.ReportesCupo)
            .FirstOrDefaultAsync(s => s.IdSalida == idSalida, ct)
            ?? throw new NoEncontradoException($"No se encontró la salida {idSalida}.");

        var autorizado = await autorizacionOperador.PuedeOperarRutaAsync(idOperador, salida.IdRuta, ct);
        if (!autorizado)
            throw new AccesoDenegadoException("No estás autorizado para actualizar el estado de esta salida.");

        salida.Estado = solicitud.Estado;
        await db.SaveChangesAsync(ct);

        return MapearSalida(salida, reloj.AhoraUtc);
    }

    private static DateTime CalcularValidoHasta(DateTime registradoEn, RegistrarReporteCupoRequest solicitud)
    {
        if (solicitud.ValidoHastaUtc.HasValue)
        {
            var validoHasta = DateTime.SpecifyKind(solicitud.ValidoHastaUtc.Value, DateTimeKind.Utc);
            if (validoHasta <= registradoEn)
                throw new ReglaNegocioException("La fecha de vigencia debe ser posterior al momento del registro.");

            if (validoHasta > registradoEn.AddMinutes(VigenciaMaximaMinutos))
                throw new ReglaNegocioException(
                    $"La vigencia del reporte no puede exceder {VigenciaMaximaMinutos} minutos.");

            return validoHasta;
        }

        var minutos = solicitud.VigenciaMinutos ?? VigenciaDefectoMinutos;
        if (minutos < VigenciaMinimaMinutos || minutos > VigenciaMaximaMinutos)
            throw new ReglaNegocioException(
                $"La vigencia debe estar entre {VigenciaMinimaMinutos} y {VigenciaMaximaMinutos} minutos.");

        return registradoEn.AddMinutes(minutos);
    }

    private static SalidaOperadorDto MapearSalida(Salida salida, DateTime ahoraUtc)
    {
        var reporteVigente = salida.ReportesCupo
            .Where(r => r.ValidoHasta > ahoraUtc)
            .OrderByDescending(r => r.RegistradoEn)
            .FirstOrDefault();

        return new SalidaOperadorDto(
            salida.IdSalida,
            salida.IdRuta,
            salida.Ruta.Codigo,
            salida.Ruta.Recurso.Titulo,
            salida.IdUnidad,
            salida.Unidad.Identificador,
            salida.SalidaProgramada,
            salida.CapacidadHabilitada,
            salida.Estado,
            reporteVigente is not null ? EstadoCupoConfirmado : EstadoCupoNoConfirmado,
            reporteVigente?.AsientosDisponibles,
            reporteVigente?.RegistradoEn,
            reporteVigente?.ValidoHasta);
    }
}
