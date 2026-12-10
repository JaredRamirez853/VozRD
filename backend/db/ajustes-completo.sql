-- Ajustes para las historias HU-01 a HU-15 completas.
-- Se corre después de schema.sql y ajustes-reportes.sql. No borra datos y se puede repetir.
-- Uso: psql "$DATABASE_URL" -f backend/db/ajustes-completo.sql

BEGIN;

-- HU-10 y HU-14 agregan Cancelado, Falso y Duplicado a los cuatro estados anteriores.
ALTER TABLE reportes DROP CONSTRAINT IF EXISTS reportes_estado_check;
ALTER TABLE historial_estados DROP CONSTRAINT IF EXISTS historial_estados_estado_nuevo_check;
ALTER TABLE reportes ADD CONSTRAINT reportes_estado_check
  CHECK (estado IN ('Pendiente', 'En proceso', 'Resuelto', 'Sin asignar', 'Cancelado', 'Falso', 'Duplicado'));
ALTER TABLE historial_estados ADD CONSTRAINT historial_estados_estado_nuevo_check
  CHECK (estado_nuevo IN ('Pendiente', 'En proceso', 'Resuelto', 'Sin asignar', 'Cancelado', 'Falso', 'Duplicado'));

-- Sector o referencia que escribe el ciudadano, para filtrar la bandeja (HU-07).
ALTER TABLE reportes ADD COLUMN IF NOT EXISTS sector TEXT;

-- Identificador que genera el dispositivo para que un reenvío no cree un reporte repetido (HU-12).
ALTER TABLE reportes ADD COLUMN IF NOT EXISTS cliente_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS reportes_cliente_uk ON reportes (cliente_id) WHERE cliente_id IS NOT NULL;

-- Duplicados (HU-14): el sistema señala un posible original y el encargado lo confirma.
ALTER TABLE reportes ADD COLUMN IF NOT EXISTS posible_duplicado_de INT REFERENCES reportes(id) ON DELETE SET NULL;
ALTER TABLE reportes ADD COLUMN IF NOT EXISTS duplicado_de INT REFERENCES reportes(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS reportes_cercania_idx ON reportes (categoria_id, creado_en);
CREATE INDEX IF NOT EXISTS reportes_usuario_idx ON reportes (usuario_id, creado_en DESC);

-- HU-15: la revisión diaria marca las instituciones que no entran hace 15 días.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS ultimo_acceso TIMESTAMPTZ;

-- Los correos de registro y recuperación no pertenecen a un reporte (HU-01, HU-02, HU-09).
ALTER TABLE notificaciones ALTER COLUMN reporte_id DROP NOT NULL;
ALTER TABLE notificaciones ADD COLUMN IF NOT EXISTS cuerpo TEXT;

-- Enlaces de recuperación de contraseña, válidos por 30 minutos (HU-02).
CREATE TABLE IF NOT EXISTS restablecimientos (
  id         SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expira_en  TIMESTAMPTZ NOT NULL,
  usado_en   TIMESTAMPTZ,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Alertas para el administrador (HU-14 y HU-15). Una alerta abierta por motivo y objeto.
CREATE TABLE IF NOT EXISTS alertas (
  id             SERIAL PRIMARY KEY,
  tipo           TEXT NOT NULL CHECK (tipo IN ('reporte_estancado', 'institucion_inactiva', 'reincidencia')),
  reporte_id     INT REFERENCES reportes(id) ON DELETE CASCADE,
  institucion_id INT REFERENCES instituciones(id) ON DELETE CASCADE,
  usuario_id     INT REFERENCES usuarios(id) ON DELETE CASCADE,
  mensaje        TEXT NOT NULL,
  abierta        BOOLEAN NOT NULL DEFAULT TRUE,
  creada_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  cerrada_en     TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS alertas_abierta_uk ON alertas
  (tipo, COALESCE(reporte_id, 0), COALESCE(institucion_id, 0), COALESCE(usuario_id, 0)) WHERE abierta;

COMMIT;
