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
/// Gestión de negocios por colaboradores (restaurantes y comercios locales)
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

    public async Task<NegocioColaboradorDto> ObtenerDetalleAdminAsync(
        int idNegocio,
        CancellationToken ct = default)
    {
        if (idNegocio <= 0)
            throw new ReglaNegocioException("El identificador del negocio debe ser mayor a cero.");

        var negocio = await ConsultaBase()
            .SingleOrDefaultAsync(n => n.IdRecurso == idNegocio, ct)
            ?? throw new NoEncontradoException("Negocio no encontrado.");

        var actividades = await CargarActividadAsync([negocio.IdRecurso], ct);
        return MapearColaborador(negocio, actividades.GetValueOrDefault(negocio.IdRecurso));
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

        var actividades = await CargarActividadAsync(negocios.Select(n => n.IdRecurso).ToList(), ct);
        return negocios.Select(n => MapearColaborador(n, actividades.GetValueOrDefault(n.IdRecurso))).ToList();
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

        var (titulo, descripcion, telefono) = ValidarDatos(req);
        negocio.Recurso.Titulo = titulo;
        negocio.Recurso.Descripcion = descripcion;
        negocio.Telefono = telefono;
        negocio.PrecioMinimoAprox = req.PrecioMinimoAprox;
        negocio.PrecioMaximoAprox = req.PrecioMaximoAprox;
        negocio.DetallesGiro = SerializarDetallesGiro(req.DetallesGiro);
        if (req.DireccionReferencia is not null)
        {
            negocio.Ubicacion.DireccionReferencia = ValidacionContenido.NormalizarTextoOpcional(
                req.DireccionReferencia, 250, "La dirección de referencia");
        }
        negocio.EstadoRevision = EstadoRevisionNegocio.Pendiente;
        negocio.MotivoRechazo = null;
        negocio.Recurso.ActualizadoEn = reloj.AhoraUtc;

        if (req.Horarios is not null)
        {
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
        var actividades = await CargarActividadAsync([negocio.IdRecurso], ct);
        return MapearColaborador(negocio, actividades.GetValueOrDefault(negocio.IdRecurso));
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
        var actividades = await CargarActividadAsync([negocio.IdRecurso], ct);
        return MapearColaborador(negocio, actividades.GetValueOrDefault(negocio.IdRecurso));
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

    private static (string Titulo, string? Descripcion, string? Telefono) ValidarDatos(ActualizarNegocioColaboradorRequest req)
    {
        var titulo = ValidacionContenido.NormalizarTitulo(req.Titulo);
        var descripcion = ValidacionContenido.NormalizarTextoOpcional(req.Descripcion, ValidacionContenido.DescripcionMax, "La descripción");
        var telefono = ValidacionContenido.NormalizarTextoOpcional(req.Telefono, 20, "El teléfono");

        if (req.PrecioMinimoAprox is < 0 || req.PrecioMaximoAprox is < 0)
            throw new ReglaNegocioException("Los precios aproximados no pueden ser negativos.");
        if (req.PrecioMinimoAprox.HasValue && req.PrecioMaximoAprox.HasValue &&
            req.PrecioMinimoAprox.Value > req.PrecioMaximoAprox.Value)
            throw new ReglaNegocioException("El precio mínimo no puede ser mayor al máximo.");

        if (req.Horarios is not null) ValidacionHorariosNegocio.Validar(req.Horarios);
        return (titulo, descripcion, telefono);
    }

    /// <summary>Crea una ficha pendiente y la asigna a su colaborador sin conceder permisos de publicación.</summary>
    public async Task<NegocioColaboradorDto> CrearAsync(int idUsuario, CrearNegocioColaboradorRequest req, CancellationToken ct = default)
    {
        var usuario = await db.Usuarios.Include(u => u.Roles).ThenInclude(ur => ur.Rol)
            .SingleOrDefaultAsync(u => u.IdUsuario == idUsuario && u.Activo, ct)
            ?? throw new NoAutenticadoException("Usuario no encontrado.");
        if (!usuario.Roles.Any(ur => ur.Rol.Nombre == Roles.Colaborador || ur.Rol.Nombre == Roles.Administrador))
            throw new AccesoDenegadoException("Solo colaboradores y administradores pueden crear negocios.");
        var datos = new ActualizarNegocioColaboradorRequest(req.Titulo, req.Descripcion, req.Telefono,
            req.PrecioMinimoAprox, req.PrecioMaximoAprox, req.DetallesGiro, req.Horarios);
        var (titulo, descripcion, telefono) = ValidarDatos(datos);
        var localidad = await db.Localidades.Include(l => l.Municipio).SingleOrDefaultAsync(l => l.IdLocalidad == req.IdLocalidad, ct)
            ?? throw new ReglaNegocioException("Selecciona una localidad válida.");
        var idsCategorias = (req.IdCategorias ?? []).Distinct().ToList();
        var categorias = await db.Categorias.Where(c => idsCategorias.Contains(c.IdCategoria)).ToListAsync(ct);
        if (idsCategorias.Count == 0 || categorias.Count != idsCategorias.Count)
            throw new ReglaNegocioException("Selecciona al menos una categoría válida.");
        if (categorias.Any(c => CatalogosService.EsCategoriaHospedajeDescartada(c.Nombre)))
            throw new ReglaNegocioException("Las categorías de hoteles y hospedaje ya no están disponibles en BIIN.");
        if (req.Latitud.HasValue != req.Longitud.HasValue)
            throw new ReglaNegocioException("Captura tanto latitud como longitud, o deja ambas vacías.");
        var referencia = ValidacionContenido.NormalizarTextoOpcional(req.DireccionReferencia, 250, "La dirección de referencia");
        var baseLocalidad = req.Latitud.HasValue ? null : await db.Ubicaciones.AsNoTracking()
            .Where(u => u.IdLocalidad == req.IdLocalidad).OrderBy(u => u.IdUbicacion).FirstOrDefaultAsync(ct);
        if (!req.Latitud.HasValue && baseLocalidad is null)
            throw new ReglaNegocioException("Esta localidad aún no tiene coordenadas registradas. Captura las coordenadas del negocio.");
        var (latitud, longitud) = ValidacionGeografia.ValidarEnYucatan(
            req.Latitud ?? baseLocalidad!.Latitud, req.Longitud ?? baseLocalidad!.Longitud);
        var ubicacion = new Ubicacion { Localidad = localidad, IdLocalidad = localidad.IdLocalidad,
            DireccionReferencia = referencia, Latitud = latitud, Longitud = longitud };
        var recurso = new Recurso { Tipo = TipoRecurso.Negocio, Titulo = titulo, Descripcion = descripcion,
            IdCreador = idUsuario, Creador = usuario, EstadoPublicacion = EstadoPublicacion.Pendiente, ActualizadoEn = reloj.AhoraUtc };
        foreach (var categoria in categorias)
            recurso.Categorias.Add(new RecursoCategoria { Recurso = recurso, Categoria = categoria, IdCategoria = categoria.IdCategoria });
        foreach (var h in req.Horarios ?? [])
            recurso.HorariosVisita.Add(new HorarioVisita { Recurso = recurso, DiaSemana = h.DiaSemana, HoraApertura = h.HoraApertura, HoraCierre = h.HoraCierre });
        var negocio = new Negocio { Recurso = recurso, Ubicacion = ubicacion, Telefono = telefono,
            PrecioMinimoAprox = req.PrecioMinimoAprox, PrecioMaximoAprox = req.PrecioMaximoAprox,
            DetallesGiro = SerializarDetallesGiro(req.DetallesGiro), EstadoRevision = EstadoRevisionNegocio.Pendiente, AbiertoHoy = true };
        recurso.Negocio = negocio;
        var asignacion = new ColaboradorNegocio { Usuario = usuario, IdUsuario = idUsuario, Negocio = negocio, CreadoEn = reloj.AhoraUtc };
        negocio.Colaboradores.Add(asignacion);
        db.Ubicaciones.Add(ubicacion);
        db.Recursos.Add(recurso);
        db.Negocios.Add(negocio);
        db.ColaboradorNegocios.Add(asignacion);
        await db.SaveChangesAsync(ct);
        bitacora.Registrar(idUsuario, AccionesBitacora.Crear, "negocios", recurso.IdRecurso.ToString(),
            new { origen = "colaborador", estadoRevision = "pendiente", titulo });
        await db.SaveChangesAsync(ct);
        return MapearColaborador(negocio);
    }

    public async Task AsegurarPuedeGestionarAsync(int idUsuario, bool esAdmin, int idNegocio, CancellationToken ct = default)
    {
        if (idNegocio <= 0)
            throw new ReglaNegocioException("El identificador del negocio debe ser mayor a cero.");
        var existe = await db.Negocios.AsNoTracking().AnyAsync(n => n.IdRecurso == idNegocio, ct);
        if (!existe)
            throw new NoEncontradoException("Negocio no encontrado.");
        await AsegurarAutorizadoAsync(idUsuario, esAdmin, idNegocio, ct);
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

    private async Task<Dictionary<int, ResumenActividadNegocioDto>> CargarActividadAsync(
        IReadOnlyCollection<int> idsNegocios,
        CancellationToken ct)
    {
        if (idsNegocios.Count == 0) return [];

        var favoritos = await db.Favoritos
            .AsNoTracking()
            .Where(f => idsNegocios.Contains(f.IdRecurso))
            .GroupBy(f => f.IdRecurso)
            .Select(g => new { IdRecurso = g.Key, Total = g.Count() })
            .ToListAsync(ct);
        var favoritosPorId = favoritos.ToDictionary(x => x.IdRecurso, x => x.Total);

        var opiniones = await db.OpinionesViajeros
            .AsNoTracking()
            .Where(o => idsNegocios.Contains(o.IdRecurso))
            .OrderByDescending(o => o.Fecha)
            .ThenByDescending(o => o.IdOpinion)
            .Select(o => new
            {
                o.IdRecurso,
                o.IdOpinion,
                Autor = o.Autor.Nombre,
                o.Fecha,
                o.Comentario,
                o.Estrellas,
                Fotos = o.Fotos.OrderBy(f => f.IdFoto).Select(f => f.IdFoto).ToList()
            })
            .ToListAsync(ct);

        var opinionesPorId = opiniones.GroupBy(o => o.IdRecurso).ToDictionary(g => g.Key, g => g.ToList());

        var resultado = new Dictionary<int, ResumenActividadNegocioDto>(idsNegocios.Count);
        foreach (var id in idsNegocios)
        {
            var lista = opinionesPorId.GetValueOrDefault(id);
            var totalOpiniones = lista?.Count ?? 0;
            double? promedio = totalOpiniones > 0
                ? Math.Round(lista!.Average(o => (double)o.Estrellas), 1)
                : null;
            var recientes = lista is null
                ? []
                : lista.Take(5)
                    .Select(o => new OpinionRecienteNegocioDto(
                        o.IdOpinion,
                        o.Autor.Contains('@') ? "Viajero de BIIN" : o.Autor,
                        o.Fecha,
                        o.Comentario,
                        o.Estrellas,
                        o.Fotos))
                    .ToList();

            resultado[id] = new ResumenActividadNegocioDto(
                promedio,
                totalOpiniones,
                favoritosPorId.GetValueOrDefault(id, 0),
                recientes);
        }

        return resultado;
    }

    private NegocioColaboradorDto MapearColaborador(Negocio n, ResumenActividadNegocioDto? actividad = null) => new(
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
        ContenidosMapeo.AbiertoAhora(n, ZonaYucatan.ALocal(reloj.AhoraUtc)),
        actividad ?? new ResumenActividadNegocioDto(null, 0, 0, []));
}
