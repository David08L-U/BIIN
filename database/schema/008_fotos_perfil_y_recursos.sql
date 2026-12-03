BEGIN;

CREATE TABLE IF NOT EXISTS fotos_perfil (
    id_usuario     integer PRIMARY KEY REFERENCES usuarios (id_usuario) ON DELETE CASCADE,
    imagen         bytea       NOT NULL CHECK (octet_length(imagen) BETWEEN 1 AND 2097152),
    actualizado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fotos_recursos_binario (
    id_fotografia  integer PRIMARY KEY REFERENCES fotografias (id_fotografia) ON DELETE CASCADE,
    imagen         bytea       NOT NULL CHECK (octet_length(imagen) BETWEEN 1 AND 2097152),
    actualizado_en timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'biin_app') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON fotos_perfil, fotos_recursos_binario TO biin_app;
    END IF;
END $$;

COMMIT;
