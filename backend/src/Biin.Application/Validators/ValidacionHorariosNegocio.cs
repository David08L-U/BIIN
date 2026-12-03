using Biin.Application.DTOs.Contenidos;
using Biin.Domain.Exceptions;

namespace Biin.Application.Validators;

/// <summary>Valida turnos semanales, incluidos cierres al día siguiente y el paso de sábado a domingo.</summary>
public static class ValidacionHorariosNegocio
{
    public static void Validar(IReadOnlyList<HorarioVisitaDto> horarios)
    {
        var intervalos = new List<(double Inicio, double Fin)>();
        const int semana = 7 * 24 * 60;
        foreach (var h in horarios)
        {
            if (h.DiaSemana is < 0 or > 6)
                throw new ReglaNegocioException("El día de la semana debe estar entre 0 y 6.");
            if (h.HoraApertura == h.HoraCierre)
                throw new ReglaNegocioException("La apertura y el cierre deben ser diferentes.");
            var inicio = h.DiaSemana * 1440 + h.HoraApertura.ToTimeSpan().TotalMinutes;
            var fin = h.DiaSemana * 1440 + h.HoraCierre.ToTimeSpan().TotalMinutes;
            if (fin <= inicio) fin += 1440;
            foreach (var (otroInicio, otroFin) in intervalos)
                foreach (var offset in new[] { -semana, 0, semana })
                    if (inicio < otroFin + offset && fin > otroInicio + offset)
                        throw new ReglaNegocioException("Los turnos semanales no deben superponerse.");
            intervalos.Add((inicio, fin));
        }
    }
}
