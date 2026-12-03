-- La propiedad permite limitar la edición a quien registró la combi.
-- Las unidades previas conservan su disponibilidad y supervisión administrativa.
ALTER TABLE unidades ADD COLUMN IF NOT EXISTS id_operador integer REFERENCES usuarios(id_usuario) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_unidades_operador ON unidades(id_operador);
