using Biin.Application.Services;
using Biin.Domain.Enums;
using Biin.Domain.Exceptions;
using Biin.UnitTests.Fakes;

namespace Biin.UnitTests.Planificacion;

public class FavoritosServiceTests
{
    private const int ViajeroA = 1;
    private const int ViajeroB = 2;

    private readonly FakeAppDbContext _db = new();
    private readonly RelojFijo _reloj = new();
    private readonly DatosPrueba _d;
    private readonly FavoritosService _servicio;

    public FavoritosServiceTests()
    {
        _d = DatosPrueba.Sembrar(_db);
        _servicio = new FavoritosService(_db, _reloj);
    }

    [Fact]
    public async Task Agregar_listar_y_aislar_favoritos_por_usuario()
    {
        var (primero, creado1) = await _servicio.AgregarAsync(ViajeroA, _d.CocinaHomun.IdRecurso);
        _reloj.AhoraUtc = _reloj.AhoraUtc.AddMinutes(5);
        var (segundo, creado2) = await _servicio.AgregarAsync(ViajeroA, _d.CenotePublicado.IdRecurso);
        await _servicio.AgregarAsync(ViajeroB, _d.Vaqueria.IdRecurso);

        Assert.True(creado1);
        Assert.True(creado2);
        Assert.Equal("Homún", primero.Localidad);
        Assert.Equal("/fotos/cocina-1.jpg", primero.FotoPrincipal);
        Assert.True(segundo.Disponible);

        var listaA = await _servicio.ListarAsync(ViajeroA);
        Assert.Equal([_d.CenotePublicado.IdRecurso, _d.CocinaHomun.IdRecurso], listaA.Select(f => f.IdRecurso));

        var idsA = await _servicio.ListarIdsAsync(ViajeroA);
        Assert.Equal([_d.CenotePublicado.IdRecurso, _d.CocinaHomun.IdRecurso], idsA);

        var soloLugares = await _servicio.ListarAsync(ViajeroA, TipoRecurso.Lugar);
        Assert.Equal(_d.CenotePublicado.IdRecurso, Assert.Single(soloLugares).IdRecurso);

        var listaB = await _servicio.ListarAsync(ViajeroB);
        Assert.Equal(_d.Vaqueria.IdRecurso, Assert.Single(listaB).IdRecurso);
    }

    [Fact]
    public async Task Agregar_es_idempotente_si_ya_estaba_guardado()
    {
        var (primero, creado1) = await _servicio.AgregarAsync(ViajeroA, _d.CocinaHomun.IdRecurso);
        var (repetido, creado2) = await _servicio.AgregarAsync(ViajeroA, _d.CocinaHomun.IdRecurso);

        Assert.True(creado1);
        Assert.False(creado2);
        Assert.Equal(primero.IdRecurso, repetido.IdRecurso);
        Assert.Single(await _servicio.ListarIdsAsync(ViajeroA));
    }

    [Fact]
    public async Task Agregar_rechaza_recurso_invalido_inexistente_pendiente_o_ruta_inactiva()
    {
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.AgregarAsync(ViajeroA, 0));
        await Assert.ThrowsAsync<NoEncontradoException>(() => _servicio.AgregarAsync(ViajeroA, 9999));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.AgregarAsync(ViajeroA, _d.NegocioPendiente.IdRecurso));

        _d.RutaMeridaHomun.Ruta!.Activa = false;
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.AgregarAsync(ViajeroA, _d.RutaMeridaHomun.IdRecurso));
    }

    [Fact]
    public async Task Listar_reporta_disponible_false_cuando_un_recurso_guardado_se_archiva_o_cancela()
    {
        await _servicio.AgregarAsync(ViajeroA, _d.CocinaHomun.IdRecurso);
        await _servicio.AgregarAsync(ViajeroA, _d.ConciertoCancelado.IdRecurso);

        _d.CocinaHomun.EstadoPublicacion = EstadoPublicacion.Archivado;

        var lista = await _servicio.ListarAsync(ViajeroA);
        var cocina = lista.Single(f => f.IdRecurso == _d.CocinaHomun.IdRecurso);
        var concierto = lista.Single(f => f.IdRecurso == _d.ConciertoCancelado.IdRecurso);

        Assert.False(cocina.Disponible);
        Assert.Contains("ya no está publicado", cocina.Aviso);
        Assert.False(concierto.Disponible);
        Assert.Contains("cancelado", concierto.Aviso);
    }

    [Fact]
    public async Task Quitar_elimina_favorito_propio_y_lanza_NoEncontrado_si_es_ajeno_o_inexistente()
    {
        await _servicio.AgregarAsync(ViajeroA, _d.CocinaHomun.IdRecurso);

        await Assert.ThrowsAsync<NoEncontradoException>(() => _servicio.QuitarAsync(ViajeroB, _d.CocinaHomun.IdRecurso));
        await Assert.ThrowsAsync<ReglaNegocioException>(() => _servicio.QuitarAsync(ViajeroA, -1));

        await _servicio.QuitarAsync(ViajeroA, _d.CocinaHomun.IdRecurso);
        Assert.Empty(await _servicio.ListarIdsAsync(ViajeroA));

        await Assert.ThrowsAsync<NoEncontradoException>(() => _servicio.QuitarAsync(ViajeroA, _d.CocinaHomun.IdRecurso));
    }
}
