using Biin.Application.Interfaces;
using Biin.Application.DTOs.Admin;
using Biin.Application.DTOs.Contenidos;
using Biin.Application.Services;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Biin.UnitTests.Fakes;

namespace Biin.UnitTests.Contenidos;

/// <summary>Pruebas del Panel de Colaboradores (restaurantes, comercios locales y aprobación del administrador).</summary>
public class ColaboradorNegociosServiceTests
{
    private readonly FakeAppDbContext _db = new();
    private readonly RelojFijo _reloj = new();
    private readonly ColaboradorNegociosService _servicio;

    public ColaboradorNegociosServiceTests()
    {
        SembrarEscenario();
        var bitacora = new BitacoraAdminService(_db);
        _servicio = new ColaboradorNegociosService(_db, _reloj, bitacora);
    }

    [Fact]
    public async Task ListarAsignados_devuelve_solo_los_negocios_del_colaborador()
    {
        var lista = await _servicio.ListarAsignadosAsync(idUsuario: 10, esAdmin: false);

        var negocio = Assert.Single(lista);
        Assert.Equal(100, negocio.IdRecurso);
        Assert.Equal("Fonda Kinich", negocio.Titulo);
    }

    [Fact]
    public async Task Actualizar_guarda_detalles_giro_y_marca_pendiente_de_revision()
    {
        var req = new ActualizarNegocioColaboradorRequest(
            Titulo: "Fonda Kinich Centro",
            Descripcion: "Cocina yucateca tradicional cerca del convento.",
            Telefono: "9991234567",
            PrecioMinimoAprox: 120m,
            PrecioMaximoAprox: 280m,
            DetallesGiro: new DetallesGiroDto(
                RangoPrecio: "$120–280",
                PlatillosDestacados: "Poc chuc, panuchos y sopa de lima",
                HorarioCocina: "08:00 a 20:00",
                AceptaTarjeta: true),
            Horarios: [new HorarioVisitaDto(1, new TimeOnly(8, 0), new TimeOnly(22, 0))]);

        var actualizado = await _servicio.ActualizarAsync(idUsuario: 10, esAdmin: false, idNegocio: 100, req);

        Assert.Equal("Fonda Kinich Centro", actualizado.Titulo);
        Assert.Equal(EstadoRevisionNegocio.Pendiente, actualizado.EstadoRevision);
        Assert.Null(actualizado.MotivoRechazo);
        Assert.Equal("$120–280", actualizado.DetallesGiro?.RangoPrecio);
        Assert.True(actualizado.DetallesGiro?.AceptaTarjeta);
        Assert.Single(actualizado.Horarios);
    }

    [Fact]
    public async Task Actualizar_rechaza_colaborador_no_asignado_al_negocio()
    {
        var req = new ActualizarNegocioColaboradorRequest("Intento ajeno", null, null, null, null);

        await Assert.ThrowsAsync<AccesoDenegadoException>(() =>
            _servicio.ActualizarAsync(idUsuario: 20, esAdmin: false, idNegocio: 100, req));
    }

    [Fact]
    public async Task CambiarEstadoDia_aplica_al_instante_sin_cambiar_estado_revision()
    {
        var cerrado = await _servicio.CambiarEstadoDiaAsync(idUsuario: 10, esAdmin: false, idNegocio: 100, abiertoHoy: false);

        Assert.False(cerrado.AbiertoHoy);
        Assert.Equal(EstadoRevisionNegocio.Aprobado, cerrado.EstadoRevision);
    }

    [Fact]
    public async Task Admin_puede_listar_pendientes_rechazar_con_motivo_y_aprobar()
    {
        await _servicio.ActualizarAsync(
            10,
            false,
            100,
            new ActualizarNegocioColaboradorRequest("Fonda Editada", "Desc", null, 120m, 260m));

        var pendientes = await _servicio.ListarPendientesRevisionAsync();
        Assert.Single(pendientes, p => p.IdRecurso == 100);

        var rechazado = await _servicio.RechazarNegocioAsync(idAdmin: 1, idNegocio: 100, motivo: "Falta confirmar horario de cocina");
        Assert.Equal(EstadoRevisionNegocio.Rechazado, rechazado.EstadoRevision);
        Assert.Equal("Falta confirmar horario de cocina", rechazado.MotivoRechazo);

        var aprobado = await _servicio.AprobarNegocioAsync(idAdmin: 1, idNegocio: 100);
        Assert.Equal(EstadoRevisionNegocio.Aprobado, aprobado.EstadoRevision);
        Assert.Equal(EstadoPublicacion.Publicado, aprobado.EstadoPublicacion);
        Assert.Null(aprobado.MotivoRechazo);
    }

    [Fact]
    public async Task AdminUsuarios_asigna_negocios_a_colaborador_y_rechaza_no_colaborador()
    {
        var bitacora = new BitacoraAdminService(_db);
        var adminUsuarios = new AdminUsuariosService(_db, new HashFalso(), bitacora);

        await adminUsuarios.ActualizarNegociosColaboradorAsync(
            idAdminActual: 1,
            idUsuario: 20,
            new ActualizarNegociosColaboradorRequest([101]));

        Assert.Contains(_db.ColaboradorNegociosSet.Items, cn => cn.IdUsuario == 20 && cn.IdNegocio == 101);

        await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            adminUsuarios.ActualizarNegociosColaboradorAsync(
                idAdminActual: 1,
                idUsuario: 30,
                new ActualizarNegociosColaboradorRequest([101])));
    }

    [Fact]
    public async Task Apertura_usa_hora_yucateca_y_respeta_cierre_manual()
    {
        var n = _db.Set<Negocio>().Items.Single(n => n.IdRecurso == 100);
        n.Recurso.HorariosVisita.Add(new HorarioVisita { DiaSemana = 1, HoraApertura = new(11, 0), HoraCierre = new(13, 0) });
        Assert.True((await _servicio.ListarAsignadosAsync(10, false)).Single().AbiertoAhora);
        _reloj.AhoraUtc = _reloj.AhoraUtc.AddHours(2);
        Assert.False((await _servicio.ListarAsignadosAsync(10, false)).Single().AbiertoAhora);
        Assert.False((await _servicio.CambiarEstadoDiaAsync(10, false, 100, false)).AbiertoAhora);
    }

    [Fact]
    public void Horarios_validan_cruce_semanal_y_turnos_contiguos()
    {
        Biin.Application.Validators.ValidacionHorariosNegocio.Validar([
            new(6, new(22, 0), new(2, 0)), new(0, new(2, 0), new(4, 0))]);
        Assert.Throws<ReglaNegocioException>(() => Biin.Application.Validators.ValidacionHorariosNegocio.Validar([
            new(6, new(22, 0), new(2, 0)), new(0, new(1, 0), new(4, 0))]));
    }

    private static CrearNegocioColaboradorRequest Alta() => new(
        "Nuevo comercio", "Descripción del negocio", "9991234567", 100, 200, 1, [11],
        Horarios: [new(1, new(9, 0), new(18, 0))]);

    [Fact]
    public async Task Crear_asigna_al_autor_y_solo_se_publica_tras_aprobacion()
    {
        var creado = await _servicio.CrearAsync(20, Alta());
        Assert.Equal(EstadoRevisionNegocio.Pendiente, creado.EstadoRevision);
        Assert.Equal(EstadoPublicacion.Pendiente, creado.EstadoPublicacion);
        Assert.True(creado.AbiertoAhora);
        Assert.Equal(20.933m, creado.Ubicacion.Latitud);
        Assert.Single(creado.Horarios);
        Assert.Contains(_db.ColaboradorNegociosSet.Items, a => a.IdUsuario == 20 && a.IdNegocio == creado.IdRecurso);
        Assert.Contains(_db.BitacoraAdminSet.Items, e => e.Accion == AccionesBitacora.Crear && e.IdRegistro == creado.IdRecurso.ToString());
        Assert.Contains(await _servicio.ListarAsignadosAsync(20, false), n => n.IdRecurso == creado.IdRecurso);
        Assert.Contains(await _servicio.ListarPendientesRevisionAsync(), n => n.IdRecurso == creado.IdRecurso);
        var aprobado = await _servicio.AprobarNegocioAsync(1, creado.IdRecurso);
        Assert.Equal(EstadoPublicacion.Publicado, aprobado.EstadoPublicacion);
    }

    [Fact]
    public async Task Crear_rechaza_viajero_y_referencias_inexistentes_sin_insertar()
    {
        await Assert.ThrowsAsync<AccesoDenegadoException>(() => _servicio.CrearAsync(30, Alta()));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearAsync(20, Alta() with { IdLocalidad = 999 }));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearAsync(20, Alta() with { IdCategorias = [999] }));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearAsync(20, Alta() with { IdCategorias = [12] }));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearAsync(20, Alta() with { PrecioMaximoAprox = 10 }));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearAsync(20, Alta() with { Latitud = 20 }));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearAsync(20, Alta() with { Latitud = 0, Longitud = 0 }));
        Assert.Equal(2, _db.Set<Negocio>().Items.Count);
    }

    [Fact]
    public async Task Crear_valida_horarios_antes_de_insertar_y_acepta_turnos_nocturnos()
    {
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearAsync(20, Alta() with {
            Horarios = [new(6, new(22, 0), new(2, 0)), new(0, new(1, 0), new(3, 0))] }));
        Assert.Equal(2, _db.Set<Negocio>().Items.Count);
        var creado = await _servicio.CrearAsync(20, Alta() with { Latitud = 21.01m, Longitud = -89.02m,
            Horarios = [new(6, new(22, 0), new(2, 0))] });
        Assert.Equal(21.01m, creado.Ubicacion.Latitud);
        Assert.False(creado.AbiertoAhora);
    }

    [Fact]
    public async Task ListarAsignados_incluye_metricas_reales_de_favoritos_y_opiniones_recientes()
    {
        var viajero = _db.UsuariosSet.Items.Single(u => u.IdUsuario == 30);
        var otro = new Usuario { IdUsuario = 31, Nombre = "correo@privado.test", Correo = "correo@privado.test", Activo = true };
        _db.Usuarios.Add(otro);
        _db.Favoritos.Add(new Favorito { IdUsuario = 30, IdRecurso = 100 });
        _db.Favoritos.Add(new Favorito { IdUsuario = 31, IdRecurso = 100 });
        _db.OpinionesViajeros.Add(new OpinionViajero
        {
            IdOpinion = 1,
            IdRecurso = 100,
            IdUsuario = 30,
            Autor = viajero,
            Estrellas = 5,
            Comentario = "Excelente cochinita y atención rápida.",
            Fecha = _reloj.AhoraUtc.AddHours(-2)
        });
        _db.OpinionesViajeros.Add(new OpinionViajero
        {
            IdOpinion = 2,
            IdRecurso = 100,
            IdUsuario = 31,
            Autor = otro,
            Estrellas = 4,
            Comentario = "Muy rica la sopa de lima.",
            Fecha = _reloj.AhoraUtc.AddHours(-1)
        });

        var lista = await _servicio.ListarAsignadosAsync(idUsuario: 10, esAdmin: false);
        var negocio = Assert.Single(lista);

        Assert.NotNull(negocio.Actividad);
        Assert.Equal(2, negocio.Actividad.TotalFavoritos);
        Assert.Equal(2, negocio.Actividad.TotalOpiniones);
        Assert.Equal(4.5, negocio.Actividad.PromedioCalificacion);
        Assert.Equal(2, negocio.Actividad.OpinionesRecientes.Count);
        Assert.Equal("Viajero de BIIN", negocio.Actividad.OpinionesRecientes[0].Autor);
        Assert.Equal("Solo Viajero", negocio.Actividad.OpinionesRecientes[1].Autor);

        var actualizado = await _servicio.ActualizarAsync(
            10,
            false,
            100,
            new ActualizarNegocioColaboradorRequest(
                "Fonda Kinich",
                "Comida regional",
                "9991234567",
                120m,
                280m,
                DireccionReferencia: "Calle 31 #100, Centro"));
        Assert.Equal("Calle 31 #100, Centro", actualizado.Ubicacion.DireccionReferencia);
        Assert.Equal(2, actualizado.Actividad?.TotalFavoritos);
    }

    private void SembrarEscenario()
    {
        var municipio = new Municipio { IdMunicipio = 1, Nombre = "Izamal" };
        var localidad = new Localidad { IdLocalidad = 1, IdMunicipio = 1, Nombre = "Izamal", Municipio = municipio };
        var ubicacion = new Ubicacion
        {
            IdUbicacion = 1,
            IdLocalidad = 1,
            DireccionReferencia = "Calle 30 Centro",
            Latitud = 20.933m,
            Longitud = -89.018m,
            Localidad = localidad
        };

        var catBazar = new Categoria { IdCategoria = 10, Nombre = "Artesanías y bazar" };
        var catComida = new Categoria { IdCategoria = 11, Nombre = "Comida regional" };
        var catHospedajeDescartada = new Categoria { IdCategoria = 12, Nombre = "Hotel y hospedaje" };

        var rec1 = new Recurso
        {
            IdRecurso = 100,
            Tipo = TipoRecurso.Negocio,
            Titulo = "Fonda Kinich",
            Descripcion = "Comida regional en el centro",
            EstadoPublicacion = EstadoPublicacion.Publicado,
            ActualizadoEn = _reloj.AhoraUtc
        };
        rec1.Categorias.Add(new RecursoCategoria { IdRecurso = 100, IdCategoria = 10, Recurso = rec1, Categoria = catBazar });

        var neg1 = new Negocio
        {
            IdRecurso = 100,
            IdUbicacion = 1,
            EstadoRevision = EstadoRevisionNegocio.Aprobado,
            AbiertoHoy = true,
            Recurso = rec1,
            Ubicacion = ubicacion
        };
        rec1.Negocio = neg1;

        var rec2 = new Recurso
        {
            IdRecurso = 101,
            Tipo = TipoRecurso.Negocio,
            Titulo = "Cocina Maya",
            Descripcion = "Platillos regionales",
            EstadoPublicacion = EstadoPublicacion.Publicado,
            ActualizadoEn = _reloj.AhoraUtc
        };
        rec2.Categorias.Add(new RecursoCategoria { IdRecurso = 101, IdCategoria = 11, Recurso = rec2, Categoria = catComida });

        var neg2 = new Negocio
        {
            IdRecurso = 101,
            IdUbicacion = 1,
            EstadoRevision = EstadoRevisionNegocio.Aprobado,
            AbiertoHoy = true,
            Recurso = rec2,
            Ubicacion = ubicacion
        };
        rec2.Negocio = neg2;

        var rolColab = new Rol { IdRol = 3, Nombre = Roles.Colaborador };
        var rolViajero = new Rol { IdRol = 1, Nombre = Roles.Viajero };

        var u10 = new Usuario { IdUsuario = 10, Nombre = "Dueño Fonda", Correo = "fonda@biin.test", Activo = true };
        u10.Roles.Add(new UsuarioRol { IdUsuario = 10, IdRol = 3, Usuario = u10, Rol = rolColab });

        var u20 = new Usuario { IdUsuario = 20, Nombre = "Dueño Cocina", Correo = "cocina@biin.test", Activo = true };
        u20.Roles.Add(new UsuarioRol { IdUsuario = 20, IdRol = 3, Usuario = u20, Rol = rolColab });

        var u30 = new Usuario { IdUsuario = 30, Nombre = "Solo Viajero", Correo = "viajero@biin.test", Activo = true };
        u30.Roles.Add(new UsuarioRol { IdUsuario = 30, IdRol = 1, Usuario = u30, Rol = rolViajero });

        _db.Municipios.Add(municipio);
        _db.Localidades.Add(localidad);
        _db.Ubicaciones.Add(ubicacion);
        _db.Categorias.Add(catBazar);
        _db.Categorias.Add(catComida);
        _db.Categorias.Add(catHospedajeDescartada);
        _db.Recursos.Add(rec1);
        _db.Recursos.Add(rec2);
        _db.Negocios.Add(neg1);
        _db.Negocios.Add(neg2);
        _db.Roles.Add(rolColab);
        _db.Roles.Add(rolViajero);
        _db.Usuarios.Add(u10);
        _db.Usuarios.Add(u20);
        _db.Usuarios.Add(u30);
        _db.ColaboradorNegocios.Add(new ColaboradorNegocio
        {
            IdUsuario = 10,
            IdNegocio = 100,
            AsignadoPor = 1,
            CreadoEn = _reloj.AhoraUtc,
            Usuario = u10,
            Negocio = neg1
        });
    }
}
