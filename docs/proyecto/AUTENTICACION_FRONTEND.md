# Estado de acceso y registro en el frontend

El acceso con correo y el registro usan los servicios existentes `POST /api/auth/login` y `POST /api/auth/registro`. Ambos esperan una respuesta compatible con `AuthResponse` (`token`, `expiraEn` y `usuario`). La ruta protegida conserva el destino completo (`pathname`, búsqueda y hash) al enviar a Login; alternar Login/Registro preserva ese destino.

El contrato TypeScript actual de registro solo acepta `nombre`, `correo` y `contrasena`. El formulario pide nombre y apellido por separado y envía el nombre compuesto en `nombre`; el backend no expone un campo de apellido independiente, así que el frontend no puede afirmar que lo almacena por separado.

## Sesión y datos

El frontend conserva el JWT en `localStorage` bajo `biin.token`; no guarda la contraseña. Al iniciar la aplicación consulta `GET /api/auth/yo` con el token para restaurar la identidad. Una respuesta 401 elimina el token vencido/rechazado. Un error de red o del servidor conserva el token y bloquea el contenido protegido hasta poder reintentar o cerrar sesión; no se interpreta una interrupción como una sesión caducada. El JWT emitido expira según `Jwt:MinutosExpiracion` (120 minutos en la configuración incluida) y el backend valida su firma y vigencia.

El backend existente crea la cuenta en PostgreSQL, almacena el nombre completo, el correo normalizado, el hash BCrypt de la contraseña y la relación de rol viajero; nunca almacena la contraseña en texto claro. `GET /api/auth/yo` devuelve la identidad y roles asociados al token. Los itinerarios de Mi viaje siguen guardándose únicamente en el almacenamiento local separado por `idUsuario`; no se sincronizan con PostgreSQL.

Para ejecutar la API local se requiere `backend/src/Biin.Api/appsettings.Development.json` ignorado por Git, con `ConnectionStrings:Biin` apuntando a una base BIIN existente y `Jwt:Clave` de al menos 32 caracteres. Mantén esos valores locales y no los compartas ni los agregues al repositorio. PostgreSQL debe estar iniciado y la base/esquema de BIIN deben estar previamente provisionados por el proceso del equipo. Esta tarea no crea ni borra bases ni ejecuta scripts destructivos. El proxy de Vite espera la API en `http://localhost:5080`.

La prueba automatizada del flujo de identidad usa respuestas HTTP simuladas; no equivale a un registro ni inicio de sesión contra PostgreSQL. En el entorno revisado no está presente el archivo de configuración de desarrollo ni hay API escuchando en el puerto 5080, por lo que el flujo real queda pendiente de configurar y ejecutar localmente.

## Integraciones y cuenta conectada

- **Redirección por rol:** al iniciar sesión sin una ruta de retorno específica, el frontend redirige a `/admin` (administrador), `/cupo` (operador) o `/` (viajero), y muestra acceso directo a su panel en la navegación principal. Los visitantes sin sesión navegan libremente por Inicio, Rutas, Explorar y Recorridos (RF01).
- **Recuperación de contraseña:** conectada en dos pasos desde `LoginPage` contra `POST /api/auth/recuperar-contrasena` y `POST /api/auth/recuperar-contrasena/confirmar`.
- **Gestión de perfil:** `PerfilPage` permite editar nombre/correo (`PUT /api/usuarios/perfil`), cambiar contraseña (`PUT /api/auth/contrasena`) y desactivar la cuenta confirmando la clave actual (`DELETE /api/usuarios/perfil`).
- **Google:** sigue pendiente de integración OAuth (el botón informa claramente ese estado).
