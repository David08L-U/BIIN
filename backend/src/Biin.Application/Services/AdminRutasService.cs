using Biin.Application.Consultas;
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
/// Administración de rutas de transporte intermunicipal: alta, edición, paradas ordenadas,
/// trazo del mapa, horarios de salida, publicación y archivo con bitácora (RF12, CU-12).
/// </summary>
public class AdminRutasService(IAppDbContext db, IReloj reloj, IBitacoraAdmin bitacora)
{
    public async Task<PaginaResultado<RutaAdminResumenDto>> ListarAsync(
        FiltroRutasAdminRequest filtro,
        CancellationToken ct = default)
    {
        var (pagina, tamano) = Paginacion.Normalizar(filtro.Pagina, filtro.Tamano);
        var consulta = db.Rutas
            .AsNoTracking()
            .Include(r => r.Recurso)
            .Include(r => r.Paradas)
            .Include(r => r.Puntos)
            .Include(r => r.Horarios)
            .AsQueryable();

        if (filtro.Estado.HasValue)
            consulta = consulta.Where(r => r.Recurso.EstadoPublicacion == filtro.Estado.Value);

        if (filtro.Activa.HasValue)
            consulta = consulta.Where(r => r.Activa == filtro.Activa.Value);

        var texto = FuncionesBd.NormalizarTexto(filtro.Busqueda?.Trim());
        if (texto.Length > 0)
            consulta = consulta.Where(r =>
                FuncionesBd.Normalizar(r.Recurso.Titulo).Contains(texto) ||
                FuncionesBd.Normalizar(r.Codigo).Contains(texto));

        var total = await consulta.CountAsync(ct);
        var filas = await consulta
            .OrderBy(r => r.Codigo)
            .ThenBy(r => r.IdRecurso)
            .Skip(Paginacion.Saltar(pagina, tamano))
            .Take(tamano)
            .ToListAsync(ct);

        var items = filas.Select(r => new RutaAdminResumenDto(
            r.IdRecurso,
            r.Codigo,
            r.Recurso.Titulo,
            r.Recurso.Descripcion,
            r.Recurso.EstadoPublicacion,
            r.Activa,
            r.Paradas.Count,
            r.Puntos.Count,
            r.Horarios.Count,
            r.Recurso.ActualizadoEn)).ToList();

        return new PaginaResultado<RutaAdminResumenDto>(items, total, pagina, tamano);
    }

    public async Task<RutaAdminDetalleDto> ObtenerAsync(int idRuta, CancellationToken ct = default)
    {
        var ruta = await CargarAsync(idRuta, ct, seguimiento: false);
        return ADetalle(ruta);
    }

    public async Task<RutaAdminDetalleDto> CrearAsync(
        int idAdmin,
        GuardarRutaRequest req,
        CancellationToken ct = default)
    {
        var titulo = ValidacionContenido.NormalizarTitulo(req.Titulo);
        var descripcion = ValidacionContenido.NormalizarTextoOpcional(req.Descripcion, ValidacionContenido.DescripcionMax, "La descripción");
        var codigo = NormalizarCodigo(req.Codigo);

        var codigoLower = codigo.ToLowerInvariant();
        if (await db.Rutas.AnyAsync(r => r.Codigo.ToLower() == codigoLower, ct))
            throw new ConflictoException($"Ya existe una ruta con el código «{codigo}».");

        var recurso = new Recurso
        {
            Tipo = TipoRecurso.Ruta,
            Titulo = titulo,
            Descripcion = descripcion,
            EstadoPublicacion = EstadoPublicacion.Pendiente,
            IdCreador = idAdmin,
            ActualizadoEn = reloj.AhoraUtc
        };
        db.Recursos.Add(recurso);
        await db.SaveChangesAsync(ct);

        var ruta = new Ruta
        {
            IdRecurso = recurso.IdRecurso,
            Recurso = recurso,
            Codigo = codigo,
            Activa = req.Activa
        };
        recurso.Ruta = ruta;
        db.Rutas.Add(ruta);

        bitacora.Registrar(idAdmin, AccionesBitacora.Crear, "rutas", ruta.IdRecurso.ToString(),
            new { codigo, titulo, activa = req.Activa });
        await db.SaveChangesAsync(ct);

        return ADetalle(ruta);
    }

    public async Task<RutaAdminDetalleDto> ActualizarAsync(
        int idAdmin,
        int idRuta,
        GuardarRutaRequest req,
        CancellationToken ct = default)
    {
        var titulo = ValidacionContenido.NormalizarTitulo(req.Titulo);
        var descripcion = ValidacionContenido.NormalizarTextoOpcional(req.Descripcion, ValidacionContenido.DescripcionMax, "La descripción");
        var codigo = NormalizarCodigo(req.Codigo);

        var ruta = await CargarAsync(idRuta, ct, seguimiento: true);
        var codigoLower = codigo.ToLowerInvariant();
        if (await db.Rutas.AnyAsync(r => r.IdRecurso != idRuta && r.Codigo.ToLower() == codigoLower, ct))
            throw new ConflictoException($"Ya existe otra ruta con el código «{codigo}».");

        ruta.Codigo = codigo;
        ruta.Activa = req.Activa;
        ruta.Recurso.Titulo = titulo;
        ruta.Recurso.Descripcion = descripcion;
        ruta.Recurso.ActualizadoEn = reloj.AhoraUtc;

        bitacora.Registrar(idAdmin, AccionesBitacora.Editar, "rutas", idRuta.ToString(),
            new { codigo, titulo, activa = req.Activa });
        await db.SaveChangesAsync(ct);

        return ADetalle(ruta);
    }

    public async Task<RutaAdminDetalleDto> ReemplazarParadasAsync(
        int idAdmin,
        int idRuta,
        ReemplazarParadasRutaRequest req,
        CancellationToken ct = default)
    {
        var paradas = req.Paradas ?? [];
        if (paradas.Count < 2)
            throw new ReglaNegocioException("Una ruta debe tener al menos 2 paradas ordenadas.");
        if (paradas.Count > 50)
            throw new ReglaNegocioException("Una ruta puede tener como máximo 50 paradas.");
        if (paradas.Any(p => !p.PermiteAbordar && !p.PermiteDescender))
            throw new ReglaNegocioException("Cada parada debe permitir abordar, descender o ambos.");
        if (!paradas.Any(p => p.PermiteAbordar) || !paradas.Any(p => p.PermiteDescender))
            throw new ReglaNegocioException("La ruta debe tener al menos una parada para abordar y una para descender.");

        var idsUbicacion = paradas.Select(p => p.IdUbicacion).Distinct().ToList();
        var ubicaciones = await db.Ubicaciones
            .Include(u => u.Localidad).ThenInclude(l => l.Municipio)
            .Where(u => idsUbicacion.Contains(u.IdUbicacion))
            .ToDictionaryAsync(u => u.IdUbicacion, ct);

        if (ubicaciones.Count != idsUbicacion.Count)
            throw new NoEncontradoException("Una o más ubicaciones seleccionadas para las paradas no existen.");

        var ruta = await CargarAsync(idRuta, ct, seguimiento: true);

        // Protege las FK compuestas de tarifas (id_ruta, orden_origen/orden_destino)
        var maxOrdenEnTarifas = await db.Tarifas
            .Where(t => t.IdRuta == idRuta)
            .Select(t => (int?)t.OrdenDestino)
            .MaxAsync(ct);
        if (maxOrdenEnTarifas.HasValue && maxOrdenEnTarifas.Value > paradas.Count)
            throw new ConflictoException(
                $"No se pueden dejar menos de {maxOrdenEnTarifas.Value} paradas porque existen tarifas registradas hasta la parada {maxOrdenEnTarifas.Value}.");

        var existentesPorOrden = ruta.Paradas.ToDictionary(p => p.Orden);

        // Eliminar sobrantes si disminuyó el número de paradas
        foreach (var sobrante in ruta.Paradas.Where(p => p.Orden > paradas.Count).ToList())
        {
            ruta.Paradas.Remove(sobrante);
            db.RutaParadas.Remove(sobrante);
        }

        // Actualizar en su sitio las órdenes existentes e insertar las nuevas
        for (var i = 0; i < paradas.Count; i++)
        {
            var orden = i + 1;
            var entrada = paradas[i];
            var ub = ubicaciones[entrada.IdUbicacion];
            if (existentesPorOrden.TryGetValue(orden, out var actual))
            {
                actual.IdUbicacion = ub.IdUbicacion;
                actual.Ubicacion = ub;
                actual.PermiteAbordar = entrada.PermiteAbordar;
                actual.PermiteDescender = entrada.PermiteDescender;
            }
            else
            {
                var nueva = new RutaParada
                {
                    IdRuta = idRuta,
                    Ruta = ruta,
                    Orden = orden,
                    IdUbicacion = ub.IdUbicacion,
                    Ubicacion = ub,
                    PermiteAbordar = entrada.PermiteAbordar,
                    PermiteDescender = entrada.PermiteDescender
                };
                ruta.Paradas.Add(nueva);
                db.RutaParadas.Add(nueva);
            }
        }

        ruta.Recurso.ActualizadoEn = reloj.AhoraUtc;
        bitacora.Registrar(idAdmin, AccionesBitacora.Editar, "ruta_parada", idRuta.ToString(),
            new { totalParadas = paradas.Count });
        await db.SaveChangesAsync(ct);

        return ADetalle(ruta);
    }

    public async Task<RutaAdminDetalleDto> ReemplazarPuntosAsync(
        int idAdmin,
        int idRuta,
        ReemplazarPuntosRutaRequest req,
        CancellationToken ct = default)
    {
        var puntos = req.Puntos ?? [];
        if (puntos.Count > 500)
            throw new ReglaNegocioException("El trazo de una ruta puede tener como máximo 500 puntos.");

        var validados = puntos
            .Select(p => ValidacionGeografia.ValidarEnYucatan(p.Latitud, p.Longitud))
            .ToList();

        var ruta = await CargarAsync(idRuta, ct, seguimiento: true);
        foreach (var anterior in ruta.Puntos.ToList())
        {
            ruta.Puntos.Remove(anterior);
            db.PuntosRecorrido.Remove(anterior);
        }
        await db.SaveChangesAsync(ct);

        for (var i = 0; i < validados.Count; i++)
        {
            var nuevo = new PuntoRecorrido
            {
                IdRuta = idRuta,
                Ruta = ruta,
                Orden = i + 1,
                Latitud = validados[i].Latitud,
                Longitud = validados[i].Longitud
            };
            ruta.Puntos.Add(nuevo);
            db.PuntosRecorrido.Add(nuevo);
        }

        ruta.Recurso.ActualizadoEn = reloj.AhoraUtc;
        bitacora.Registrar(idAdmin, AccionesBitacora.Editar, "puntos_recorrido", idRuta.ToString(),
            new { totalPuntos = validados.Count });
        await db.SaveChangesAsync(ct);

        return ADetalle(ruta);
    }

    public async Task<RutaAdminDetalleDto> ReemplazarHorariosAsync(
        int idAdmin,
        int idRuta,
        ReemplazarHorariosRutaRequest req,
        CancellationToken ct = default)
    {
        var horarios = req.Horarios ?? [];
        if (horarios.Count > 200)
            throw new ReglaNegocioException("Una ruta puede tener como máximo 200 horarios de salida.");

        foreach (var h in horarios)
        {
            if (h.DiaSemana is < 0 or > 6)
                throw new ReglaNegocioException("El día de la semana debe estar entre 0 (domingo) y 6 (sábado).");
            if (h.VigenteHasta.HasValue && h.VigenteHasta.Value < h.VigenteDesde)
                throw new ReglaNegocioException("La fecha de fin de vigencia no puede ser anterior al inicio.");
        }

        var ruta = await CargarAsync(idRuta, ct, seguimiento: true);
        foreach (var anterior in ruta.Horarios.ToList())
        {
            ruta.Horarios.Remove(anterior);
            db.HorariosRuta.Remove(anterior);
        }

        foreach (var h in horarios.OrderBy(x => x.DiaSemana).ThenBy(x => x.HoraSalida))
        {
            var nuevo = new HorarioRuta
            {
                IdRuta = idRuta,
                Ruta = ruta,
                DiaSemana = h.DiaSemana,
                HoraSalida = h.HoraSalida,
                VigenteDesde = h.VigenteDesde,
                VigenteHasta = h.VigenteHasta
            };
            ruta.Horarios.Add(nuevo);
            db.HorariosRuta.Add(nuevo);
        }

        ruta.Recurso.ActualizadoEn = reloj.AhoraUtc;
        bitacora.Registrar(idAdmin, AccionesBitacora.Editar, "horarios_ruta", idRuta.ToString(),
            new { totalHorarios = horarios.Count });
        await db.SaveChangesAsync(ct);

        return ADetalle(ruta);
    }

    public async Task<RutaAdminDetalleDto> PublicarAsync(int idAdmin, int idRuta, CancellationToken ct = default)
    {
        var ruta = await CargarAsync(idRuta, ct, seguimiento: true);
        if (ruta.Paradas.Count < 2)
            throw new ReglaNegocioException("No se puede publicar una ruta con menos de 2 paradas registradas.");

        if (ruta.Recurso.EstadoPublicacion != EstadoPublicacion.Publicado)
        {
            ruta.Recurso.EstadoPublicacion = EstadoPublicacion.Publicado;
            ruta.Recurso.IdRevisor = idAdmin;
            ruta.Recurso.FechaRevision = reloj.AhoraUtc;
            ruta.Recurso.ActualizadoEn = reloj.AhoraUtc;
            bitacora.Registrar(idAdmin, AccionesBitacora.Publicar, "rutas", idRuta.ToString(),
                new { codigo = ruta.Codigo });
            await db.SaveChangesAsync(ct);
        }

        return ADetalle(ruta);
    }

    public async Task<RutaAdminDetalleDto> ArchivarAsync(int idAdmin, int idRuta, CancellationToken ct = default)
    {
        var ruta = await CargarAsync(idRuta, ct, seguimiento: true);
        if (ruta.Recurso.EstadoPublicacion != EstadoPublicacion.Archivado || ruta.Activa)
        {
            ruta.Recurso.EstadoPublicacion = EstadoPublicacion.Archivado;
            ruta.Activa = false;
            ruta.Recurso.IdRevisor = idAdmin;
            ruta.Recurso.FechaRevision = reloj.AhoraUtc;
            ruta.Recurso.ActualizadoEn = reloj.AhoraUtc;
            bitacora.Registrar(idAdmin, AccionesBitacora.Archivar, "rutas", idRuta.ToString(),
                new { codigo = ruta.Codigo });
            await db.SaveChangesAsync(ct);
        }

        return ADetalle(ruta);
    }

    private async Task<Ruta> CargarAsync(int idRuta, CancellationToken ct, bool seguimiento)
    {
        if (idRuta <= 0)
            throw new ReglaNegocioException("El identificador de la ruta debe ser mayor a cero.");

        var consulta = db.Rutas
            .Include(r => r.Recurso)
            .Include(r => r.Paradas).ThenInclude(p => p.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(l => l.Municipio)
            .Include(r => r.Puntos)
            .Include(r => r.Horarios)
            .AsQueryable();

        if (!seguimiento)
            consulta = consulta.AsNoTracking();

        return await consulta.SingleOrDefaultAsync(r => r.IdRecurso == idRuta, ct)
            ?? throw new NoEncontradoException("Ruta no encontrada.");
    }

    private static string NormalizarCodigo(string codigo)
    {
        var limpio = (codigo ?? string.Empty).Trim().ToUpperInvariant();
        if (limpio.Length is < 2 or > 30)
            throw new ReglaNegocioException("El código de ruta debe tener entre 2 y 30 caracteres.");
        return limpio;
    }

    private static RutaAdminDetalleDto ADetalle(Ruta r) => new(
        r.IdRecurso,
        r.Codigo,
        r.Recurso.Titulo,
        r.Recurso.Descripcion,
        r.Recurso.EstadoPublicacion,
        r.Activa,
        r.Recurso.ActualizadoEn,
        r.Paradas.OrderBy(p => p.Orden).Select(p => new ParadaAdminDto(
            p.Orden,
            p.IdUbicacion,
            p.Ubicacion.Localidad.Nombre,
            p.Ubicacion.Localidad.Municipio.Nombre,
            p.Ubicacion.DireccionReferencia,
            p.Ubicacion.Latitud,
            p.Ubicacion.Longitud,
            p.PermiteAbordar,
            p.PermiteDescender)).ToList(),
        r.Puntos.OrderBy(p => p.Orden).Select(p => new PuntoAdminDto(p.Orden, p.Latitud, p.Longitud)).ToList(),
        r.Horarios.OrderBy(h => h.DiaSemana).ThenBy(h => h.HoraSalida)
            .Select(h => new HorarioRutaAdminDto(h.IdHorario, h.DiaSemana, h.HoraSalida, h.VigenteDesde, h.VigenteHasta)).ToList());
}
