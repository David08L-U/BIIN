-- BIIN: Panel de Colaboradores (Restaurantes, Hoteles y Negocios)
-- Extiende la BD sin romper ninguna tabla existente.
-- Es idempotente: se puede ejecutar sobre una base existente (database/actualizar_bd.ps1).

-- 1. Categorías de hospedaje en catálogo
INSERT INTO categorias (nombre)
VALUES
    ('Hotel y hospedaje'),
    ('Cabañas / Posada')
ON CONFLICT (nombre) DO NOTHING;

-- 2. Relación usuario colaborador <-> negocio (equivalente a operador_ruta)
CREATE TABLE IF NOT EXISTS colaborador_negocio (
    id_usuario   integer     NOT NULL REFERENCES usuarios (id_usuario) ON DELETE CASCADE,
    id_negocio   integer     NOT NULL REFERENCES negocios (id_recurso) ON DELETE CASCADE,
    asignado_por integer     REFERENCES usuarios (id_usuario) ON DELETE SET NULL,
    creado_en    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (id_usuario, id_negocio)
);
CREATE INDEX IF NOT EXISTS ix_colaborador_negocio_negocio ON colaborador_negocio (id_negocio);

-- 3. Campos de giro (jsonb), estado de revisión del admin y apertura del día en negocios
ALTER TABLE negocios
    ADD COLUMN IF NOT EXISTS detalles_giro   jsonb,
    ADD COLUMN IF NOT EXISTS estado_revision varchar(15) NOT NULL DEFAULT 'aprobado',
    ADD COLUMN IF NOT EXISTS motivo_rechazo  varchar(500),
    ADD COLUMN IF NOT EXISTS abierto_hoy     boolean     NOT NULL DEFAULT true;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_negocios_estado_revision'
    ) THEN
        ALTER TABLE negocios
            ADD CONSTRAINT ck_negocios_estado_revision
            CHECK (estado_revision IN ('borrador', 'pendiente', 'aprobado', 'rechazado'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_negocios_estado_revision ON negocios (estado_revision);
