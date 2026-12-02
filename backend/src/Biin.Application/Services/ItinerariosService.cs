using Biin.Application.DTOs.Itinerarios;
using Biin.Application.Interfaces;
using Biin.Application.Validators;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Biin.Application.Services;

/// <summary>
/// Itinerarios del viajero registrado (RF09, CU-09, HU09). Cada usuario solo ve y modifica los suyos:
/// un itinerario ajeno responde como inexistente para no revelar que existe.
/// </summary>
public class ItinerariosService(IAppDbContext db, IReloj reloj)
{
    public async Task<IReadOnlyList<ItinerarioResumenDto>> ListarAsync(int idUsuario, CancellationToken ct = default) =>
        await db.Itinerarios
            .AsNoTracking()
            .Where(i => i.IdUsuario == idUsuario)
            .OrderByDescending(i => i.Inicio)
            .ThenByDescending(i => i.IdItinerario)
            .Select(i => new ItinerarioResumenDto(
                i.IdItinerario,
                i.Nombre,
                i.Inicio,
                i.Fin,
                i.PresupuestoEstimado,
                i.Actividades.Count,
                i.FechaCreacion))
            .ToListAsync(ct);

    public async Task<ItinerarioDetalleDto> ObtenerAsync(int idUsuario, int idItinerario, CancellationToken ct = default)
    {
        var itinerario = await CargarCompletoAsync(idUsuario, idItinerario, ct);
        return ADetalle(itinerario);
    }

    public async Task<ItinerarioDetalleDto> CrearAsync(int idUsuario, CrearItinerarioRequest req, CancellationToken ct = default)
    {
        var nombre = ValidacionItinerario.NormalizarNombre(req.Nombre);
        ValidacionItinerario.ValidarFechas(req.Inicio, req.Fin);
        ValidarComienzo(req.Inicio);
        ValidacionItinerario.ValidarPresupuesto(req.PresupuestoEstimado);

        var itinerario = new Itinerario
        {
            IdUsuario = idUsuario,
            Nombre = nombre,
            Inicio = req.Inicio,
            Fin = req.Fin,
            PresupuestoEstimado = req.PresupuestoEstimado,
            FechaCreacion = reloj.AhoraUtc
        };
        db.Itinerarios.Add(itinerario);
        await db.SaveChangesAsync(ct);

        return ADetalle(itinerario);
    }

    /// <summary>
    /// Crea un itinerario editable del viajero a partir de un recorrido sugerido publicado (CU-09, CU-13).
    /// Solo copia etapas cuyo recurso siga publicado; si se indica <c>HoraInicioLocal</c>, escalona horarios
    /// usando la duración sugerida de cada etapa y el tiempo estimado de traslado entre ubicaciones.
    /// </summary>
    public async Task<ItinerarioDetalleDto> CrearDesdeRecorridoAsync(
        int idUsuario,
        int idRecorrido,
        CrearItinerarioDesdeRecorridoRequest req,
        CancellationToken ct = default) =>
        await CrearDesdeRecorridoInternoAsync(idUsuario, idRecorrido, req, null, ct);

    public async Task<VisitaPorJornadasDto> CrearVisitaPorJornadasAsync(
        int idUsuario, int idRecorrido, CrearVisitaPorJornadasRequest req, CancellationToken ct = default)
    {
        var (dias, minutos) = req.Modalidad switch
        {
            "medio-dia" => (1, 240),
            "dia-completo" => (1, 480),
            "fin-de-semana" => (2, 480),
            _ => throw new ReglaNegocioException("Modalidad de estancia inválida.")
        };
        if (req.HoraInicioLocal is not TimeOnly hora || hora.ToTimeSpan().TotalMinutes + minutos >= 1440)
            throw new ReglaNegocioException("La ventana de visita debe terminar el mismo día en Yucatán.");
        if ((req.Modo == "recomendado" && req.OrdenesEtapas is not null) ||
            (req.Modo == "personalizado" && req.OrdenesEtapas is not { Count: > 0 }) ||
            req.Modo is not ("recomendado" or "personalizado"))
            throw new ReglaNegocioException("Indica un modo y una selección de etapas válidos.");
        if (req.Inicio.DayNumber > DateOnly.MaxValue.DayNumber - dias)
            throw new ReglaNegocioException("Fecha de visita inválida.");
        var fin = req.Inicio.AddDays(dias - 1);
        var creado = await CrearDesdeRecorridoInternoAsync(idUsuario, idRecorrido,
            new CrearItinerarioDesdeRecorridoRequest(req.Inicio, fin, req.Nombre, HoraInicioLocal: hora),
            (req.IdRuta, req.OrdenesEtapas, dias, minutos), ct);
        var jornadas = Enumerable.Range(0, dias).Select(indice =>
        {
            var fecha = req.Inicio.AddDays(indice);
            return new JornadaVisitaDto(fecha, hora, minutos,
                creado.Actividades.Where(a => a.InicioPrevisto is DateTime inicio &&
                    DateOnly.FromDateTime(ZonaYucatan.ALocal(inicio)) == fecha).ToList());
        }).ToList();
        return new VisitaPorJornadasDto(creado, jornadas);
    }

    private async Task<ItinerarioDetalleDto> CrearDesdeRecorridoInternoAsync(
        int idUsuario, int idRecorrido, CrearItinerarioDesdeRecorridoRequest req,
        (int? IdRuta, IReadOnlyList<int>? Ordenes, int Dias, int Minutos)? visita, CancellationToken ct)
    {
        if (idRecorrido <= 0)
            throw new ReglaNegocioException("El identificador del recorrido debe ser mayor a cero.");

        var fin = req.Fin ?? req.Inicio;
        ValidacionItinerario.ValidarFechas(req.Inicio, fin);
        ValidarComienzo(req.Inicio, req.HoraInicioLocal);
        ValidacionItinerario.ValidarPresupuesto(req.PresupuestoEstimado);

        // Se carga con seguimiento para que EF Core mantenga los recursos como Unchanged al guardar actividades
        var recorrido = await db.RecorridosSugeridos
            .AsSplitQuery()
            .Include(r => r.Etapas).ThenInclude(e => e.Recurso).ThenInclude(r => r.Categorias).ThenInclude(c => c.Categoria)
            .Include(r => r.Etapas)
                .ThenInclude(e => e.Recurso)
                    .ThenInclude(rec => rec.HorariosVisita)
            .Include(r => r.Etapas)
                .ThenInclude(e => e.Recurso)
                    .ThenInclude(rec => rec.Negocio!)
                        .ThenInclude(n => n.Ubicacion)
                            .ThenInclude(u => u.Localidad)
            .Include(r => r.Etapas)
                .ThenInclude(e => e.Recurso)
                    .ThenInclude(rec => rec.Evento!)
                        .ThenInclude(ev => ev.Ubicacion)
                            .ThenInclude(u => u.Localidad)
            .Include(r => r.Etapas)
                .ThenInclude(e => e.Recurso)
                    .ThenInclude(rec => rec.Lugar!)
                        .ThenInclude(l => l.Ubicacion)
                            .ThenInclude(u => u.Localidad)
            .SingleOrDefaultAsync(r =>
                r.IdRecorrido == idRecorrido &&
                r.EstadoPublicacion == EstadoPublicacion.Publicado, ct)
            ?? throw new NoEncontradoException("Recorrido sugerido no encontrado.");

        var nombre = ValidacionItinerario.NormalizarNombre(
            string.IsNullOrWhiteSpace(req.Nombre) ? recorrido.Titulo : req.Nombre);

        var etapasPublicadas = recorrido.Etapas
            .OrderBy(e => e.Orden)
            .Where(e => e.Recurso.EstadoPublicacion == EstadoPublicacion.Publicado)
            .ToList();

        if (visita?.IdRuta is int idRuta)
        {
            var destino = await db.Rutas.Where(r => r.IdRecurso == idRuta && r.Activa &&
                    r.Recurso.EstadoPublicacion == EstadoPublicacion.Publicado)
                .SelectMany(r => r.Paradas.OrderByDescending(p => p.Orden).Take(1))
                .Select(p => (int?)p.Ubicacion.IdLocalidad).FirstOrDefaultAsync(ct);
            if (destino != recorrido.IdLocalidadBase)
                throw new ReglaNegocioException("La ruta publicada no llega al destino del recorrido.");
        }
        if (visita?.Ordenes is { } ordenes)
        {
            var porOrden = etapasPublicadas.ToDictionary(e => e.Orden);
            if (ordenes.Distinct().Count() != ordenes.Count || ordenes.Any(o => !porOrden.ContainsKey(o)))
                throw new ReglaNegocioException("La selección contiene etapas repetidas o que ya no están publicadas.");
            etapasPublicadas = ordenes.Select(o => porOrden[o]).ToList();
        }
        else if (visita.HasValue)
        {
            etapasPublicadas.RemoveAll(e => e.Recurso.Evento?.EstadoEvento == EstadoEvento.Cancelado);
        }
        if (etapasPublicadas.Count == 0)
            throw new ReglaNegocioException("El recorrido no tiene etapas publicadas disponibles para copiar.");

        if (etapasPublicadas.Count > ValidacionItinerario.ActividadesMaximas)
            throw new ReglaNegocioException(
                $"Un itinerario puede tener como máximo {ValidacionItinerario.ActividadesMaximas} actividades.");

        var itinerario = new Itinerario
        {
            IdUsuario = idUsuario,
            Nombre = nombre,
            Inicio = req.Inicio,
            Fin = fin,
            PresupuestoEstimado = req.PresupuestoEstimado,
            FechaCreacion = reloj.AhoraUtc
        };
        if (visita is { } fija)
        {
            ProgramarJornadas(itinerario, etapasPublicadas, req.HoraInicioLocal!.Value, fija.Dias, fija.Minutos);
            ValidarComienzo(req.Inicio, req.HoraInicioLocal);
            db.Itinerarios.Add(itinerario);
            await db.SaveChangesAsync(ct);
            return ADetalle(itinerario);
        }

        DateTime? cursorUtc = req.HoraInicioLocal.HasValue
            ? ZonaYucatan.AUtc(req.Inicio, req.HoraInicioLocal.Value)
            : null;
        Ubicacion? ubicacionAnterior = null;

        for (var i = 0; i < etapasPublicadas.Count; i++)
        {
            var etapa = etapasPublicadas[i];
            var recurso = etapa.Recurso;
            var ubicacionActual = AnalizadorItinerario.UbicacionDe(recurso);

            DateTime? inicioPrevisto = null;
            DateTime? finPrevisto = null;

            if (recurso.Evento is not null)
            {
                inicioPrevisto = recurso.Evento.Inicio;
                finPrevisto = recurso.Evento.Fin;
            }
            else if (cursorUtc.HasValue)
            {
                if (ubicacionAnterior is not null && ubicacionActual is not null)
                {
                    var km = CalculadoraTraslado.DistanciaKm(
                        ubicacionAnterior.Latitud, ubicacionAnterior.Longitud,
                        ubicacionActual.Latitud, ubicacionActual.Longitud);
                    cursorUtc = cursorUtc.Value.AddMinutes(CalculadoraTraslado.MinutosEstimados(km));
                }

                var duracionMin = etapa.DuracionSugeridaMin is > 0 ? etapa.DuracionSugeridaMin.Value : 60;
                inicioPrevisto = cursorUtc.Value;
                finPrevisto = inicioPrevisto.Value.AddMinutes(duracionMin);
                cursorUtc = finPrevisto;
            }

            if (ubicacionActual is not null)
                ubicacionAnterior = ubicacionActual;

            ValidarHorarioEnViaje(itinerario, inicioPrevisto, finPrevisto);
            var actividad = new ActividadItinerario
            {
                IdItinerario = itinerario.IdItinerario,
                Itinerario = itinerario,
                IdRecurso = recurso.IdRecurso,
                Recurso = recurso,
                Orden = i + 1,
                InicioPrevisto = inicioPrevisto,
                FinPrevisto = finPrevisto,
                Notas = null
            };
            itinerario.Actividades.Add(actividad);
        }

        ValidarComienzo(req.Inicio, req.HoraInicioLocal);
        db.Itinerarios.Add(itinerario);
        await db.SaveChangesAsync(ct);
        return ADetalle(itinerario);
    }

    private static void ProgramarJornadas(Itinerario itinerario, List<EtapaRecorrido> etapas, TimeOnly hora, int dias, int minutos)
    {
        var duraciones = etapas.Select(e => e.DuracionSugeridaMin ?? 0).ToArray();
        int[] cortes = dias == 1 ? [etapas.Count] : Enumerable.Range(0, etapas.Count + 1)
            .OrderBy(c => c == 0 || c == etapas.Count)
            .ThenBy(c => Math.Abs(duraciones.Take(c).Sum() - duraciones.Skip(c).Sum())).ToArray();
        string? conflicto = null;
        foreach (var corte in cortes)
        {
            itinerario.Actividades.Clear();
            conflicto = ProgramarJornada(itinerario, etapas.Take(corte), itinerario.Inicio, hora, minutos);
            if (conflicto is null && dias == 2)
                conflicto = ProgramarJornada(itinerario, etapas.Skip(corte), itinerario.Fin, hora, minutos);
            if (conflicto is not null) continue;
            var advertencias = AnalizadorItinerario.Analizar(itinerario).Advertencias;
            if (advertencias.Count == 0) return;
            conflicto = string.Join(" ", advertencias.Select(a => a.Mensaje));
        }
        throw new ReglaNegocioException(conflicto ?? "Las actividades no caben en las jornadas seleccionadas.");
    }

    private static string? ProgramarJornada(Itinerario itinerario, IEnumerable<EtapaRecorrido> etapas, DateOnly fecha, TimeOnly hora, int minutos)
    {
        var cursor = ZonaYucatan.AUtc(fecha, hora);
        var limite = cursor.AddMinutes(minutos);
        Ubicacion? anterior = null;
        var primera = true;
        foreach (var etapa in etapas)
        {
            var recurso = etapa.Recurso;
            var ubicacion = AnalizadorItinerario.UbicacionDe(recurso);
            if (!primera)
            {
                if (anterior is null || ubicacion is null)
                    return $"Faltan coordenadas para estimar el traslado hacia «{recurso.Titulo}».";
                var km = CalculadoraTraslado.DistanciaKm(anterior.Latitud, anterior.Longitud, ubicacion.Latitud, ubicacion.Longitud);
                cursor = cursor.AddMinutes(CalculadoraTraslado.MinutosEstimados(km));
            }
            var inicio = cursor;
            DateTime fin;
            if (recurso.Evento is { } evento)
            {
                inicio = evento.Inicio;
                fin = evento.Fin;
            }
            else
            {
                if (etapa.DuracionSugeridaMin is not int duracion || duracion <= 0 || duracion > minutos)
                    return $"«{recurso.Titulo}» requiere una duración publicada que quepa en la jornada.";
                fin = inicio.AddMinutes(duracion);
            }
            if (inicio < cursor || fin <= inicio || fin > limite)
                return $"«{recurso.Titulo}» no cabe en la ventana del {fecha:dd/MM/yyyy}.";
            if (recurso.HorariosVisita.Count > 0 &&
                !recurso.HorariosVisita.Any(h => h.CubreMomento(ZonaYucatan.ALocal(inicio)) &&
                    h.CubreMomento(ZonaYucatan.ALocal(fin.AddTicks(-1)))))
                return $"«{recurso.Titulo}» queda fuera del horario de visita publicado.";
            itinerario.Actividades.Add(new ActividadItinerario
            {
                Itinerario = itinerario,
                IdRecurso = recurso.IdRecurso,
                Recurso = recurso,
                Orden = itinerario.Actividades.Count + 1,
                InicioPrevisto = inicio,
                FinPrevisto = fin
            });
            cursor = fin;
            anterior = ubicacion;
            primera = false;
        }
        return null;
    }

    private void ValidarComienzo(DateOnly inicio, TimeOnly? hora = null)
    {
        var ahora = reloj.AhoraUtc;
        var hoy = DateOnly.FromDateTime(ZonaYucatan.ALocal(ahora));
        if (inicio < hoy)
            throw new ReglaNegocioException("La fecha de inicio no puede ser anterior a hoy en Yucatán.");
        if (inicio == hoy && hora is TimeOnly horaLocal && ZonaYucatan.AUtc(inicio, horaLocal) < ahora)
            throw new ReglaNegocioException("La hora de inicio ya pasó en Yucatán.");
    }

    private static void ValidarHorarioEnViaje(Itinerario itinerario, DateTime? inicio, DateTime? fin)
    {
        ValidacionItinerario.ValidarHorario(inicio, fin);
        foreach (var instante in new[] { inicio, fin })
        {
            if (instante is not DateTime utc) continue;
            var fecha = DateOnly.FromDateTime(ZonaYucatan.ALocal(utc));
            if (fecha < itinerario.Inicio || fecha > itinerario.Fin)
                throw new ReglaNegocioException("El horario debe quedar dentro de las fechas del viaje.");
        }
    }

    /// <summary>Cambia nombre, fechas o presupuesto.</summary>
    public async Task<ItinerarioDetalleDto> ActualizarAsync(
        int idUsuario,
        int idItinerario,
        ActualizarItinerarioRequest req,
        CancellationToken ct = default)
    {
        var nombre = ValidacionItinerario.NormalizarNombre(req.Nombre);
        ValidacionItinerario.ValidarFechas(req.Inicio, req.Fin);
        ValidacionItinerario.ValidarPresupuesto(req.PresupuestoEstimado);

        var itinerario = await CargarCompletoAsync(idUsuario, idItinerario, ct, seguimiento: true);
        var cambianFechas = req.Inicio != itinerario.Inicio || req.Fin != itinerario.Fin;
        if (cambianFechas)
        {
            ValidarComienzo(req.Inicio);
            var fechas = new Itinerario { Inicio = req.Inicio, Fin = req.Fin };
            foreach (var actividad in itinerario.Actividades)
                ValidarHorarioEnViaje(fechas, actividad.InicioPrevisto, actividad.FinPrevisto);
        }
        itinerario.Nombre = nombre;
        itinerario.Inicio = req.Inicio;
        itinerario.Fin = req.Fin;
        itinerario.PresupuestoEstimado = req.PresupuestoEstimado;
        await db.SaveChangesAsync(ct);

        return ADetalle(itinerario);
    }

    /// <summary>Elimina el itinerario y sus actividades (son datos propios del viajero, RF09).</summary>
    public async Task EliminarAsync(int idUsuario, int idItinerario, CancellationToken ct = default)
    {
        var itinerario = await db.Itinerarios
            .Include(i => i.Actividades)
            .SingleOrDefaultAsync(i => i.IdItinerario == idItinerario && i.IdUsuario == idUsuario, ct)
            ?? throw new NoEncontradoException("Itinerario no encontrado.");

        foreach (var actividad in itinerario.Actividades.ToList())
            db.ActividadesItinerario.Remove(actividad);
        db.Itinerarios.Remove(itinerario);
        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Agrega un negocio, evento, lugar o ruta publicado al final del itinerario. Si es un evento y no se
    /// indican horas, se usan las del evento. Los conflictos no bloquean: se devuelven como advertencias.
    /// </summary>
    public async Task<ItinerarioDetalleDto> AgregarActividadAsync(
        int idUsuario,
        int idItinerario,
        AgregarActividadRequest req,
        CancellationToken ct = default)
    {
        var inicio = ValidacionItinerario.AUtc(req.InicioPrevisto);
        var fin = ValidacionItinerario.AUtc(req.FinPrevisto);
        var notas = ValidacionItinerario.NormalizarNotas(req.Notas);

        var itinerario = await CargarCompletoAsync(idUsuario, idItinerario, ct, seguimiento: true);
        if (itinerario.Actividades.Count >= ValidacionItinerario.ActividadesMaximas)
            throw new ReglaNegocioException(
                $"Un itinerario puede tener como máximo {ValidacionItinerario.ActividadesMaximas} actividades.");

        var recurso = await db.Recursos
            .Include(r => r.Categorias).ThenInclude(c => c.Categoria)
            .Include(r => r.HorariosVisita)
            .Include(r => r.Negocio!).ThenInclude(n => n.Ubicacion).ThenInclude(u => u.Localidad)
            .Include(r => r.Evento!).ThenInclude(e => e.Ubicacion).ThenInclude(u => u.Localidad)
            .Include(r => r.Lugar!).ThenInclude(l => l.Ubicacion).ThenInclude(u => u.Localidad)
            .SingleOrDefaultAsync(r => r.IdRecurso == req.IdRecurso, ct)
            ?? throw new NoEncontradoException("El contenido que quieres agregar no existe.");

        // Solo contenido validado y publicado entra a un itinerario (RF08, RF09)
        if (recurso.EstadoPublicacion != EstadoPublicacion.Publicado)
            throw new ReglaNegocioException("Solo se pueden agregar contenidos publicados.");

        if (recurso.Evento is not null && inicio is null && fin is null)
        {
            inicio = recurso.Evento.Inicio;
            fin = recurso.Evento.Fin;
        }
        ValidarHorarioEnViaje(itinerario, inicio, fin);

        var actividad = new ActividadItinerario
        {
            IdItinerario = itinerario.IdItinerario,
            Itinerario = itinerario,
            IdRecurso = recurso.IdRecurso,
            Recurso = recurso,
            Orden = itinerario.Actividades.Count == 0 ? 1 : itinerario.Actividades.Max(a => a.Orden) + 1,
            InicioPrevisto = inicio,
            FinPrevisto = fin,
            Notas = notas
        };
        itinerario.Actividades.Add(actividad);
        db.ActividadesItinerario.Add(actividad);
        await db.SaveChangesAsync(ct);

        return ADetalle(itinerario);
    }

    public async Task<ItinerarioDetalleDto> ActualizarActividadAsync(
        int idUsuario,
        int idItinerario,
        int idActividad,
        ActualizarActividadRequest req,
        CancellationToken ct = default)
    {
        var inicio = ValidacionItinerario.AUtc(req.InicioPrevisto);
        var fin = ValidacionItinerario.AUtc(req.FinPrevisto);
        var notas = ValidacionItinerario.NormalizarNotas(req.Notas);

        var itinerario = await CargarCompletoAsync(idUsuario, idItinerario, ct, seguimiento: true);
        var actividad = itinerario.Actividades.SingleOrDefault(a => a.IdActividad == idActividad)
            ?? throw new NoEncontradoException("Actividad no encontrada en este itinerario.");

        ValidarHorarioEnViaje(itinerario, inicio, fin);

        actividad.InicioPrevisto = inicio;
        actividad.FinPrevisto = fin;
        actividad.Notas = notas;
        await db.SaveChangesAsync(ct);

        return ADetalle(itinerario);
    }

    /// <summary>Quita una actividad. El orden de las demás se conserva (puede quedar con huecos).</summary>
    public async Task<ItinerarioDetalleDto> QuitarActividadAsync(
        int idUsuario,
        int idItinerario,
        int idActividad,
        CancellationToken ct = default)
    {
        var itinerario = await CargarCompletoAsync(idUsuario, idItinerario, ct, seguimiento: true);
        var actividad = itinerario.Actividades.SingleOrDefault(a => a.IdActividad == idActividad)
            ?? throw new NoEncontradoException("Actividad no encontrada en este itinerario.");

        itinerario.Actividades.Remove(actividad);
        db.ActividadesItinerario.Remove(actividad);
        await db.SaveChangesAsync(ct);

        return ADetalle(itinerario);
    }

    /// <summary>
    /// Cambia el orden de las actividades. La lista debe traer todas las actividades una sola vez.
    /// Como UNIQUE (id_itinerario, orden) no es diferible en PostgreSQL, primero se mueven a números
    /// libres por encima del máximo actual y después se asigna 1..n.
    /// </summary>
    public async Task<ItinerarioDetalleDto> ReordenarActividadesAsync(
        int idUsuario,
        int idItinerario,
        ReordenarActividadesRequest req,
        CancellationToken ct = default)
    {
        var itinerario = await CargarCompletoAsync(idUsuario, idItinerario, ct, seguimiento: true);
        var actuales = itinerario.Actividades.ToDictionary(a => a.IdActividad);
        var nuevoOrden = req.IdActividades ?? [];

        if (nuevoOrden.Count != actuales.Count ||
            nuevoOrden.Distinct().Count() != nuevoOrden.Count ||
            nuevoOrden.Any(id => !actuales.ContainsKey(id)))
            throw new ReglaNegocioException("La lista debe incluir cada actividad del itinerario exactamente una vez.");

        if (actuales.Count == 0)
            return ADetalle(itinerario);

        var maximo = actuales.Values.Max(a => a.Orden);
        for (var i = 0; i < nuevoOrden.Count; i++)
            actuales[nuevoOrden[i]].Orden = maximo + i + 1;
        await db.SaveChangesAsync(ct);

        for (var i = 0; i < nuevoOrden.Count; i++)
            actuales[nuevoOrden[i]].Orden = i + 1;
        await db.SaveChangesAsync(ct);

        return ADetalle(itinerario);
    }

    private async Task<Itinerario> CargarCompletoAsync(
        int idUsuario,
        int idItinerario,
        CancellationToken ct,
        bool seguimiento = false)
    {
        var consulta = db.Itinerarios
            .AsSplitQuery()
            .Include(i => i.Actividades).ThenInclude(a => a.Recurso).ThenInclude(r => r.Categorias).ThenInclude(c => c.Categoria)
            .Include(i => i.Actividades).ThenInclude(a => a.Recurso).ThenInclude(r => r.HorariosVisita)
            .Include(i => i.Actividades).ThenInclude(a => a.Recurso).ThenInclude(r => r.Negocio!).ThenInclude(n => n.Ubicacion).ThenInclude(u => u.Localidad)
            .Include(i => i.Actividades).ThenInclude(a => a.Recurso).ThenInclude(r => r.Evento!).ThenInclude(e => e.Ubicacion).ThenInclude(u => u.Localidad)
            .Include(i => i.Actividades).ThenInclude(a => a.Recurso).ThenInclude(r => r.Lugar!).ThenInclude(l => l.Ubicacion).ThenInclude(u => u.Localidad)
            .AsQueryable();

        if (!seguimiento)
            consulta = consulta.AsNoTracking();

        return await consulta.SingleOrDefaultAsync(i => i.IdItinerario == idItinerario && i.IdUsuario == idUsuario, ct)
            ?? throw new NoEncontradoException("Itinerario no encontrado.");
    }

    private static ItinerarioDetalleDto ADetalle(Itinerario i)
    {
        var (actividades, advertencias) = AnalizadorItinerario.Analizar(i);
        return new ItinerarioDetalleDto(
            i.IdItinerario,
            i.Nombre,
            i.Inicio,
            i.Fin,
            i.PresupuestoEstimado,
            i.FechaCreacion,
            actividades,
            advertencias);
    }
}
