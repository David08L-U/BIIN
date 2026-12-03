-- RF04 / CU-04: evita duplicados incluso entre solicitudes concurrentes.
-- No modifica unidades existentes. Si hay colisiones, requiere revisión manual.
BEGIN;
LOCK TABLE unidades IN SHARE ROW EXCLUSIVE MODE;
-- El formulario y ambos servicios admiten 40 caracteres; antes SQL solo 30.
ALTER TABLE unidades ALTER COLUMN identificador TYPE varchar(40);
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM unidades GROUP BY upper(btrim(identificador)) HAVING count(*) > 1) THEN
        RAISE EXCEPTION 'Hay identificadores de combis equivalentes. Revisa las unidades antes de aplicar 010; no se modificó ningún dato.';
    END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS ux_unidades_identificador_normalizado
    ON unidades (upper(btrim(identificador)));
COMMIT;
