# Mérida: cuatro contenidos verificados

Consulta de fuentes: **3 de diciembre de 2026**. Alcance: CU-05, CU-07 y CU-13. Mérida es la localidad `1` del municipio `1` en la base vigente; no se clasifica como Pueblo Mágico.

## Inventario previo y resultado

Antes de la carga había 23 recursos, 17 ubicaciones, 22 fotografías y cuatro recorridos sugeridos. Los cuatro candidatos, incluidos nombres alternativos sin acentos y «Casa de los Montejo» y «La Chaya Maya Casona», no tenían registro de lugar o negocio en Mérida. Había tres ubicaciones de Mérida asociadas a terminales, que se conservaron. No había recorrido con `id_localidad_base = 1`.

| Recurso | Registro previo | Acción y valores previos | Resultado |
| --- | --- | --- | --- |
| Museo Casa Montejo | Ninguno | Recurso, ubicación, foto, categoría y horarios nuevos; valores previos inexistentes | Recurso `24`, ubicación `18`, fotografía `23`, publicado |
| Parque de Santa Lucía | Ninguno | Recurso, ubicación y foto nuevos; valores previos inexistentes | Recurso `25`, ubicación `19`, fotografía `24`, publicado |
| Gran Museo del Mundo Maya | Ninguno | Recurso, ubicación, foto, categoría y horarios nuevos; valores previos inexistentes | Recurso `26`, ubicación `20`, fotografía `25`, publicado |
| La Chaya Maya Casona, calle 55 | Ninguno | Recurso, ubicación, foto, categoría y horarios nuevos; valores previos inexistentes | Recurso `27`, ubicación `21`, fotografía `26`, publicado |

La carga reproducible está en [`database/seed/real/003_merida_cuatro_lugares.sql`](../../database/seed/real/003_merida_cuatro_lugares.sql). Se ejecutó en una transacción contra Supabase `vizaggvwzxbjyvxgrfks`. Reutiliza las categorías `Museo` (`16`) y `Comida regional` (`3`). El catálogo vigente no tiene categoría de parque o espacio público: el parque aparece por tipo `lugar`, con lista de categorías vacía. No se creó una categoría nueva. En registros existentes, el script solo completa campos `NULL` y añade relaciones ausentes; no cambia estados existentes. En esta ejecución no se reutilizó ningún recurso, así que no se sobrescribió ningún valor anterior.

## Verificación de los lugares

Las coordenadas son **puntos cartográficos aproximados** del lugar, no mediciones de acceso o entrada. Las ubicaciones y los horarios se muestran en hora de Yucatán.

### Museo Casa Montejo — lugar, Museo

- Dirección: Calle 63 No. 506, Centro, Mérida, C.P. 97000. Coordenadas: `20.96639, -89.62400`.
- El operador [Fomento Cultural Banamex](https://fomentoculturalbanamex.org/casaMontejo.html) confirma que el museo de sitio funciona, entrada libre, martes a sábado 10:00–18:00 y domingos 10:00–14:00. Publica visitas guiadas gratuitas. [Banamex](https://www.banamex.com/compromiso-social/sedes/casa-montejo) confirma la función de museo y salas de exposición. El [punto cartográfico](https://mapcarta.com/es/35965696) corresponde al inmueble. El operador publica el contacto general `(+52) 999 253 6732`; el esquema de `lugares` carece de campo de teléfono, por lo que no se cargó.
- Foto específica de la fachada: [Travel4Brews, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Museo_Casa_Montejo_in_Merida_Yucatan_December_2017_01.jpg), **CC BY 2.0**. Fotografía de archivo de 2017, sin modificaciones. Texto alternativo y crédito en la ficha.

### Parque de Santa Lucía — lugar

- Dirección: Calle 60 por 55, Centro, Mérida. Centro cartográfico aproximado: `20.97117, -89.62258`.
- El [Ayuntamiento de Mérida](https://merida.gob.mx/internet/puntos-internet.php) lo registra como parque público en esa dirección; [Capital Cultural](https://www.merida.gob.mx/capitalcultural/) confirma su uso cultural actual. [OpenStreetMap, vía Mapcarta](https://mapcarta.com/es/W1299206230), aporta el centro del parque. No se publicó horario ni costo del parque: las horas y gratuidades de actividades municipales no son condiciones permanentes del espacio.
- Foto específica del parque: [edenpictures, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Parque_de_Santa_Lucia,_M%C3%A9rida,_Yucat%C3%A1n_Junio_2024.jpg), **CC BY 2.0**. Fotografía de archivo de 2024, sin modificaciones.

### Gran Museo del Mundo Maya — lugar, Museo

- Dirección: Calle 60 Norte No. 299 E, Unidad Revolución Cordemex, Mérida, C.P. 97110. Punto cartográfico aproximado: `21.03471, -89.62852`.
- La [página oficial del museo](https://www.granmuseodelmundomaya.com.mx/contacto) confirma miércoles a lunes 09:00–17:00, entrada general a sala permanente de **$200 MXN**, descuentos y gratuidades para ciertos visitantes, salas temporales de entrada libre y contacto público `(999) 341-04-30 ext. 1003 y 1027`, `visitas@granmuseodelmundomaya.com.mx`. [Planea tu visita](https://www.granmuseodelmundomaya.com.mx/planea-tu-visita) describe las salas Mayas de Hoy, de Ayer y Ancestrales. [OpenStreetMap, vía Mapcarta](https://mapcarta.com/es/W533677673), ubica el inmueble. El teléfono y correo quedan documentados aquí porque `lugares` no tiene esos campos.
- Foto específica del acceso al museo: [ProtoplasmaKid, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gran_Museo_del_Mundo_Maya_02.jpg), **CC BY-SA 4.0**. Fotografía de archivo de 2025, sin modificaciones.

### La Chaya Maya Casona — negocio, Comida regional

- **Solo sucursal Casona**: Calle 55 No. 510 entre 60 y 62, Centro, Mérida, C.P. 97000. Coordenadas aproximadas: `20.97095, -89.62316`, del [nodo OpenStreetMap de esa dirección](https://mapcarta.com/es/N3247214390).
- La [guía de turismo de Mérida](https://visitmerida.mx/que-hacer/c403) distingue Casona de la sucursal de calle 62 y publica para Casona lunes a domingo **07:30–23:00**. El número 510 también aparece en la fachada de la fotografía. No se cargaron precios ni teléfono porque no se verificó una tarifa o contacto exclusivo de esta sucursal; los importes de otras sucursales o eventos no se trasladan aquí.
- Foto específica de la fachada `510`: [edenpictures, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:La_Chaya_Maya,_exterior,_M%C3%A9rida,_Yucat%C3%A1n_June_2024.jpg), **CC BY 2.0**. Fotografía de archivo de 2024, sin modificaciones. Se verificó visualmente el número de la entrada.

Las cuatro URL de miniatura guardadas en `fotografias.url_archivo` respondieron `200 image/jpeg` el día de la consulta. El frontend utiliza esa URL en listado y detalle; los créditos y enlaces de licencia figuran en `recursos.descripcion` siguiendo el mecanismo existente.

## Recorrido y comprobación

Se creó **un** recorrido publicado, ID `5`: *Mérida centro: museo, parque y cocina yucateca*. Etapas: recurso `24` (45 min estimados), `25` (30 min) y `27` (75 min). Es una propuesta a pie para martes a domingo dentro del horario del Museo Casa Montejo; las duraciones y desplazamientos son estimados, y el consumo se paga aparte. El Gran Museo del Mundo Maya permanece consultable individualmente por su distancia del centro. No se creó transporte ni se añadieron otros sitios.

Después de la carga hay 27 recursos, 21 ubicaciones, 26 fotografías y cinco recorridos: aumentos exactos de cuatro, cuatro, cuatro y uno. Lugares pasó de ocho a once, negocios de tres a cuatro. Los demás destinos y recorridos conservaron sus registros. La carga no contiene instrucciones para tablas de usuarios, transporte, favoritos, opiniones ni itinerarios personales; los únicos triggers de actualización pertinentes se limitan a `recursos` y `recorridos_sugeridos` de las filas nuevas.

La API pública respondió `200` para `/api/catalogos/localidades?busqueda=Mérida`, su variante `Merida`, `/api/lugares?idLocalidad=1`, `/api/negocios?idLocalidad=1`, `/api/explorar?idLocalidad=1`, los cuatro detalles y `/api/recorridos/5`. Los listados de Lugares y Negocios devolvieron solo los recursos de la localidad `1`, cada uno con `fotoPrincipal`; los detalles incluyeron fotos, direcciones y categorías. El recorrido devolvió las tres etapas en orden, disponibles y con coordenadas y foto. `/api/explorar` expone los cuatro recursos y el frontend obtiene cada portada del detalle al entrar en pantalla.

Las rutas publicadas `12` (Homún a Mérida), `14` (Izamal a Mérida) y `16` (Valladolid a Mérida) terminan en la localidad `1`. La tarjeta existente de itinerario consulta los recorridos de la localidad de la última parada; por ello puede enlazar al recorrido `5` sin modificar rutas. La comprobación visual a 360 px y escritorio quedó pendiente: el control del navegador se detuvo porque no pudo verificar la URL de la ventana de Chrome. Las pruebas de componentes, lint y build se ejecutaron localmente; no se hicieron escrituras personales de prueba.
