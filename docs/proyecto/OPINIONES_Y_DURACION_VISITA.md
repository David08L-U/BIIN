# Opiniones y duraciones de visita

Las opiniones y el guardado de estancias fijas quedan pendientes de validación en un entorno de pruebas y de publicación. Las conexiones en van quedan pendientes de un contrato que use salidas y cupos publicados. La compilación y las pruebas con datos simulados no verifican estos flujos en producción.

## Opiniones

La migración incremental `database/schema/007_opiniones_viajeros.sql` es una propuesta para revisión. Crea una opinión por cuenta y recurso, y una colección separada para sus fotos. Las imágenes se decodifican y se vuelven a codificar como JPEG sin metadatos antes de almacenarlas en PostgreSQL. La escritura de opinión y fotos es atómica. La API exige rol viajero, verifica el recurso publicado y determina la propiedad a partir de la sesión.

El contrato bajo `/api/explorar/{idRecurso}/opiniones` ofrece GET paginado, POST, PUT y DELETE propios, y GET `fotos/{idFoto}`. GET incluye promedio, cantidad y la opinión propia, incluso si está en otra página. POST y PUT reciben formularios multipart con `comentario`, `estrellas`, `fotos` y, para editar, `conservarFotos`. Una calificación requiere un entero de 1 a 5. El límite es de tres imágenes JPEG o PNG de 2 MiB y 12 megapíxeles cada una. Las respuestas públicas solo identifican al autor por su nombre.

Para desplegar, el equipo debe revisar la migración, los permisos del rol de aplicación del entorno y los límites de almacenamiento y publicación. Validar primero en una base de pruebas con dos cuentas de viajero y una sin ese rol. Verificar acceso cruzado, duplicados concurrentes, imágenes truncadas y eliminación en cascada. Aplicar la migración antes de publicar el backend que la usa y actualizar las herramientas de creación y verificación de esquema al incorporar formalmente la propuesta.

## Duraciones

La creación de una visita abre el formulario compartido en `/recorridos`. El selector toma las localidades del catálogo de la API y el planificador carga los recorridos publicados para la localidad seleccionada. Los enlaces desde una ruta conservan el destino de su última parada. El borrador se conserva en la URL al cambiar de modo, recargar o volver del acceso.

La API publicada puede clonar un recorrido a partir de una hora inicial, pero encadena las etapas desde el inicio y no recibe ventanas por jornada, secuencia personalizada en la misma operación ni selección de transporte de ida o regreso. Una fecha final de dos días por sí sola no genera dos jornadas.

La interfaz calcula una vista previa de 4 horas, 8 horas o dos jornadas consecutivas de 8 horas, con la hora local de Yucatán. Conserva duración, fechas y selección en la URL. Usa las duraciones publicadas y estima el traslado local cuando hay coordenadas. Señala las actividades que quedan fuera de la ventana o carecen de datos. Guarda itinerarios por el flujo vigente cuando el usuario elige «Sin duración fija».

El cambio para revisión agrega `GET /api/itinerarios/por-jornadas/v1` con respuesta `{"version":1}` y `POST /api/itinerarios/por-jornadas/v1/desde-recorrido/{idRecorrido}` para el rol viajero. El POST recibe `nombre`, `inicio` (fecha en Yucatán), `horaInicioLocal` (`HH:mm:ss`), `modalidad` (`medio-dia`, `dia-completo` o `fin-de-semana`), `modo` y, cuando corresponda, `idRuta`. En modo `personalizado`, `ordenesEtapas` contiene los órdenes publicados en la secuencia elegida. El modo `recomendado` toma las etapas disponibles del recorrido.

La API comprueba fecha, hora, destino, horarios publicados y traslados entre etapas. El POST devuelve 201 con `itinerario` y `jornadas` (fecha, hora local de inicio, minutos disponibles y actividades) después de una sola escritura. Los conflictos devuelven 400 antes de insertar. El detalle y la descarga de viajes existentes siguen disponibles por el contrato anterior. La interfaz solo habilita el guardado tras confirmar la versión y abre el itinerario con el identificador de la respuesta.

Esta versión programa las visitas y sus traslados locales. Usar una ruta para entrar al planificador identifica el destino. La contratación de van y la selección de conexiones quedan fuera de este contrato. Para incorporarlas se necesitan salidas y cupo publicados en ambos sentidos, con llegada para la primera jornada y regreso al final de la segunda. El contrato no asigna hospedaje.
