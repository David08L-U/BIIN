# Cómo ejecutar BIIN desde cero

Guía paso a paso para levantar el proyecto en local después de descargar o cambiar de rama.

## 1. Requisitos previos

Asegúrate de tener instalado y funcionando:

- **.NET SDK 10** o superior (`dotnet --version`)
- **Node.js 22** o superior y **npm** (`node --version`, `npm --version`)
- **PostgreSQL 16** o superior con el servicio en ejecución (`psql --version`)
- **PowerShell** (PowerShell 7 `pwsh` o Windows PowerShell 5.1 `powershell`)

> Si usas una instalación portable de PostgreSQL o `psql` no está en tu `PATH`, define la ruta antes de correr los scripts de base de datos:
> ```powershell
> $env:BIIN_PG_BIN = "C:\ruta\a\pgsql\bin"
> ```

---

## 2. Configuración local del backend

Copia la plantilla `backend/src/Biin.Api/appsettings.Development.example.json` como `backend/src/Biin.Api/appsettings.Development.json`:

```powershell
Copy-Item backend/src/Biin.Api/appsettings.Development.example.json backend/src/Biin.Api/appsettings.Development.json
```

Edita `backend/src/Biin.Api/appsettings.Development.json` con tus datos locales:

| Clave | Qué poner |
|---|---|
| `ConnectionStrings:BiinAdmin` | La contraseña de tu usuario `postgres` local. Solo la usan los scripts de `database/`. |
| `ConnectionStrings:Biin` | Una contraseña para `biin_app` (el usuario con el que se conecta la API; el script lo crea con esa contraseña). |
| `Jwt:Clave` | Una clave aleatoria de al menos 32 caracteres. |
| `Correo:Servidor`, `Correo:Usuario`, `Correo:Contrasena` | *(Opcional en local)* SMTP para enviar códigos de registro. Si se deja vacío, el código aparece en la consola del backend. |

> `appsettings.Development.json` está ignorado en Git. Nunca pongas credenciales reales en el archivo `.example`.

---

## 3. Crear la base de datos y cargar datos de demostración

Este script crea la base `biin`, las 31 tablas, vistas, triggers, catálogos, el usuario `biin_app` y los datos de prueba (rutas, salidas, lugares, negocios, eventos y recorridos sugeridos):

```powershell
powershell -File ./database/crear_bd.ps1 -Demo
```

*(Si usas PowerShell 7 puedes cambiar `powershell -File` por `pwsh`.)*

### Otros comandos útiles de base de datos

- **Verificar que la base quedó completa:**
  ```powershell
  powershell -File ./database/verificar_bd.ps1
  ```
- **Si ya tenías la base creada y solo quieres actualizarla sin perder datos:**
  ```powershell
  powershell -File ./database/actualizar_bd.ps1
  ```
- **Recrear la base desde cero** (borra todo y vuelve a crear):
  ```powershell
  powershell -File ./database/crear_bd.ps1 -Recrear -Demo
  ```
- **Quitar solo los datos `[DEMO]`:**
  ```powershell
  powershell -File ./database/cargar_demo.ps1 -Borrar
  ```
- **Respaldar y restaurar:**
  ```powershell
  powershell -File ./database/respaldar_bd.ps1
  powershell -File ./database/restaurar_bd.ps1
  ```

---

## 4. Crear una cuenta para iniciar sesión

Los viajeros pueden registrarse desde la app, pero para tener acceso inmediato como administrador (o crear operadores/colaboradores) ejecuta:

```powershell
powershell -File ./database/crear_usuario.ps1 -Correo admin@biin.test -Nombre "Admin Demo" -Rol administrador
```

El script te pedirá la contraseña en pantalla (mínimo 8 caracteres).

Para probar el reporte de cupo como operador con las rutas de demostración:

```powershell
powershell -File ./database/crear_usuario.ps1 -Correo operador@biin.test -Nombre "Operador Demo" -Rol operador -Rutas DEMO-MER-HOM,DEMO-HOM-MER
```

> **Sobre el registro de viajeros en local:** al crear cuenta desde la app se envía un código de 6 dígitos (válido 15 minutos, 5 intentos). Sin SMTP configurado, el código aparece en la consola de la API en la línea `[DESARROLLO] ... Código para ...`. Si quieres probar el registro con correos ficticios `@biin.test`, agrega `"VerificacionCorreo": { "ValidarDominio": false }` en `appsettings.Development.json`.

---

## 5. Ejecutar el backend

En una terminal desde la raíz del repositorio:

```powershell
dotnet run --project backend/src/Biin.Api --urls http://localhost:5080
```

Comprueba que todo esté conectado abriendo http://localhost:5080/api/salud. Debe responder algo como:

```json
{"api":"ok","baseDeDatos":"ok","roles":4}
```

- Especificación OpenAPI: http://localhost:5080/openapi/v1.json
- Ejemplos de endpoints: `backend/src/Biin.Api/Biin.Api.http` y colecciones en `postman/`.

---

## 6. Instalar dependencias y ejecutar el frontend

En **otra terminal**, desde la raíz del repositorio:

```powershell
npm install --prefix frontend
npm run dev --prefix frontend
```

Abre http://localhost:5173 en tu navegador. Las peticiones a `/api` se redirigen automáticamente al backend en `http://localhost:5080`. Así, el login consulta la misma base local donde `crear_usuario.ps1` crea las cuentas.

Para usar otra API, copia `frontend/.env.example` a `frontend/.env.local`, cambia `BIIN_API_TARGET` y reinicia Vite. Por ejemplo, puedes apuntarlo a `https://biin-api-h1l0.onrender.com`; en ese caso solo reconocerá cuentas creadas en la base de esa API. Si el correo ya existía al ejecutar `crear_usuario.ps1`, el script agrega el rol y conserva la contraseña anterior.

---

## 7. Ejecutar pruebas (opcional)

- **Backend (unitarias):**
  ```powershell
  dotnet test backend/Biin.slnx
  ```
- **Backend (incluyendo pruebas contra PostgreSQL `[FactBd]`):**
  ```powershell
  $env:BIIN_PRUEBAS_BD = "Host=localhost;Port=5432;Database=biin;Username=biin_app;Password=LA_DE_TU_APPSETTINGS"
  dotnet test backend/Biin.slnx
  ```
- **Frontend:**
  ```powershell
  npm test --prefix frontend
  ```
- **Pruebas SQL de la base de datos (no dejan datos):**
  ```powershell
  psql -U postgres -d biin -f database/pruebas/001_reglas.sql -f database/pruebas/002_busqueda_vistas.sql -f database/pruebas/003_registros_pendientes.sql
  ```
