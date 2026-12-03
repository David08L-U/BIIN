using Biin.Application.DTOs.Transporte;
using Biin.Application.Services;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Biin.UnitTests.Fakes;

namespace Biin.UnitTests.Transporte;

/// <summary>Pruebas de operación en vivo y reporte de cupo disponible (RF04, CU-04, RNF07).</summary>
public class CupoServiceTests
{
    private readonly FakeAppDbContext _db = new();
    private readonly RelojFijo _reloj = new(); // 2026-12-07 18:00 UTC (12:00 Yucatán)
    private readonly CupoService _servicio;

    public CupoServiceTests()
    {
        SembrarEscenario();
        var autorizacion = new AutorizacionOperadorService(_db);
        _servicio = new CupoService(_db, autorizacion, _reloj);
    }

    [Fact]
    public async Task ListarRutasAsignadas_devuelve_solo_rutas_activas_del_operador()
    {
        var rutas = await _servicio.ListarRutasAsignadasAsync(idOperador: 10);

        var ruta = Assert.Single(rutas);
        Assert.Equal(1, ruta.IdRuta);
        Assert.Equal("MER-HOM", ruta.Codigo);
        Assert.Equal("Mérida - Homún", ruta.Nombre);
    }

    [Fact]
    public async Task ListarSalidasAsignadas_muestra_cupo_vigente_y_oculta_reportes_vencidos()
    {
        var salidas = await _servicio.ListarSalidasAsignadasAsync(idOperador: 10);

        Assert.Equal(2, salidas.Count);

        var conVigente = salidas.Single(s => s.IdSalida == 100);
        Assert.Equal(CupoService.EstadoCupoConfirmado, conVigente.EstadoCupo);
        Assert.Equal(8, conVigente.AsientosDisponibles);
        Assert.NotNull(conVigente.ReporteValidoHasta);

        var conVencido = salidas.Single(s => s.IdSalida == 101);
        Assert.Equal(CupoService.EstadoCupoNoConfirmado, conVencido.EstadoCupo);
        Assert.Null(conVencido.AsientosDisponibles);
        Assert.Null(conVencido.ReporteValidoHasta);
    }

    [Fact]
    public async Task ListarSalidasAsignadas_rechaza_ruta_no_asignada_al_operador()
    {
        await Assert.ThrowsAsync<AccesoDenegadoException>(() =>
            _servicio.ListarSalidasAsignadasAsync(idOperador: 10, idRuta: 2));
    }

    [Fact]
    public async Task RegistrarReporte_guarda_reporte_con_autor_fecha_y_vigencia()
    {
        var resultado = await _servicio.RegistrarReporteAsync(
            idOperador: 10,
            idSalida: 100,
            new RegistrarReporteCupoRequest(AsientosDisponibles: 5, VigenciaMinutos: 45));

        Assert.Equal(100, resultado.IdSalida);
        Assert.Equal(10, resultado.IdAutor);
        Assert.Equal(5, resultado.AsientosDisponibles);
        Assert.Equal(15, resultado.CapacidadHabilitada);
        Assert.Equal(_reloj.AhoraUtc, resultado.RegistradoEn);
        Assert.Equal(_reloj.AhoraUtc.AddMinutes(45), resultado.ValidoHasta);
        Assert.Equal(CupoService.EstadoCupoConfirmado, resultado.EstadoCupo);
    }

    [Fact]
    public async Task RegistrarReporte_rechaza_operador_no_asignado_a_la_ruta()
    {
        await Assert.ThrowsAsync<AccesoDenegadoException>(() =>
            _servicio.RegistrarReporteAsync(
                idOperador: 20,
                idSalida: 100,
                new RegistrarReporteCupoRequest(AsientosDisponibles: 4)));
    }

    [Fact]
    public async Task RegistrarReporte_rechaza_asientos_mayores_a_capacidad_o_negativos()
    {
        await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            _servicio.RegistrarReporteAsync(
                idOperador: 10,
                idSalida: 100,
                new RegistrarReporteCupoRequest(AsientosDisponibles: 16)));

        await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            _servicio.RegistrarReporteAsync(
                idOperador: 10,
                idSalida: 100,
                new RegistrarReporteCupoRequest(AsientosDisponibles: -1)));
    }

    [Fact]
    public async Task RegistrarReporte_rechaza_salida_finalizada_o_vigencia_invalida()
    {
        await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            _servicio.RegistrarReporteAsync(
                idOperador: 10,
                idSalida: 102,
                new RegistrarReporteCupoRequest(AsientosDisponibles: 3)));

        await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            _servicio.RegistrarReporteAsync(
                idOperador: 10,
                idSalida: 100,
                new RegistrarReporteCupoRequest(AsientosDisponibles: 3, VigenciaMinutos: 2)));

        await Assert.ThrowsAsync<ReglaNegocioException>(() =>
            _servicio.RegistrarReporteAsync(
                idOperador: 10,
                idSalida: 100,
                new RegistrarReporteCupoRequest(AsientosDisponibles: 3, VigenciaMinutos: 180)));
    }

    [Fact]
    public async Task ActualizarEstadoSalida_actualiza_estado_para_operador_autorizado()
    {
        var actualizada = await _servicio.ActualizarEstadoSalidaAsync(
            idOperador: 10,
            idSalida: 100,
            new ActualizarEstadoSalidaOperadorRequest(EstadoSalida.EnCurso));

        Assert.Equal(EstadoSalida.EnCurso, actualizada.Estado);
    }

    [Fact]
    public async Task CrearSalida_permite_ruta_asignada_y_capacidad_de_unidad()
    {
        var salida = await _servicio.CrearSalidaAsync(10, new CrearSalidaOperadorRequest(1, 1, _reloj.AhoraUtc.AddHours(3)));
        Assert.Equal(1, salida.IdRuta);
        Assert.Equal(15, salida.CapacidadHabilitada);
        Assert.Equal(EstadoSalida.Programada, salida.Estado);
    }

    [Fact]
    public async Task CrearSalida_rechaza_ruta_ajena_horario_ocupado_y_capacidad_invalida()
    {
        await Assert.ThrowsAsync<AccesoDenegadoException>(() => _servicio.CrearSalidaAsync(10, new CrearSalidaOperadorRequest(2, 1, _reloj.AhoraUtc.AddHours(3))));
        await Assert.ThrowsAsync<ConflictoException>(() => _servicio.CrearSalidaAsync(10, new CrearSalidaOperadorRequest(1, 1, _reloj.AhoraUtc.AddMinutes(30))));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearSalidaAsync(10, new CrearSalidaOperadorRequest(1, 1, _reloj.AhoraUtc.AddHours(3), 16)));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearSalidaAsync(10, new CrearSalidaOperadorRequest(1, 1, _reloj.AhoraUtc.AddMinutes(-1))));
    }

    [Fact]
    public async Task GuardarCombi_crea_con_propietario_y_no_permite_editar_ajenas()
    {
        var nueva = await _servicio.GuardarCombiAsync(10, null, new GuardarCombiOperadorRequest(" combi-02 ", 12));
        Assert.True(nueva.EsPropia);
        Assert.Equal("COMBI-02", nueva.Identificador);
        Assert.Equal(10, _db.Unidades.Single(u => u.Identificador == "COMBI-02").IdOperador);
        await Assert.ThrowsAsync<AccesoDenegadoException>(() => _servicio.GuardarCombiAsync(10, 1, new GuardarCombiOperadorRequest("COMBI-01", 15)));
        Assert.DoesNotContain(await _servicio.ListarUnidadesAsync(20), u => u.Identificador == "COMBI-02");
    }

    [Fact]
    public async Task GuardarCombi_valida_duplicados_capacidad_y_salidas_pendientes()
    {
        await Assert.ThrowsAsync<ConflictoException>(() => _servicio.GuardarCombiAsync(10, null, new GuardarCombiOperadorRequest("combi-01", 15)));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.GuardarCombiAsync(10, null, new GuardarCombiOperadorRequest("COMBI-02", 61)));
        _db.Unidades.Single(u => u.IdUnidad == 1).IdOperador = 10;
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.GuardarCombiAsync(10, 1, new GuardarCombiOperadorRequest("COMBI-01", 15, false)));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.GuardarCombiAsync(10, 1, new GuardarCombiOperadorRequest("COMBI-01", 10)));
        var actualizada = await _servicio.GuardarCombiAsync(10, 1, new GuardarCombiOperadorRequest("COMBI-NUEVA", 16));
        Assert.Equal(16, actualizada.Capacidad);
        Assert.True(actualizada.EsPropia);
    }

    [Fact]
    public async Task CrearSalida_rechaza_combi_de_otro_operador()
    {
        _db.Unidades.Single(u => u.IdUnidad == 1).IdOperador = 20;
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearSalidaAsync(10, new CrearSalidaOperadorRequest(1, 1, _reloj.AhoraUtc.AddHours(3))));
    }

    private void SembrarEscenario()
    {
        var recurso1 = new Recurso { IdRecurso = 1, Titulo = "Mérida - Homún", Tipo = TipoRecurso.Ruta };
        var recurso2 = new Recurso { IdRecurso = 2, Titulo = "Mérida - Izamal", Tipo = TipoRecurso.Ruta };

        var ruta1 = new Ruta { IdRecurso = 1, Codigo = "MER-HOM", Activa = true, Recurso = recurso1 };
        var ruta2 = new Ruta { IdRecurso = 2, Codigo = "MER-IZA", Activa = true, Recurso = recurso2 };

        var unidad = new Unidad { IdUnidad = 1, Identificador = "COMBI-01", Capacidad = 15, Activa = true };

        var reporteVigente = new ReporteCupo
        {
            IdReporte = 1,
            IdSalida = 100,
            IdAutor = 10,
            AsientosDisponibles = 8,
            RegistradoEn = _reloj.AhoraUtc.AddMinutes(-5),
            ValidoHasta = _reloj.AhoraUtc.AddMinutes(25)
        };

        var reporteVencido = new ReporteCupo
        {
            IdReporte = 2,
            IdSalida = 101,
            IdAutor = 10,
            AsientosDisponibles = 12,
            RegistradoEn = _reloj.AhoraUtc.AddMinutes(-45),
            ValidoHasta = _reloj.AhoraUtc.AddMinutes(-15)
        };

        var salida1 = new Salida
        {
            IdSalida = 100,
            IdRuta = 1,
            IdUnidad = 1,
            SalidaProgramada = _reloj.AhoraUtc.AddMinutes(30),
            CapacidadHabilitada = 15,
            Estado = EstadoSalida.Programada,
            Ruta = ruta1,
            Unidad = unidad,
            ReportesCupo = [reporteVigente]
        };

        var salida2 = new Salida
        {
            IdSalida = 101,
            IdRuta = 1,
            IdUnidad = 1,
            SalidaProgramada = _reloj.AhoraUtc.AddMinutes(90),
            CapacidadHabilitada = 15,
            Estado = EstadoSalida.Programada,
            Ruta = ruta1,
            Unidad = unidad,
            ReportesCupo = [reporteVencido]
        };

        var salidaFinalizada = new Salida
        {
            IdSalida = 102,
            IdRuta = 1,
            IdUnidad = 1,
            SalidaProgramada = _reloj.AhoraUtc.AddHours(-3),
            CapacidadHabilitada = 15,
            Estado = EstadoSalida.Finalizada,
            Ruta = ruta1,
            Unidad = unidad
        };

        _db.Recursos.Add(recurso1);
        _db.Recursos.Add(recurso2);
        _db.Rutas.Add(ruta1);
        _db.Rutas.Add(ruta2);
        _db.Unidades.Add(unidad);
        _db.Salidas.Add(salida1);
        _db.Salidas.Add(salida2);
        _db.Salidas.Add(salidaFinalizada);
        _db.ReportesCupo.Add(reporteVigente);
        _db.ReportesCupo.Add(reporteVencido);
        _db.OperadorRutas.Add(new OperadorRuta { IdUsuario = 10, IdRuta = 1, Ruta = ruta1 });
        _db.OperadorRutas.Add(new OperadorRuta { IdUsuario = 20, IdRuta = 2, Ruta = ruta2 });
    }
}
