using Biin.Application.DTOs.Admin;
using Biin.Application.Services;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Biin.UnitTests.Fakes;

namespace Biin.UnitTests.Admin;

public class AdminOperacionServiceTests
{
    private const int Admin = 100;
    private readonly FakeAppDbContext _db = new();
    private readonly DatosPrueba _d;
    private readonly AdminOperacionService _servicio;

    public AdminOperacionServiceTests()
    {
        _d = DatosPrueba.Sembrar(_db);
        _servicio = new AdminOperacionService(_db, new BitacoraAdminService(_db));
    }

    [Fact]
    public async Task Crud_unidades_valida_duplicados_y_cambia_estado()
    {
        var u1 = await _servicio.CrearUnidadAsync(Admin, new GuardarUnidadRequest("combi-01", 15));
        Assert.Equal("COMBI-01", u1.Identificador);
        Assert.True(u1.Activa);

        await Assert.ThrowsAsync<ConflictoException>(() =>
            _servicio.CrearUnidadAsync(Admin, new GuardarUnidadRequest("COMBI-01", 14)));

        var editada = await _servicio.ActualizarUnidadAsync(Admin, u1.IdUnidad, new GuardarUnidadRequest("COMBI-01A", 16, true));
        Assert.Equal("COMBI-01A", editada.Identificador);
        Assert.Equal(16, editada.Capacidad);

        var inactiva = await _servicio.CambiarEstadoUnidadAsync(Admin, u1.IdUnidad, new CambiarEstadoUnidadRequest(false));
        Assert.False(inactiva.Activa);
        Assert.Empty(await _servicio.ListarUnidadesAsync(soloActivas: true));
    }

    [Fact]
    public async Task Crear_salida_y_generar_desde_horarios_sin_duplicar()
    {
        var unidad = await _servicio.CrearUnidadAsync(Admin, new GuardarUnidadRequest("COMBI-02", 14));
        var ruta = _d.RutaMeridaHomun.Ruta!;

        // Lunes (1) a las 08:00 y 14:00 vigentes en dic 2026
        var h1 = new HorarioRuta { IdHorario = 1, IdRuta = ruta.IdRecurso, Ruta = ruta, DiaSemana = 1, HoraSalida = new TimeOnly(8, 0), VigenteDesde = new DateOnly(2026, 1, 1) };
        var h2 = new HorarioRuta { IdHorario = 2, IdRuta = ruta.IdRecurso, Ruta = ruta, DiaSemana = 1, HoraSalida = new TimeOnly(14, 0), VigenteDesde = new DateOnly(2026, 1, 1) };
        ruta.Horarios.Add(h1);
        ruta.Horarios.Add(h2);
        _db.Set<HorarioRuta>().Items.AddRange([h1, h2]);

        // Lunes 7 dic 2026 a lunes 14 dic 2026 => 2 lunes x 2 horarios = 4 salidas
        var primera = await _servicio.GenerarSalidasDesdeHorariosAsync(
            Admin,
            ruta.IdRecurso,
            new GenerarSalidasRequest(unidad.IdUnidad, new DateOnly(2026, 12, 7), new DateOnly(2026, 12, 14), 12));

        Assert.Equal(4, primera.SalidasCreadas);
        Assert.Equal(0, primera.SalidasOmitidasPorDuplicado);
        Assert.All(primera.Salidas, s => Assert.Equal(12, s.CapacidadHabilitada));

        // Repetir el mismo rango no duplica ninguna
        var segunda = await _servicio.GenerarSalidasDesdeHorariosAsync(
            Admin,
            ruta.IdRecurso,
            new GenerarSalidasRequest(unidad.IdUnidad, new DateOnly(2026, 12, 7), new DateOnly(2026, 12, 14), 12));

        Assert.Equal(0, segunda.SalidasCreadas);
        Assert.Equal(4, segunda.SalidasOmitidasPorDuplicado);

        // Cambiar estado de la primera salida a en_curso
        var idSalida = primera.Salidas[0].IdSalida;
        var enCurso = await _servicio.CambiarEstadoSalidaAsync(Admin, idSalida, new CambiarEstadoSalidaRequest(EstadoSalida.EnCurso));
        Assert.Equal(EstadoSalida.EnCurso, enCurso.Estado);
    }

    [Fact]
    public async Task Rechaza_unidad_inactiva_capacidad_excedida_y_rango_mayor_a_31_dias()
    {
        var unidad = await _servicio.CrearUnidadAsync(Admin, new GuardarUnidadRequest("COMBI-03", 10, Activa: false));

        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearSalidaAsync(Admin, new CrearSalidaAdminRequest(
            _d.RutaMeridaHomun.IdRecurso, unidad.IdUnidad, new DateTime(2026, 12, 10, 14, 0, 0, DateTimeKind.Utc))));

        await _servicio.CambiarEstadoUnidadAsync(Admin, unidad.IdUnidad, new CambiarEstadoUnidadRequest(true));

        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.CrearSalidaAsync(Admin, new CrearSalidaAdminRequest(
            _d.RutaMeridaHomun.IdRecurso, unidad.IdUnidad, new DateTime(2026, 12, 10, 14, 0, 0, DateTimeKind.Utc), 15)));

        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.GenerarSalidasDesdeHorariosAsync(
            Admin, _d.RutaMeridaHomun.IdRecurso,
            new GenerarSalidasRequest(unidad.IdUnidad, new DateOnly(2026, 12, 1), new DateOnly(2027, 2, 1))));
    }
}
