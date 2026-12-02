using Biin.Api.Configuration;
using Biin.Api.Extensions;
using Biin.Application.DTOs.Auth;
using Biin.Application.DTOs.Usuarios;
using Biin.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Biin.Api.Controllers;

/// <summary>CU-01 Gestionar cuenta y sesión.</summary>
[ApiController]
[Route("api/auth")]
public class AuthController(AuthService auth) : ControllerBase
{
    /// <summary>
    /// Registro de viajero, paso 1: manda un código al correo. La cuenta se crea al confirmarlo
    /// en <c>POST /api/auth/registro/verificar</c>; si el correo no existe, el código nunca llega.
    /// </summary>
    [AllowAnonymous]
    [HttpPost("registro")]
    [EnableRateLimiting(PoliticasRateLimit.Autenticacion)]
    [ProducesResponseType<RegistroPendienteResponse>(StatusCodes.Status202Accepted)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<RegistroPendienteResponse>> Registrar(RegistroRequest req, CancellationToken ct) =>
        Accepted(await auth.RegistrarAsync(req, ct));

    /// <summary>Registro de viajero, paso 2: confirma el código, crea la cuenta e inicia sesión.</summary>
    [AllowAnonymous]
    [HttpPost("registro/verificar")]
    [EnableRateLimiting(PoliticasRateLimit.Autenticacion)]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<AuthResponse>> VerificarRegistro(VerificarRegistroRequest req, CancellationToken ct)
    {
        var respuesta = await auth.VerificarRegistroAsync(req, ct);
        return CreatedAtAction(nameof(Yo), respuesta);
    }

    /// <summary>Manda otro código al correo de un registro pendiente; el anterior deja de servir.</summary>
    [AllowAnonymous]
    [HttpPost("registro/reenviar")]
    [EnableRateLimiting(PoliticasRateLimit.Autenticacion)]
    [ProducesResponseType<RegistroPendienteResponse>(StatusCodes.Status202Accepted)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<RegistroPendienteResponse>> ReenviarCodigo(ReenviarCodigoRequest req, CancellationToken ct) =>
        Accepted(await auth.ReenviarCodigoAsync(req, ct));

    [AllowAnonymous]
    [HttpPost("login")]
    [EnableRateLimiting(PoliticasRateLimit.Autenticacion)]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<AuthResponse> IniciarSesion(LoginRequest req, CancellationToken ct) =>
        auth.IniciarSesionAsync(req, ct);

    /// <summary>Indica si el inicio de sesión con Google está habilitado y devuelve el Client ID público.</summary>
    [AllowAnonymous]
    [HttpGet("google/config")]
    [ProducesResponseType<GoogleAuthConfigResponse>(StatusCodes.Status200OK)]
    public GoogleAuthConfigResponse ConfiguracionGoogle() =>
        auth.ObtenerConfiguracionGoogle();

    /// <summary>Inicia sesión (o crea cuenta de viajero) validando un token de Google (CU-01, RF01).</summary>
    [AllowAnonymous]
    [HttpPost("google")]
    [EnableRateLimiting(PoliticasRateLimit.Autenticacion)]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public Task<AuthResponse> IniciarSesionGoogle(LoginGoogleRequest req, CancellationToken ct) =>
        auth.IniciarSesionConGoogleAsync(req, ct);

    /// <summary>Datos completos del usuario dueño del token, incluyendo roles y rutas operadas.</summary>
    [Authorize]
    [HttpGet("yo")]
    [ProducesResponseType<PerfilUsuarioDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public Task<PerfilUsuarioDto> Yo(CancellationToken ct) =>
        auth.ObtenerActualAsync(User.IdUsuario(), ct);

    /// <summary>Cierra la sesión revocando el token actual hasta su expiración (CU-01, RF01).</summary>
    [Authorize]
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public IActionResult CerrarSesion()
    {
        auth.CerrarSesion(User.Jti(), User.ExpiraEnUtc());
        return NoContent();
    }

    /// <summary>Cambia la contraseña del usuario autenticado y revoca el token previo (CU-01, RNF04).</summary>
    [Authorize]
    [HttpPut("contrasena")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> CambiarContrasena(CambiarContrasenaRequest req, CancellationToken ct)
    {
        await auth.CambiarContrasenaAsync(User.IdUsuario(), req, User.Jti(), User.ExpiraEnUtc(), ct);
        return NoContent();
    }

    /// <summary>Solicita un código al correo para restablecer una contraseña olvidada (RF01, CU-01).</summary>
    [AllowAnonymous]
    [HttpPost("recuperar-contrasena")]
    [EnableRateLimiting(PoliticasRateLimit.Autenticacion)]
    [ProducesResponseType<RecuperacionIniciadaResponse>(StatusCodes.Status202Accepted)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<RecuperacionIniciadaResponse>> SolicitarRecuperacion(
        SolicitarRecuperacionRequest req, CancellationToken ct) =>
        Accepted(await auth.SolicitarRecuperacionContrasenaAsync(req, ct));

    /// <summary>Verifica que el código de recuperación sea válido antes de pedir la nueva contraseña (RF01, CU-01).</summary>
    [AllowAnonymous]
    [HttpPost("recuperar-contrasena/verificar-codigo")]
    [EnableRateLimiting(PoliticasRateLimit.Autenticacion)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> VerificarCodigoRecuperacion(
        VerificarCodigoRecuperacionRequest req, CancellationToken ct)
    {
        await auth.VerificarCodigoRecuperacionAsync(req, ct);
        return NoContent();
    }

    /// <summary>Confirma el código de recuperación, guarda la nueva contraseña y revoca sesiones previas (RF01, CU-01).</summary>
    [AllowAnonymous]
    [HttpPost("recuperar-contrasena/confirmar")]
    [EnableRateLimiting(PoliticasRateLimit.Autenticacion)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ConfirmarRecuperacion(
        ConfirmarRecuperacionRequest req, CancellationToken ct)
    {
        await auth.ConfirmarRecuperacionContrasenaAsync(req, ct);
        return NoContent();
    }
}
