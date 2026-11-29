using Biin.Application.Interfaces;
using Biin.Application.Services;
using Microsoft.Extensions.DependencyInjection;

namespace Biin.Application;

public static class DependencyInjection
{
    /// <summary>Registra los servicios de negocio. Agrega aquí cada servicio nuevo.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<AuthService>();
        services.AddScoped<LimpiezaRegistrosPendientesService>();
        services.AddScoped<UsuariosService>();
        services.AddScoped<AdminUsuariosService>();
        services.AddScoped<IAutorizacionOperador, AutorizacionOperadorService>();
        services.AddScoped<IBitacoraAdmin, BitacoraAdminService>();
        services.AddScoped<CatalogosService>();
        services.AddScoped<NegociosService>();
        services.AddScoped<ColaboradorNegociosService>();
        services.AddScoped<EventosService>();
        services.AddScoped<LugaresService>();
        services.AddScoped<ExplorarService>();
        services.AddScoped<RecorridosService>();
        services.AddScoped<TarifasService>();
        services.AddScoped<UbicacionesService>();
        services.AddScoped<MapaRutaService>();
        services.AddScoped<RutasService>();
        services.AddScoped<CupoService>();
        services.AddScoped<ItinerariosService>();
        services.AddScoped<FavoritosService>();
        services.AddScoped<AdminContenidosService>();
        services.AddScoped<AdminRutasService>();
        services.AddScoped<AdminOperacionService>();
        services.AddScoped<AdminTarifasService>();
        services.AddScoped<AdminRecorridosService>();
        services.AddScoped<AdminGeografiaService>();
        services.AddScoped<BitacoraConsultaService>();
        return services;
    }
}
