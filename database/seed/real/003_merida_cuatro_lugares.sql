-- CU-05, CU-07, CU-13. Ejecutar una vez contra el proyecto verificado.
-- Repetible: conserva campos no vacíos y cambios posteriores. No modifica el esquema.
BEGIN;
DO $carga$
DECLARE
  item record;
  recurso_id integer;
  ubicacion_id integer;
  coincidencias integer;
  nuevo boolean;
  dia integer;
  categoria_id integer;
  localidad_id integer;
  municipio_id integer;
  recorrido_id integer;
BEGIN
  PERFORM pg_advisory_xact_lock(20261203, 4);
  SELECT l.id_localidad, m.id_municipio INTO localidad_id, municipio_id
    FROM public.localidades l JOIN public.municipios m USING (id_municipio)
    WHERE public.f_normalizar(l.nombre) = 'merida' AND public.f_normalizar(m.nombre) = 'merida';
  IF localidad_id IS NULL THEN RAISE EXCEPTION 'No existe localidad y municipio Mérida'; END IF;

  FOR item IN SELECT * FROM (VALUES
    ('casa', 'lugar', 'Museo Casa Montejo',
     'Casa señorial del siglo XVI con museo de sitio y salas de exposición. Permite conocer la historia de la familia Montejo y la vida doméstica de otra época.' || chr(10) || chr(10) ||
     'Fotografía: Travel4Brews — CC BY 2.0. Licencia: https://creativecommons.org/licenses/by/2.0/. Original: https://commons.wikimedia.org/wiki/File:Museo_Casa_Montejo_in_Merida_Yucatan_December_2017_01.jpg. Fotografía de archivo de 2017; sin modificaciones.',
     'Calle 63 No. 506, Centro, Mérida, Yucatán, C.P. 97000. Punto cartográfico aproximado.', 20.96639::numeric, -89.62400::numeric,
     'Museo', 0::numeric, 'Entrada libre. Visitas guiadas gratuitas en horarios anunciados por Fomento Cultural Banamex.', NULL::text,
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Museo_Casa_Montejo_in_Merida_Yucatan_December_2017_01.jpg/960px-Museo_Casa_Montejo_in_Merida_Yucatan_December_2017_01.jpg',
     'Fachada del Museo Casa Montejo en el centro de Mérida; fotografía de archivo.'),
    ('parque', 'lugar', 'Parque de Santa Lucía',
     'Plaza pública del centro histórico de Mérida. Es un espacio para pasear y disfrutar de la vida cultural de la ciudad; la programación de actividades se consulta aparte.' || chr(10) || chr(10) ||
     'Fotografía: edenpictures — CC BY 2.0. Licencia: https://creativecommons.org/licenses/by/2.0/. Original: https://commons.wikimedia.org/wiki/File:Parque_de_Santa_Lucia,_M%C3%A9rida,_Yucat%C3%A1n_Junio_2024.jpg. Fotografía de archivo de 2024; sin modificaciones.',
     'Parque de Santa Lucía, Calle 60 por 55, Centro, Mérida, Yucatán. Centro cartográfico aproximado.', 20.97117::numeric, -89.62258::numeric,
     NULL::text, NULL::numeric, 'Espacio público. La programación cultural y sus condiciones pueden cambiar.', NULL::text,
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Parque_de_Santa_Lucia%2C_M%C3%A9rida%2C_Yucat%C3%A1n_Junio_2024.jpg/960px-Parque_de_Santa_Lucia%2C_M%C3%A9rida%2C_Yucat%C3%A1n_Junio_2024.jpg',
     'Vista del Parque de Santa Lucía en Mérida; fotografía de archivo.'),
    ('maya', 'lugar', 'Gran Museo del Mundo Maya',
     'Museo dedicado a la cultura maya, con salas sobre los mayas de hoy, de ayer y ancestrales. Su exposición permanente presenta historia, memoria y expresiones culturales.' || chr(10) || chr(10) ||
     'Fotografía: ProtoplasmaKid — CC BY-SA 4.0. Licencia: https://creativecommons.org/licenses/by-sa/4.0/. Original: https://commons.wikimedia.org/wiki/File:Gran_Museo_del_Mundo_Maya_02.jpg. Fotografía de archivo de 2025; sin modificaciones.',
     'Calle 60 Norte No. 299 E, Unidad Revolución Cordemex, Mérida, Yucatán, C.P. 97110. Punto cartográfico aproximado.', 21.03471::numeric, -89.62852::numeric,
     'Museo', 200::numeric, 'Tarifa general de sala permanente: $200 MXN. El museo publica descuentos y gratuidades sujetos a acreditación; confirmar tarifa aplicable. Exposiciones temporales: entrada libre según su sitio oficial.', NULL::text,
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Gran_Museo_del_Mundo_Maya_02.jpg/960px-Gran_Museo_del_Mundo_Maya_02.jpg',
     'Acceso al Gran Museo del Mundo Maya en Mérida; fotografía de archivo.'),
    ('chaya', 'negocio', 'La Chaya Maya Casona — Calle 55',
     'Restaurante de cocina yucateca en la sucursal Casona del centro de Mérida, junto al Parque de Santa Lucía. Ofrece platillos tradicionales de la región.' || chr(10) || chr(10) ||
     'Fotografía: edenpictures — CC BY 2.0. Licencia: https://creativecommons.org/licenses/by/2.0/. Original: https://commons.wikimedia.org/wiki/File:La_Chaya_Maya,_exterior,_M%C3%A9rida,_Yucat%C3%A1n_June_2024.jpg. Fotografía de la sucursal Casona de 2024; sin modificaciones.',
     'La Chaya Maya Casona, Calle 55 No. 510 entre 60 y 62, Centro, Mérida, Yucatán, C.P. 97000.', 20.97095::numeric, -89.62316::numeric,
     'Comida regional', NULL::numeric, NULL::text, NULL::text,
     'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/La_Chaya_Maya%2C_exterior%2C_M%C3%A9rida%2C_Yucat%C3%A1n_June_2024.jpg/960px-La_Chaya_Maya%2C_exterior%2C_M%C3%A9rida%2C_Yucat%C3%A1n_June_2024.jpg',
     'Entrada de La Chaya Maya Casona, número 510 de la calle 55 en Mérida; fotografía de archivo.')
  ) AS v(clave,tipo,titulo,descripcion,direccion,latitud,longitud,categoria,costo,condiciones,telefono,foto,alt) LOOP
    SELECT count(*), min(r.id_recurso) INTO coincidencias, recurso_id
      FROM public.recursos r
      WHERE r.tipo = item.tipo AND (
        (item.clave = 'casa' AND public.f_normalizar(r.titulo) LIKE '%casa%montejo%') OR
        (item.clave = 'parque' AND public.f_normalizar(r.titulo) LIKE '%parque%santa lucia%') OR
        (item.clave = 'maya' AND public.f_normalizar(r.titulo) LIKE '%gran museo%maya%') OR
        (item.clave = 'chaya' AND public.f_normalizar(r.titulo) LIKE '%chaya maya%'));
    IF coincidencias > 1 THEN RAISE EXCEPTION 'Posibles duplicados para %', item.titulo; END IF;
    nuevo := coincidencias = 0;
    IF NOT nuevo THEN
      SELECT coalesce(l.id_ubicacion,n.id_ubicacion) INTO ubicacion_id
        FROM public.recursos r LEFT JOIN public.lugares l USING (id_recurso)
        LEFT JOIN public.negocios n USING (id_recurso) WHERE r.id_recurso = recurso_id;
      IF ubicacion_id IS NOT NULL AND NOT EXISTS
        (SELECT 1 FROM public.ubicaciones WHERE id_ubicacion = ubicacion_id AND id_localidad = localidad_id)
        THEN RAISE EXCEPTION 'El recurso % está vinculado a otra localidad', recurso_id; END IF;
      IF item.clave = 'chaya' AND ubicacion_id IS NOT NULL AND NOT EXISTS
        (SELECT 1 FROM public.ubicaciones WHERE id_ubicacion = ubicacion_id AND public.f_normalizar(direccion_referencia) LIKE '%55%')
        THEN RAISE EXCEPTION 'La Chaya Maya existente parece ser otra sucursal'; END IF;
      UPDATE public.recursos SET descripcion = item.descripcion
        WHERE id_recurso = recurso_id AND descripcion IS NULL;
    ELSE
      INSERT INTO public.recursos(tipo,titulo,descripcion,estado_publicacion,id_creador)
        VALUES(item.tipo,item.titulo,item.descripcion,'pendiente',1) RETURNING id_recurso INTO recurso_id;
    END IF;
    IF ubicacion_id IS NULL THEN
      SELECT id_ubicacion INTO ubicacion_id FROM public.ubicaciones
        WHERE id_localidad = localidad_id AND
          (public.f_normalizar(direccion_referencia) = public.f_normalizar(item.direccion)
           OR (abs(latitud-item.latitud)<0.00005 AND abs(longitud-item.longitud)<0.00005))
        ORDER BY id_ubicacion LIMIT 1;
      IF ubicacion_id IS NULL THEN
        INSERT INTO public.ubicaciones(id_localidad,direccion_referencia,latitud,longitud)
          VALUES(localidad_id,item.direccion,item.latitud,item.longitud) RETURNING id_ubicacion INTO ubicacion_id;
      END IF;
      IF item.tipo = 'lugar' THEN
        INSERT INTO public.lugares(id_recurso,id_ubicacion,costo_acceso,condiciones_acceso)
          VALUES(recurso_id,ubicacion_id,item.costo,item.condiciones);
      ELSE
        INSERT INTO public.negocios(id_recurso,id_ubicacion,telefono,precio_minimo_aprox,precio_maximo_aprox)
          VALUES(recurso_id,ubicacion_id,item.telefono,NULL,NULL);
      END IF;
    ELSIF item.tipo = 'lugar' THEN
      UPDATE public.lugares SET costo_acceso = coalesce(costo_acceso,item.costo),
        condiciones_acceso = coalesce(condiciones_acceso,item.condiciones)
        WHERE id_recurso = recurso_id AND (costo_acceso IS NULL AND item.costo IS NOT NULL
          OR condiciones_acceso IS NULL AND item.condiciones IS NOT NULL);
    END IF;
    IF item.categoria IS NOT NULL THEN
      SELECT id_categoria INTO categoria_id FROM public.categorias WHERE nombre = item.categoria;
      IF categoria_id IS NULL THEN RAISE EXCEPTION 'Categoría faltante: %',item.categoria; END IF;
      INSERT INTO public.recurso_categoria(id_recurso,id_categoria) VALUES(recurso_id,categoria_id)
        ON CONFLICT DO NOTHING;
    END IF;
    IF NOT EXISTS(SELECT 1 FROM public.fotografias WHERE id_recurso = recurso_id) THEN
      INSERT INTO public.fotografias(id_recurso,url_archivo,texto_alternativo,orden)
        VALUES(recurso_id,item.foto,item.alt,1);
    END IF;
    IF NOT EXISTS(SELECT 1 FROM public.horarios_visita WHERE id_recurso = recurso_id) THEN
      FOR dia IN 0..6 LOOP
        IF item.clave = 'casa' AND dia IN (0,2,3,4,5,6) THEN
          INSERT INTO public.horarios_visita(id_recurso,dia_semana,hora_apertura,hora_cierre)
            VALUES(recurso_id,dia,'10:00',CASE WHEN dia=0 THEN '14:00' ELSE '18:00' END::time);
        ELSIF item.clave = 'maya' AND dia <> 2 THEN
          INSERT INTO public.horarios_visita(id_recurso,dia_semana,hora_apertura,hora_cierre)
            VALUES(recurso_id,dia,'09:00','17:00');
        ELSIF item.clave = 'chaya' THEN
          INSERT INTO public.horarios_visita(id_recurso,dia_semana,hora_apertura,hora_cierre)
            VALUES(recurso_id,dia,'07:30','23:00');
        END IF;
      END LOOP;
    END IF;
    IF nuevo THEN
      UPDATE public.recursos SET estado_publicacion='publicado',id_revisor=1,fecha_revision=now()
        WHERE id_recurso=recurso_id AND estado_publicacion='pendiente';
    END IF;
    RAISE NOTICE '%: recurso %, ubicación %, creado %',item.clave,recurso_id,ubicacion_id,nuevo;
    ubicacion_id := NULL;
  END LOOP;

  -- Un solo recorrido de centro, sin incluir el museo distante ni suponer transporte.
  IF NOT EXISTS (SELECT 1 FROM public.recorridos_sugeridos WHERE id_localidad_base=localidad_id) THEN
    INSERT INTO public.recorridos_sugeridos(titulo,descripcion,id_localidad_base,estado_publicacion)
      VALUES('Mérida centro: museo, parque y cocina yucateca',
        'Propuesta a pie por el centro de Mérida: Museo Casa Montejo, Parque de Santa Lucía y La Chaya Maya Casona. Duraciones sugeridas de 45, 30 y 75 minutos; los desplazamientos entre etapas son estimados y se organizan por cuenta propia. Realizar de martes a domingo dentro del horario del museo y confirmar condiciones antes de salir. Consumo en restaurante por separado. El Gran Museo del Mundo Maya se consulta como visita individual por su distancia del centro.',
        localidad_id,'pendiente') RETURNING id_recorrido INTO recorrido_id;
    INSERT INTO public.etapas_recorrido(id_recorrido,orden,id_recurso,duracion_sugerida_min)
      SELECT recorrido_id, v.orden,r.id_recurso,v.minutos FROM
        (VALUES (1,'Museo Casa Montejo',45),(2,'Parque de Santa Lucía',30),(3,'La Chaya Maya Casona — Calle 55',75)) v(orden,titulo,minutos)
        JOIN public.recursos r ON r.titulo=v.titulo AND r.estado_publicacion='publicado';
    IF (SELECT count(*) FROM public.etapas_recorrido WHERE id_recorrido=recorrido_id) <> 3
      THEN RAISE EXCEPTION 'No se completaron las tres etapas del recorrido'; END IF;
    UPDATE public.recorridos_sugeridos SET estado_publicacion='publicado' WHERE id_recorrido=recorrido_id;
  END IF;
END
$carga$;
COMMIT;
