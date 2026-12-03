import Volver from '../ui/Volver'
import { Link } from 'react-router'
import LogoBiin from '../ui/LogoBiin'

export default function PrivacidadPage() {
  return (
    <article className="pagina pagina--angosta" aria-labelledby="privacidad-titulo">
      <header style={{ marginBottom: '1.5rem' }}>
        <LogoBiin tamaño="compacto" />
        <h1 id="privacidad-titulo" style={{ marginTop: '0.75rem' }}>
          Política de Privacidad
        </h1>
        <p style={{ opacity: 0.75, fontSize: '0.92rem' }}>
          BIIN Yucatán · Última actualización: noviembre de 2026
        </p>
      </header>

      <section style={{ marginBottom: '1.25rem' }}>
        <h2>1. Información que recopilamos</h2>
        <p>
          BIIN Yucatán recopila únicamente los datos necesarios para ofrecer el servicio de
          planificación de viajes y consulta de rutas intermunicipales:
        </p>
        <ul>
          <li>
            <strong>Datos de cuenta:</strong> nombre y correo electrónico proporcionados al
            registrarte o al iniciar sesión con tu cuenta de Google.
          </li>
          <li>
            <strong>Contenido guardado por ti:</strong> itinerarios de viaje y lugares o rutas
            marcados como favoritos.
          </li>
        </ul>
      </section>

      <section style={{ marginBottom: '1.25rem' }}>
        <h2>2. Uso de la información</h2>
        <p>
          Utilizamos tu nombre y correo exclusivamente para autenticar tu sesión, sincronizar tus
          itinerarios y favoritos entre dispositivos, y enviarte códigos de verificación o
          recuperación de contraseña. No vendemos ni compartimos tus datos personales con terceros
          con fines comerciales.
        </p>
      </section>

      <section style={{ marginBottom: '1.25rem' }}>
        <h2>3. Inicio de sesión con Google</h2>
        <p>
          Al elegir continuar con Google, BIIN solicita únicamente tu nombre y dirección de correo
          electrónico verificada (permisos básicos <code>openid</code>, <code>email</code> y{' '}
          <code>profile</code>) para crear o acceder a tu cuenta sin almacenar tu contraseña de
          Google.
        </p>
      </section>

      <section style={{ marginBottom: '1.5rem' }}>
        <h2>4. Control de tus datos y contacto</h2>
        <p>
          Puedes actualizar tu información o desactivar tu cuenta en cualquier momento desde tu
          perfil en la aplicación. Si tienes dudas o deseas solicitar la eliminación de tus datos,
          escríbenos a{' '}
          <a href="mailto:biin.yucatan@gmail.com">biin.yucatan@gmail.com</a>.
        </p>
      </section>

      <nav aria-label="Navegación de privacidad" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
        <Volver to="/" nombre="Volver al inicio" />
        <Link to="/login">Iniciar sesión</Link>
      </nav>
    </article>
  )
}
