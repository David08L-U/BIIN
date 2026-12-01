# Datos reales y mapa de BIIN

La carga `BIIN-REAL-RECORRIDOS-20261130-B` se aplicó directamente a Supabase. El SQL de `database/seed/real/002_recorridos_y_foto_kinich.sql` es repetible por lote; no necesita volver a ejecutarse para esta instalación.

## Datos publicados

- Fotografía de archivo de Restaurante Kinich (abril de 2021), de Sharon Hahn Darlin, CC BY 2.0. Los créditos están en la ficha y en la bitácora.
- Cuatro propuestas editoriales de BIIN: Izamal, Valladolid, Homún y Tekit. Utilizan únicamente lugares y negocios publicados, con fuentes en la bitácora. Las duraciones son sugerencias de visita y excluyen traslados.
- No se registraron unidades, capacidades, salidas, precios ni horarios de transporte sin confirmación operativa. Las fuentes antiguas y los horarios de otros operadores no se trasladaron a estas rutas.
- Las rutas de Tekit y Ticul continúan pendientes de paraderos.

## Corrección del mapa

Trazabilidad: RF03 / HU03 / CU-03; actividad 10 (rutas y mapas).

Antes, los dos servicios de transporte devolvían las paradas como `puntosRecorrido` cuando no había geometría. El frontend dibujaba una línea y omitía el aviso de ausencia de trazo.

Con esta corrección, `GET /api/rutas/{id}` y `GET /api/rutas/{id}/mapa` mantienen las paradas y devuelven `puntosRecorrido: []` si la base no contiene geometría. Leaflet muestra los marcadores y un aviso explícito. Los puntos publicados se siguen devolviendo en su orden.

No se calculó ni se guardó un recorrido supuesto del transportista. Una futura integración de ruteo por carretera deberá identificar sus resultados como estimados y distinguirlos del trayecto confirmado por el operador.

## Validación

Las comprobaciones de base verifican etapas publicadas, localidades, orden, duraciones positivas, licencia de la foto y conteos. Las pruebas incluidas cubren ausencia de geometría, conservación y orden de geometría existente, marcadores sin línea y aviso visible.

Validación local completada: 12 pruebas del backend (MapaRutaServiceTests y RutasServiceTests), 16 pruebas del frontend (mapaPublicado y detalleRuta), lint y compilación del frontend. Se verificó también que el parche aplica sobre el commit base y no contiene errores de espacios.

Se incluye un flujo de GitHub Actions para repetir las comprobaciones sin credenciales de producción. Los cambios se proponen desde `feature/aaron-mapa-recorridos-reales`. Antes de integrar, completar la revisión visual a 360 px y escritorio y la revisión del PR por el equipo. El cambio llegará a Netlify y Render después de integrar la rama y completar ambos despliegues.

## Fuentes

- Foto: https://commons.wikimedia.org/wiki/File:Restaurante_Kinich,_Izamal,_Yucatan,_Mexico_-_Abril_2021.jpg
- Licencia: https://creativecommons.org/licenses/by/2.0/
- Horario de Kinich: https://www.restaurantekinich.com/
- Zona arqueológica de Izamal: https://lugares.inah.gob.mx/es/node/4422
- Cenotes Santa Bárbara: https://cenotessantabarbara.com/
- La bitácora de los recursos base contiene las demás fuentes por lugar.
