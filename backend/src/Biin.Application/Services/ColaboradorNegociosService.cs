using System.Text.Json;
using Biin.Application.DTOs.Contenidos;
using Biin.Application.Interfaces;
using Biin.Application.Mappings;
using Biin.Application.Validators;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Biin.Application.Services;

/// <summary>
/// Gestión de negocios por colaboradores (restaurantes, hoteles y comercios locales)
/// y flujo de aprobación/rechazo del administrador con bitácora.
/// </summary>
public class ColaboradorNegociosService(
    IAppDbContext db,
    IReloj reloj,
    IBitacoraAdmin bitacora)
{
    private static readonly JsonSerializerOptions JsonOpciones = new(JsonSerializerDefaults.Web);

    public static DetallesGiroDto? ParsearDetallesGiro(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            return JsonSerializer.Deserialize<DetallesGiroDto>(json, JsonOpciones);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    public static string? SerializarDetallesGiro(DetallesGiroDto? detalles)
    {
        if (detalles is null) return null;
        return JsonSerializer.Serialize(detalles, JsonOpciones);
    }

    public async Task<IReadOnlyList<NegocioColaboradorDto>> ListarAsignadosAsync(
        int idUsuario,
        bool esAdmin,
        CancellationToken ct = default)
    {
        List<int> idsAsignados = await db.ColaboradorNegocios
            .AsNoTracking()
            .Where(cn => cn.IdUsuario == idUsuario)
            .Select(cn => cn.IdNegocio)
            .ToListAsync(ct);

        var consulta = ConsultaBase();
        if (!esAdmin || idsAsignados.Count > 0)
        {
            if (idsAsignados.Count == 0) return [];
            consulta = consulta.Where(n => idsAsignados.Contains(n.IdRecurso));
        }

        var negocios = await consulta
            .OrderBy(n => n.Recurso.Titulo)
            .ToListAsync(ct);

        return negocios.Select(MapearColaborador).ToList();
    }

    public async Task<NegocioColaboradorDto> ActualizarAsync(
        int idUsuario,
        bool esAdmin,
        int idNegocio,
        ActualizarNegocioColaboradorRequest req,
        CancellationToken ct = default)
    {
        var negocio = await CargarConSeguimientoAsync(idNegocio, ct);
        await AsegurarAutorizadoAsync(idUsuario, esAdmin, idNegocio, ct);

        var titulo = ValidacionContenido.NormalizarTitulo(req.Titulo);
        var descripcion = ValidacionContenido.NormalizarTextoOpcional(req.Descripcion, ValidacionContenido.DescripcionMax, "La descripción");
        var telefono = ValidacionContenido.NormalizarTextoOpcional(req.Telefono, 20, "El teléfono");

        if (req.PrecioMinimoAprox is < 0 || req.PrecioMaximoAprox is < 0)
            throw new ReglaNegocioException("Los precios aproximados no pueden ser negativos.");
        if (req.PrecioMinimoAprox.HasValue && req.PrecioMaximoAprox.HasValue &&
            req.PrecioMinimoAprox.Value > req.PrecioMaximoAprox.Value)
            throw new ReglaNegocioException("El precio mínimo no puede ser mayor al máximo.");

        if (req.DetallesGiro?.TarifaNocheDesde is < 0 || req.DetallesGiro?.TarifaNocheHasta is < 0)
            throw new ReglaNegocioException("Las tarifas por noche no pueden ser negativas.");
        if (req.DetallesGiro?.TarifaNocheDesde is not null && req.DetallesGiro?.TarifaNocheHasta is not null &&
            req.DetallesGiro.TarifaNocheDesde > req.DetallesGiro.TarifaNocheHasta)
            throw new ReglaNegocioException("La tarifa por noche mínima no puede ser mayor a la máxima.");

        negocio.Recurso.Titulo = titulo;
        negocio.Recurso.Descripcion = descripcion;
        negocio.Telefono = telefono;
        negocio.PrecioMinimoAprox = req.PrecioMinimoAprox;
        negocio.PrecioMaximoAprox = req.PrecioMaximoAprox;
        negocio.DetallesGiro = SerializarDetallesGiro(req.DetallesGiro);
        negocio.EstadoRevision = EstadoRevisionNegocio.Pendiente;
        negocio.MotivoRechazo = null;
        negocio.Recurso.ActualizadoEn = reloj.AhoraUtc;

        if (req.Horarios is not null)
        {
            ValidacionHorariosNegocio.Validar(req.Horarios);
            foreach (var h in negocio.Recurso.HorariosVisita.ToList())
            {
                negocio.Recurso.HorariosVisita.Remove(h);
                db.HorariosVisita.Remove(h);
            }

            foreach (var h in req.Horarios)
            {
                if (h.DiaSemana is < 0 or > 6)
                    throw new ReglaNegocioException("El día de la semana debe estar entre 0 y 6.");


                var nuevo = new HorarioVisita
                {
                    IdRecurso = negocio.IdRecurso,
                    Recurso = negocio.Recurso,
                    DiaSemana = h.DiaSemana,
                    HoraApertura = h.HoraApertura,
                    HoraCierre = h.HoraCierre
                };
                negocio.Recurso.HorariosVisita.Add(nuevo);
                db.HorariosVisita.Add(nuevo);
            }
        }

        bitacora.Registrar(
            idUsuario,
            AccionesBitacora.Editar,
            "negocios",
            idNegocio.ToString(),
            new { origen = "colaborador", estadoRevision = "pendiente", titulo });

        await db.SaveChangesAsync(ct);
        return MapearColaborador(negocio);
    }

    public async Task<NegocioColaboradorDto> CambiarEstadoDiaAsync(
        int idUsuario,
        bool esAdmin,
        int idNegocio,
        bool abiertoHoy,
        CancellationToken ct = default)
    {
        var negocio = await CargarConSeguimientoAsync(idNegocio, ct);
        await AsegurarAutorizadoAsync(idUsuario, esAdmin, idNegocio, ct);

        negocio.AbiertoHoy = abiertoHoy;
        negocio.Recurso.ActualizadoEn = reloj.AhoraUtc;

        bitacora.Registrar(
            idUsuario,
            AccionesBitacora.Editar,
            "negocios",
            idNegocio.ToString(),
            new { origen = "colaborador", abiertoHoy });

        await db.SaveChangesAsync(ct);
        return MapearColaborador(negocio);
    }

    public async Task<IReadOnlyList<NegocioPendienteRevisionDto>> ListarPendientesRevisionAsync(
        CancellationToken ct = default)
    {
        var pendientes = await ConsultaBase()
            .Where(n => n.EstadoRevision == EstadoRevisionNegocio.Pendiente)
            .OrderByDescending(n => n.Recurso.ActualizadoEn)
            .ToListAsync(ct);

        return pendientes.Select(n => new NegocioPendienteRevisionDto(
            n.IdRecurso,
            n.Recurso.Titulo,
            n.Recurso.Descripcion,
            n.Ubicacion.Localidad.Nombre,
            n.Recurso.EstadoPublicacion,
            n.EstadoRevision,
            n.MotivoRechazo,
            n.AbiertoHoy,
            ContenidosMapeo.NombresCategorias(n.Recurso),
            ParsearDetallesGiro(n.DetallesGiro),
            n.Recurso.ActualizadoEn,
            ContenidosMapeo.AbiertoAhora(n, ZonaYucatan.ALocal(reloj.AhoraUtc)),
            ContenidosMapeo.FotoPrincipal(n.Recurso),
            n.Recurso.Fotografias.Count,
            ContenidosMapeo.Horarios(n.Recurso))).ToList();
    }

    public async Task<NegocioColaboradorDto> AprobarNegocioAsync(
        int idAdmin,
        int idNegocio,
        CancellationToken ct = default)
    {
        var negocio = await CargarConSeguimientoAsync(idNegocio, ct);
        negocio.EstadoRevision = EstadoRevisionNegocio.Aprobado;
        negocio.MotivoRechazo = null;
        negocio.Recurso.EstadoPublicacion = EstadoPublicacion.Publicado;
        negocio.Recurso.IdRevisor = idAdmin;
        negocio.Recurso.FechaRevision = reloj.AhoraUtc;
        negocio.Recurso.ActualizadoEn = reloj.AhoraUtc;

        bitacora.Registrar(
            idAdmin,
            AccionesBitacora.Publicar,
            "negocios",
            idNegocio.ToString(),
            new { estadoRevision = "aprobado", titulo = negocio.Recurso.Titulo });

        await db.SaveChangesAsync(ct);
        return MapearColaborador(negocio);
    }

    public async Task<NegocioColaboradorDto> RechazarNegocioAsync(
        int idAdmin,
        int idNegocio,
        string? motivo,
        CancellationToken ct = default)
    {
        var negocio = await CargarConSeguimientoAsync(idNegocio, ct);
        var motivoLimpio = string.IsNullOrWhiteSpace(motivo)
            ? "Los cambios requieren ajustes antes de publicarse."
            : motivo.Trim();
        if (motivoLimpio.Length > 500)
            throw new ReglaNegocioException("El motivo de rechazo no puede pasar de 500 caracteres.");

        negocio.EstadoRevision = EstadoRevisionNegocio.Rechazado;
        negocio.MotivoRechazo = motivoLimpio;
        negocio.Recurso.IdRevisor = idAdmin;
        negocio.Recurso.FechaRevision = reloj.AhoraUtc;
        negocio.Recurso.ActualizadoEn = reloj.AhoraUtc;

        bitacora.Registrar(
            idAdmin,
            AccionesBitacora.Editar,
            "negocios",
            idNegocio.ToString(),
            new { estadoRevision = "rechazado", motivo = motivoLimpio });

        await db.SaveChangesAsync(ct);
        return MapearColaborador(negocio);
    }

    private async Task AsegurarAutorizadoAsync(int idUsuario, bool esAdmin, int idNegocio, CancellationToken ct)
    {
        if (esAdmin) return;
        var asignado = await db.ColaboradorNegocios
            .AsNoTracking()
            .AnyAsync(cn => cn.IdUsuario == idUsuario && cn.IdNegocio == idNegocio, ct);
        if (!asignado)
            throw new AccesoDenegadoException("No tienes permiso para gestionar este negocio.");
    }

    private IQueryable<Negocio> ConsultaBase() =>
        db.Negocios
            .AsNoTracking()
            .AsSplitQuery()
            .Include(n => n.Recurso).ThenInclude(r => r.Categorias).ThenInclude(rc => rc.Categoria)
            .Include(n => n.Recurso).ThenInclude(r => r.Fotografias)
            .Include(n => n.Recurso).ThenInclude(r => r.HorariosVisita)
            .Include(n => n.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(l => l.Municipio);

    private async Task<Negocio> CargarConSeguimientoAsync(int idNegocio, CancellationToken ct)
    {
        if (idNegocio <= 0)
            throw new ReglaNegocioException("El identificador del negocio debe ser mayor a cero.");

        return await db.Negocios
            .AsSplitQuery()
            .Include(n => n.Recurso).ThenInclude(r => r.Categorias).ThenInclude(rc => rc.Categoria)
            .Include(n => n.Recurso).ThenInclude(r => r.Fotografias)
            .Include(n => n.Recurso).ThenInclude(r => r.HorariosVisita)
            .Include(n => n.Ubicacion).ThenInclude(u => u.Localidad).ThenInclude(l => l.Municipio)
            .SingleOrDefaultAsync(n => n.IdRecurso == idNegocio, ct)
            ?? throw new NoEncontradoException("Negocio no encontrado.");
    }

    private NegocioColaboradorDto MapearColaborador(Negocio n) => new(
        n.IdRecurso,
        n.Recurso.Titulo,
        n.Recurso.Descripcion,
        n.Telefono,
        n.PrecioMinimoAprox,
        n.PrecioMaximoAprox,
        n.Recurso.EstadoPublicacion,
        n.EstadoRevision,
        n.MotivoRechazo,
        n.AbiertoHoy,
        ParsearDetallesGiro(n.DetallesGiro),
        ContenidosMapeo.AUbicacionDto(n.Ubicacion),
        ContenidosMapeo.Categorias(n.Recurso),
        ContenidosMapeo.Fotografias(n.Recurso),
        ContenidosMapeo.Horarios(n.Recurso),
        n.Recurso.ActualizadoEn,
        ContenidosMapeo.AbiertoAhora(n, ZonaYucatan.ALocal(reloj.AhoraUtc)));
}
