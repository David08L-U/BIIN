using Biin.Application.DTOs.Admin;
using Biin.Application.Interfaces;
using Biin.Application.Services;
using Biin.Domain.Entities;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Biin.UnitTests.Fakes;

namespace Biin.UnitTests.Admin;

public class AdminRutasServiceTests
{
    private const int Admin = 100;
    private readonly FakeAppDbContext _db = new();
    private readonly RelojFijo _reloj = new();
    private readonly DatosPrueba _d;
    private readonly AdminRutasService _servicio;

    public AdminRutasServiceTests()
    {
        _d = DatosPrueba.Sembrar(_db);
        _servicio = new AdminRutasService(_db, _reloj, new BitacoraAdminService(_db));
    }

    [Fact]
    public async Task Crear_configurar_paradas_puntos_horarios_publicar_y_archivar_ruta()
    {
        var creada = await _servicio.CrearAsync(Admin, new GuardarRutaRequest(
            "Mérida a Izamal directo", "Servicio expreso", "mer-iza"));

        Assert.Equal("MER-IZA", creada.Codigo);
        Assert.Equal(EstadoPublicacion.Pendiente, creada.EstadoPublicacion);

        // No se puede publicar con menos de 2 paradas
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.PublicarAsync(Admin, creada.IdRuta));

        var conParadas = await _servicio.ReemplazarParadasAsync(Admin, creada.IdRuta, new ReemplazarParadasRutaRequest(
        [
            new(_d.UbMerida.IdUbicacion, true, false),
            new(_d.UbHomun.IdUbicacion, false, true)
        ]));
        Assert.Equal(2, conParadas.Paradas.Count);
        Assert.Equal([1, 2], conParadas.Paradas.Select(p => p.Orden));

        var conPuntos = await _servicio.ReemplazarPuntosAsync(Admin, creada.IdRuta, new ReemplazarPuntosRutaRequest(
        [
            new(20.9674m, -89.6237m),
            new(20.7392m, -89.2855m)
        ]));
        Assert.Equal(2, conPuntos.Puntos.Count);

        var conHorarios = await _servicio.ReemplazarHorariosAsync(Admin, creada.IdRuta, new ReemplazarHorariosRutaRequest(
        [
            new(1, new TimeOnly(7, 30), new DateOnly(2026, 1, 1), null),
            new(1, new TimeOnly(14, 0), new DateOnly(2026, 1, 1), null)
        ]));
        Assert.Equal(2, conHorarios.Horarios.Count);

        var publicada = await _servicio.PublicarAsync(Admin, creada.IdRuta);
        Assert.Equal(EstadoPublicacion.Publicado, publicada.EstadoPublicacion);

        var archivada = await _servicio.ArchivarAsync(Admin, creada.IdRuta);
        Assert.Equal(EstadoPublicacion.Archivado, archivada.EstadoPublicacion);
        Assert.False(archivada.Activa);

        Assert.True(_db.Set<BitacoraAdmin>().Items.Count >= 6);
    }

    [Fact]
    public async Task Rechaza_codigo_duplicado_paradas_insuficientes_y_reduccion_con_tarifas()
    {
        await Assert.ThrowsAsync<ConflictoException>(() => _servicio.CrearAsync(Admin, new GuardarRutaRequest(
            "Duplicada", null, "mer-hom")));

        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.ReemplazarParadasAsync(
            Admin, _d.RutaMeridaHomun.IdRecurso, new ReemplazarParadasRutaRequest([new(_d.UbMerida.IdUbicacion)])));

        // Si existe una tarifa hasta la parada 3, no permite reducir a 2 paradas
        _db.Set<Tarifa>().Items.Add(new Tarifa
        {
            IdTarifa = 1,
            IdRuta = _d.RutaMeridaHomun.IdRecurso,
            OrdenOrigen = 1,
            OrdenDestino = 3,
            Monto = 45,
            VigenteDesde = new DateOnly(2026, 1, 1)
        });

        await Assert.ThrowsAsync<ConflictoException>(() => _servicio.ReemplazarParadasAsync(
            Admin,
            _d.RutaMeridaHomun.IdRecurso,
            new ReemplazarParadasRutaRequest([
                new(_d.UbMerida.IdUbicacion, true, false),
                new(_d.UbHomun.IdUbicacion, false, true)
            ])));
    }

    [Fact]
    public async Task Rechaza_puntos_fuera_de_Yucatan_y_horarios_con_vigencia_invertida()
    {
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.ReemplazarPuntosAsync(
            Admin, _d.RutaMeridaHomun.IdRecurso, new ReemplazarPuntosRutaRequest([new(19.0m, -99.1m)])));

        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.ReemplazarHorariosAsync(
            Admin,
            _d.RutaMeridaHomun.IdRecurso,
            new ReemplazarHorariosRutaRequest([
                new(1, new TimeOnly(8, 0), new DateOnly(2026, 12, 31), new DateOnly(2026, 1, 1))
            ])));
    }
}
