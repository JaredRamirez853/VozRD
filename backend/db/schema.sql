-- VozRD: esquema de la base de datos (VOZ-20, VOZ-9, VOZ-51)
-- PostgreSQL 14 o superior. Se puede correr varias veces: borra y vuelve a crear todo.
-- Uso: psql "$DATABASE_URL" -f backend/db/schema.sql

DROP TABLE IF EXISTS notificaciones, historial_estados, reportes, cobertura,
  usuarios, zonas, categorias, instituciones, roles CASCADE;

-- Roles del sistema (HU-01, HU-02)
CREATE TABLE roles (
  id     SMALLSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE CHECK (nombre IN ('ciudadano', 'institucion', 'administrador'))
);

-- Instituciones que atienden los reportes (HU-03)
CREATE TABLE instituciones (
  id        SERIAL PRIMARY KEY,
  nombre    TEXT NOT NULL,
  correo    TEXT,
  telefono  TEXT,
  activa    BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX instituciones_nombre_uk ON instituciones (lower(nombre));

-- Categorías de reportes: Basura, Baches, Alumbrado, Agua... (HU-03)
CREATE TABLE categorias (
  id     SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  activa BOOLEAN NOT NULL DEFAULT TRUE
);

-- Zonas del municipio (HU-06). El polígono va en GeoJSON:
-- { "type": "Polygon", "coordinates": [[[lng, lat], [lng, lat], ...]] }
CREATE TABLE zonas (
  id        SERIAL PRIMARY KEY,
  nombre    TEXT NOT NULL,
  municipio TEXT NOT NULL,
  poligono  JSONB NOT NULL,
  UNIQUE (municipio, nombre)
);

-- Qué institución atiende qué categoría en qué zona (HU-03, HU-06).
-- La regla UNIQUE evita que dos instituciones cubran lo mismo (el "conflicto" de HU-03).
CREATE TABLE cobertura (
  institucion_id INT NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
  categoria_id   INT NOT NULL REFERENCES categorias(id),
  zona_id        INT NOT NULL REFERENCES zonas(id),
  PRIMARY KEY (institucion_id, categoria_id, zona_id),
  UNIQUE (categoria_id, zona_id)
);

-- Usuarios (HU-01, HU-02, HU-09). institucion_id solo se llena si el rol es institucion.
CREATE TABLE usuarios (
  id                SERIAL PRIMARY KEY,
  nombre            TEXT NOT NULL,
  correo            TEXT NOT NULL,
  contrasena_hash   TEXT NOT NULL,
  rol_id            SMALLINT NOT NULL REFERENCES roles(id),
  institucion_id    INT REFERENCES instituciones(id),
  activo            BOOLEAN NOT NULL DEFAULT TRUE,
  intentos_fallidos SMALLINT NOT NULL DEFAULT 0,
  bloqueado_hasta   TIMESTAMPTZ,
  recibir_avisos    BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX usuarios_correo_uk ON usuarios (lower(correo));

-- Reportes ciudadanos (HU-04, HU-05, HU-06, HU-07).
-- usuario_id vacío = reporte anónimo; dispositivo_id sirve para el límite anónimo (VOZ-34).
CREATE TABLE reportes (
  id             SERIAL PRIMARY KEY,
  codigo         TEXT NOT NULL UNIQUE,                 -- ej. VRD-A1B2C3
  categoria_id   INT NOT NULL REFERENCES categorias(id),
  descripcion    TEXT NOT NULL,
  latitud        NUMERIC(9,6) NOT NULL CHECK (latitud BETWEEN -90 AND 90),
  longitud       NUMERIC(9,6) NOT NULL CHECK (longitud BETWEEN -180 AND 180),
  foto_url       TEXT,
  zona_id        INT REFERENCES zonas(id),
  institucion_id INT REFERENCES instituciones(id),     -- vacío si no hay cobertura
  usuario_id     INT REFERENCES usuarios(id),
  dispositivo_id TEXT,
  estado         TEXT NOT NULL DEFAULT 'Pendiente'
                 CHECK (estado IN ('Pendiente', 'En atención', 'Resuelto', 'Rechazado')),
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX reportes_bandeja_idx     ON reportes (institucion_id, estado, creado_en DESC);
CREATE INDEX reportes_dispositivo_idx ON reportes (dispositivo_id, creado_en);

-- Historial de estados (HU-08, VOZ-51). Cada cambio guarda quién y cuándo.
CREATE TABLE historial_estados (
  id              SERIAL PRIMARY KEY,
  reporte_id      INT NOT NULL REFERENCES reportes(id) ON DELETE CASCADE,
  estado_anterior TEXT,
  estado_nuevo    TEXT NOT NULL
                  CHECK (estado_nuevo IN ('Pendiente', 'En atención', 'Resuelto', 'Rechazado')),
  comentario      TEXT,
  evidencia_url   TEXT,
  usuario_id      INT REFERENCES usuarios(id),        -- vacío si lo hizo el sistema
  creado_en       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX historial_reporte_idx ON historial_estados (reporte_id, creado_en);

-- Correos enviados y sus reintentos (HU-09, VOZ-57)
CREATE TABLE notificaciones (
  id          SERIAL PRIMARY KEY,
  reporte_id  INT NOT NULL REFERENCES reportes(id) ON DELETE CASCADE,
  correo      TEXT NOT NULL,
  asunto      TEXT NOT NULL,
  estado      TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'enviado', 'fallido')),
  intentos    SMALLINT NOT NULL DEFAULT 0,
  ultimo_error TEXT,
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
  enviado_en  TIMESTAMPTZ
);

INSERT INTO roles (nombre) VALUES ('ciudadano'), ('institucion'), ('administrador');
