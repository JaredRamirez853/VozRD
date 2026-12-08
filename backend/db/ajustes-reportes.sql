-- Ajustes al esquema que necesita la API de reportes (VOZ-28, VOZ-39, VOZ-50).
-- Se corre después de schema.sql. No borra datos y se puede correr varias veces, también si
-- schema.sql ya trae estos cambios.
-- Uso: psql "$DATABASE_URL" -f backend/db/ajustes-reportes.sql

BEGIN;

-- HU-04: de 1 a 3 fotos por reporte. El límite lo valida la API.
CREATE TABLE IF NOT EXISTS reporte_fotos (
  id         SERIAL PRIMARY KEY,
  reporte_id INT NOT NULL REFERENCES reportes(id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  orden      SMALLINT NOT NULL
);

-- HU-05 y HU-09: correo opcional de quien reporta sin cuenta.
ALTER TABLE reportes ADD COLUMN IF NOT EXISTS correo_contacto TEXT;

-- HU-06 y HU-08: Pendiente, En proceso, Resuelto y Sin asignar.
ALTER TABLE reportes DROP CONSTRAINT IF EXISTS reportes_estado_check;
ALTER TABLE historial_estados DROP CONSTRAINT IF EXISTS historial_estados_estado_nuevo_check;
UPDATE reportes SET estado = 'En proceso' WHERE estado = 'En atención';
UPDATE historial_estados SET estado_nuevo = 'En proceso' WHERE estado_nuevo = 'En atención';
UPDATE historial_estados SET estado_anterior = 'En proceso' WHERE estado_anterior = 'En atención';
ALTER TABLE reportes ADD CONSTRAINT reportes_estado_check
  CHECK (estado IN ('Pendiente', 'En proceso', 'Resuelto', 'Sin asignar'));
ALTER TABLE historial_estados ADD CONSTRAINT historial_estados_estado_nuevo_check
  CHECK (estado_nuevo IN ('Pendiente', 'En proceso', 'Resuelto', 'Sin asignar'));

COMMIT;
