-- BIIN: fotografía de Kinich y propuestas editoriales sobre contenidos reales.
-- Aplicado en Supabase por el equipo mediante esta sesión. Repetible por lote.
-- Las duraciones son propuestas BIIN, no horarios ni servicios del transportista.
BEGIN;
SET LOCAL lock_timeout = '5s';
SELECT pg_advisory_xact_lock(621405830);
DO $biin_recorridos$
DECLARE
 d jsonb := $biin_json${"lote":"BIIN-REAL-RECORRIDOS-20261130-B","photo":{"url":"https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Restaurante_Kinich%2C_Izamal%2C_Yucatan%2C_Mexico_-_Abril_2021.jpg/960px-Restaurante_Kinich%2C_Izamal%2C_Yucatan%2C_Mexico_-_Abril_2021.jpg","original":"https://commons.wikimedia.org/wiki/File:Restaurante_Kinich,_Izamal,_Yucatan,_Mexico_-_Abril_2021.jpg","autor":"Sharon Hahn Darlin","licencia":"CC BY 2.0","url_licencia":"https://creativecommons.org/licenses/by/2.0/","alt":"Restaurante Kinich en Izamal; fotografía de archivo de abril de 2021."},"recorridos":[{"key":"izamal-cultural","municipio":"040","titulo":"Izamal: convento, pirámide y cocina yucateca","descripcion":"Propuesta de BIIN para conocer el convento de San Antonio de Padua, visitar Kinich Kakmó y comer en Kinich. Las duraciones son sugerencias de planeación y no incluyen traslados. Organiza las visitas antes del último acceso a la zona arqueológica y confirma el horario del templo. Entradas, alimentos y transporte se consultan y pagan por separado.","etapas":[{"titulo":"Convento de San Antonio de Padua — Izamal","minutos":50},{"titulo":"Kinich Kakmó — zona arqueológica de Izamal","minutos":75},{"titulo":"Restaurante Kinich — Izamal","minutos":75}]},{"key":"valladolid-cultural","municipio":"102","titulo":"Valladolid: patrimonio de Sisal y sabores del Mayab","descripcion":"Propuesta de BIIN para visitar el convento de San Bernardino de Siena y después comer en El Atrio del Mayab. Las duraciones son sugerencias de planeación y no incluyen traslados. Confirma los horarios y organiza el desplazamiento entre el barrio de Sisal y el Centro Histórico. Alimentos, transporte y cualquier entrada se pagan por separado.","etapas":[{"titulo":"Convento de San Bernardino de Siena — Valladolid","minutos":60},{"titulo":"El Atrio del Mayab — Valladolid","minutos":75}]},{"key":"homun-cenotes","municipio":"036","titulo":"Homún: centro y cenotes Santa Bárbara","descripcion":"Propuesta de BIIN para conocer el entorno de la parroquia de San Buenaventura y continuar a Cenotes Santa Bárbara. Las duraciones son sugerencias de planeación y no incluyen traslados. Organiza transporte local a los cenotes y confirma el horario de acceso y el paquete con el establecimiento. Transporte, alimentos y entradas no están incluidos.","etapas":[{"titulo":"Parroquia de San Buenaventura — Homún","minutos":30},{"titulo":"Cenotes Santa Bárbara — Homún","minutos":180}]},{"key":"tekit-centro","municipio":"080","titulo":"Tekit: paseo por el centro y la parroquia","descripcion":"Propuesta de BIIN para recorrer el parque principal y conocer la parroquia de San Antonio de Padua. Las duraciones son sugerencias de planeación y no incluyen traslados. El acceso al templo depende de las celebraciones y del horario que confirme la comunidad. El traslado intermunicipal se organiza por separado.","etapas":[{"titulo":"Parque principal de Tekit","minutos":30},{"titulo":"Parroquia de San Antonio de Padua — Tekit","minutos":30}]}]}$biin_json$::jsonb;
 x jsonb; e jsonb; actor integer; n_admin integer; rec integer; fot integer;
 loc integer; recurso integer; numero integer; negocio integer; fuentes jsonb;
BEGIN
 SELECT count(*),min(u.id_usuario) INTO n_admin,actor FROM public.usuarios u
 WHERE u.activo AND EXISTS(SELECT 1 FROM public.usuario_rol ur JOIN public.roles r USING(id_rol) WHERE ur.id_usuario=u.id_usuario AND r.nombre='administrador');
 IF n_admin<>1 THEN RAISE EXCEPTION 'Identificar administrador antes de continuar'; END IF;
 SELECT r.id_recurso INTO STRICT negocio FROM public.recursos r
 WHERE r.tipo='negocio' AND r.estado_publicacion='publicado' AND r.titulo='Restaurante Kinich — Izamal';

 IF NOT EXISTS(SELECT 1 FROM public.fotografias WHERE id_recurso=negocio AND url_archivo=d->'photo'->>'url') THEN
   INSERT INTO public.fotografias(id_recurso,url_archivo,texto_alternativo,orden)
   SELECT negocio,d->'photo'->>'url',d->'photo'->>'alt',coalesce(max(orden),0)+1
   FROM public.fotografias WHERE id_recurso=negocio RETURNING id_fotografia INTO fot;
   UPDATE public.recursos SET descripcion=coalesce(descripcion,'') || E'\n\nFotografía: Sharon Hahn Darlin — CC BY 2.0. Licencia: https://creativecommons.org/licenses/by/2.0/. Original: https://commons.wikimedia.org/wiki/File:Restaurante_Kinich,_Izamal,_Yucatan,_Mexico_-_Abril_2021.jpg. Fotografía de archivo de abril de 2021; sin modificaciones.' WHERE id_recurso=negocio;
   INSERT INTO public.bitacora_admin(id_usuario,accion,tabla,id_registro,detalle)
   VALUES(actor,'crear','fotografias',fot::text,jsonb_build_object('lote',d->>'lote','recurso',negocio,'original',d->'photo'->>'original','autor',d->'photo'->>'autor','licencia',d->'photo'->>'licencia','url_licencia',d->'photo'->>'url_licencia','modificaciones','Ninguna','verificado_en',now()));
 END IF;

 FOR x IN SELECT value FROM jsonb_array_elements(d->'recorridos') LOOP
   SELECT b.id_registro::integer INTO rec FROM public.bitacora_admin b
   WHERE b.tabla='recorridos_sugeridos' AND b.accion='crear' AND b.detalle->>'lote'=d->>'lote' AND b.detalle->>'clave'=x->>'key' ORDER BY id_bitacora LIMIT 1;
   IF rec IS NOT NULL THEN
     IF NOT EXISTS(SELECT 1 FROM public.recorridos_sugeridos WHERE id_recorrido=rec) THEN RAISE EXCEPTION 'Recorrido ausente registrado en bitácora: %',rec; END IF;
     CONTINUE;
   END IF;
   IF EXISTS(SELECT 1 FROM public.recorridos_sugeridos WHERE titulo=x->>'titulo') THEN RAISE EXCEPTION 'Ya existe una propuesta con este título: %',x->>'titulo'; END IF;
   SELECT l.id_localidad INTO STRICT loc FROM public.localidades l JOIN public.municipios m USING(id_municipio) WHERE m.codigo=x->>'municipio' AND l.nombre=m.nombre;
   INSERT INTO public.recorridos_sugeridos(titulo,descripcion,id_localidad_base,estado_publicacion)
   VALUES(x->>'titulo',x->>'descripcion',loc,'publicado') RETURNING id_recorrido INTO rec;
   numero:=0;
   fuentes:='[]'::jsonb;
   FOR e IN SELECT value FROM jsonb_array_elements(x->'etapas') LOOP
     SELECT r.id_recurso INTO STRICT recurso FROM public.recursos r WHERE r.titulo=e->>'titulo' AND r.estado_publicacion='publicado' AND r.tipo IN ('lugar','negocio');
     IF NOT EXISTS(SELECT 1 FROM public.ubicaciones u WHERE u.id_localidad=loc AND u.id_ubicacion IN (SELECT id_ubicacion FROM public.lugares WHERE id_recurso=recurso UNION ALL SELECT id_ubicacion FROM public.negocios WHERE id_recurso=recurso)) THEN RAISE EXCEPTION 'La etapa no corresponde a la localidad: %',e->>'titulo'; END IF;
     numero:=numero+1;
     INSERT INTO public.etapas_recorrido(id_recorrido,orden,id_recurso,duracion_sugerida_min) VALUES(rec,numero,recurso,(e->>'minutos')::integer);
     fuentes:=fuentes || jsonb_build_array(jsonb_build_object('recurso',recurso,'titulo',e->>'titulo','fuentes',(SELECT b.detalle->'fuentes' FROM public.bitacora_admin b WHERE b.tabla='recursos' AND b.accion='crear' AND b.id_registro=recurso::text ORDER BY b.id_bitacora LIMIT 1)));
   END LOOP;
   INSERT INTO public.bitacora_admin(id_usuario,accion,tabla,id_registro,detalle)
   VALUES(actor,'crear','recorridos_sugeridos',rec::text,jsonb_build_object('lote',d->>'lote','clave',x->>'key','naturaleza','Propuesta editorial BIIN sobre lugares reales','duraciones','Estimaciones de visita; excluyen traslados y no garantizan disponibilidad','etapas_y_fuentes',fuentes,'datos_operador_confirmados',false,'creado_en',now()));
 END LOOP;
 IF (SELECT count(*) FROM public.bitacora_admin WHERE tabla='recorridos_sugeridos' AND detalle->>'lote'=d->>'lote')<>4 THEN RAISE EXCEPTION 'Carga incompleta de propuestas'; END IF;
END;
$biin_recorridos$;
COMMIT;
SELECT r.id_recorrido,r.titulo,r.estado_publicacion,count(e.orden) AS etapas,sum(e.duracion_sugerida_min) AS minutos_sugeridos
FROM public.recorridos_sugeridos r JOIN public.etapas_recorrido e USING(id_recorrido)
WHERE EXISTS(SELECT 1 FROM public.bitacora_admin b WHERE b.tabla='recorridos_sugeridos' AND b.id_registro=r.id_recorrido::text AND b.detalle->>'lote'='BIIN-REAL-RECORRIDOS-20261130-B')
GROUP BY r.id_recorrido,r.titulo,r.estado_publicacion ORDER BY r.id_recorrido;
