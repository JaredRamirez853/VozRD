-- VozRD: datos de prueba para desarrollo y la demostración (VOZ-38).
-- Generado a partir de docs/datos-prueba/datos-prueba.json (PO-3). Si cambia el JSON, se regenera.
-- Va después de schema.sql y ajustes-reportes.sql. Borra los datos y los vuelve a cargar,
-- así que se puede correr varias veces. NO correr en una base con datos reales.
-- Uso: psql "$DATABASE_URL" -f backend/db/datos-prueba.sql
-- Todos los usuarios entran con la contraseña Demo1234! (solo para la demostración).

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- para cifrar la contraseña con bcrypt

TRUNCATE reporte_fotos, notificaciones, historial_estados, reportes, cobertura, usuarios,
  zonas, categorias, instituciones RESTART IDENTITY CASCADE;

INSERT INTO categorias (id, nombre) VALUES
  (1, 'Baches'),
  (2, 'Basura'),
  (3, 'Alumbrado'),
  (4, 'Apagones'),
  (5, 'Inseguridad');

INSERT INTO zonas (id, nombre, municipio, poligono) VALUES
  (1, 'Distrito Nacional', 'Santo Domingo de Guzmán',
   '{"type":"Polygon","coordinates":[[[-69.9748,18.54527],[-69.97204,18.54578],[-69.972,18.54434],[-69.96836,18.54449],[-69.96608,18.54131],[-69.96382,18.54102],[-69.96187,18.53948],[-69.96145,18.53807],[-69.96208,18.53668],[-69.95998,18.53576],[-69.95911,18.53201],[-69.96062,18.52891],[-69.96019,18.52265],[-69.9593,18.52119],[-69.95696,18.51902],[-69.94953,18.51477],[-69.94712,18.51393],[-69.94577,18.514],[-69.94089,18.51931],[-69.93916,18.52039],[-69.9363,18.52078],[-69.93476,18.52028],[-69.93246,18.5186],[-69.9324,18.51654],[-69.93056,18.51418],[-69.92666,18.51179],[-69.92145,18.50958],[-69.91746,18.51034],[-69.91535,18.5113],[-69.91313,18.51131],[-69.90899,18.50963],[-69.90648,18.50968],[-69.90247,18.51087],[-69.89755,18.51443],[-69.8912,18.51249],[-69.8878,18.5122],[-69.87827,18.50762],[-69.87595,18.50469],[-69.87495,18.50216],[-69.87463,18.49944],[-69.87503,18.49787],[-69.8767,18.49514],[-69.88181,18.49005],[-69.88261,18.48739],[-69.88274,18.48243],[-69.88047,18.47159],[-69.88157,18.46946],[-69.8836,18.46829],[-69.88394,18.46688],[-69.88633,18.46813],[-69.888,18.46711],[-69.88911,18.46705],[-69.88931,18.46657],[-69.88961,18.46695],[-69.89076,18.46642],[-69.89214,18.46515],[-69.89116,18.46395],[-69.89345,18.46446],[-69.89512,18.46369],[-69.89627,18.46291],[-69.89694,18.46164],[-69.90049,18.4602],[-69.90265,18.45842],[-69.90837,18.45666],[-69.91253,18.45639],[-69.91574,18.45556],[-69.91806,18.45376],[-69.91951,18.45329],[-69.92031,18.45213],[-69.92093,18.45232],[-69.92068,18.45192],[-69.92213,18.45046],[-69.92267,18.44918],[-69.92248,18.44823],[-69.92302,18.44716],[-69.92746,18.44258],[-69.92988,18.4415],[-69.93031,18.44072],[-69.93477,18.43794],[-69.93575,18.43751],[-69.93689,18.43768],[-69.93854,18.43659],[-69.9396,18.43658],[-69.9415,18.43522],[-69.94329,18.43475],[-69.94377,18.43383],[-69.95187,18.43173],[-69.95392,18.43205],[-69.95578,18.43105],[-69.95905,18.43038],[-69.95954,18.42976],[-69.96083,18.42992],[-69.96339,18.4284],[-69.96511,18.42831],[-69.96546,18.42786],[-69.96606,18.42819],[-69.96755,18.4271],[-69.96832,18.42745],[-69.97134,18.42637],[-69.97791,18.42603],[-69.97897,18.42659],[-69.98039,18.42588],[-69.98223,18.42603],[-69.9829,18.42503],[-69.98624,18.42409],[-69.98873,18.42274],[-69.98902,18.42553],[-69.99031,18.42785],[-69.99014,18.4291],[-69.98437,18.43404],[-69.97968,18.43966],[-69.9777,18.44239],[-69.97567,18.44777],[-69.97311,18.44982],[-69.97386,18.45036],[-69.97395,18.45125],[-69.97212,18.45392],[-69.96902,18.46223],[-69.96763,18.47898],[-69.96992,18.4792],[-69.9718,18.4802],[-69.98231,18.49026],[-69.99886,18.50277],[-69.99866,18.50381],[-69.99927,18.5053],[-69.99681,18.50776],[-69.9923,18.50745],[-69.99141,18.51027],[-69.98959,18.51206],[-69.98962,18.52347],[-69.99283,18.52331],[-69.99527,18.52725],[-69.99208,18.53031],[-69.99014,18.53052],[-69.99032,18.53331],[-69.99214,18.53506],[-69.9898,18.53602],[-69.99107,18.54006],[-69.99192,18.54136],[-69.98937,18.54314],[-69.98679,18.54259],[-69.98667,18.54416],[-69.98207,18.5429],[-69.98057,18.54758],[-69.9748,18.54527]]]}');

INSERT INTO instituciones (id, nombre, correo, activa) VALUES
  (1, 'Ayuntamiento del Distrito Nacional', 'encargado.ayuntamiento@vozrd.test', TRUE),
  (2, 'Edesur Dominicana', 'encargado.edesur@vozrd.test', TRUE),
  (3, 'Policía Nacional', 'encargado.policia@vozrd.test', TRUE);

INSERT INTO cobertura (institucion_id, categoria_id, zona_id) VALUES
  (1, 1, 1),
  (1, 2, 1),
  (1, 3, 1),
  (2, 4, 1),
  (3, 5, 1);

INSERT INTO usuarios (id, nombre, correo, contrasena_hash, rol_id, institucion_id)
SELECT u.id, u.nombre, u.correo, crypt('Demo1234!', gen_salt('bf', 10)), r.id, u.institucion_id
FROM (VALUES
  (1, 'Administrador VozRD', 'admin@vozrd.test', 'administrador', NULL::int),
  (2, 'Encargado Ayuntamiento', 'encargado.ayuntamiento@vozrd.test', 'institucion', 1),
  (3, 'Encargado Edesur', 'encargado.edesur@vozrd.test', 'institucion', 2),
  (4, 'Encargado Policía', 'encargado.policia@vozrd.test', 'institucion', 3),
  (5, 'Ana Pérez', 'ana.perez@vozrd.test', 'ciudadano', NULL)
) AS u(id, nombre, correo, rol, institucion_id)
JOIN roles r ON r.nombre = u.rol;

INSERT INTO reportes (id, codigo, categoria_id, descripcion, latitud, longitud, foto_url, zona_id,
  institucion_id, usuario_id, estado, creado_en, actualizado_en) VALUES
  (1, 'VRD-A1B2C3', 1, 'Bache profundo en medio de la calle que daña los vehículos al pasar.', 18.466, -69.905,
   '/api/uploads/bache-gazcue.jpg', 1, 1, 5, 'Pendiente',
   '2026-12-08T09:15:00-04:00', '2026-12-08T09:15:00-04:00'),
  (2, 'VRD-D4E5F6', 2, 'Acumulación de basura en la esquina desde hace varios días, hay mal olor.', 18.472, -69.886,
   '/api/uploads/basura-zona-colonial.jpg', 1, 1, 5, 'En proceso',
   '2026-12-08T10:40:00-04:00', '2026-12-08T11:30:00-04:00'),
  (3, 'VRD-G7H8J9', 3, 'Tres postes seguidos sin luz, la calle queda completamente oscura de noche.', 18.484, -69.934,
   '/api/uploads/alumbrado-naco.jpg', 1, 1, NULL, 'Resuelto',
   '2026-12-07T19:05:00-04:00', '2026-12-08T08:10:00-04:00'),
  (4, 'VRD-K2L3M4', 4, 'Llevamos más de seis horas sin energía eléctrica en toda la cuadra.', 18.485, -69.948,
   '/api/uploads/apagon-los-prados.jpg', 1, 2, 5, 'Pendiente',
   '2026-12-08T11:20:00-04:00', '2026-12-08T11:20:00-04:00'),
  (5, 'VRD-N5P6Q7', 5, 'Asaltos frecuentes a peatones en esta calle durante la noche.', 18.469, -69.933,
   '/api/uploads/inseguridad-piantini.jpg', 1, 3, NULL, 'Pendiente',
   '2026-12-08T12:05:00-04:00', '2026-12-08T12:05:00-04:00');

INSERT INTO reporte_fotos (reporte_id, url, orden) VALUES
  (1, '/api/uploads/bache-gazcue.jpg', 1),
  (2, '/api/uploads/basura-zona-colonial.jpg', 1),
  (3, '/api/uploads/alumbrado-naco.jpg', 1),
  (4, '/api/uploads/apagon-los-prados.jpg', 1),
  (5, '/api/uploads/inseguridad-piantini.jpg', 1);

INSERT INTO historial_estados (reporte_id, estado_anterior, estado_nuevo, comentario, evidencia_url,
  usuario_id, creado_en) VALUES
  (1, NULL, 'Pendiente', NULL, NULL,
   5, '2026-12-08T09:15:00-04:00'),
  (2, NULL, 'Pendiente', NULL, NULL,
   5, '2026-12-08T10:40:00-04:00'),
  (2, 'Pendiente', 'En proceso', 'Camión de recogida programado para hoy.', NULL,
   2, '2026-12-08T11:30:00-04:00'),
  (3, NULL, 'Pendiente', NULL, NULL,
   NULL, '2026-12-07T19:05:00-04:00'),
  (3, 'Pendiente', 'En proceso', 'Cuadrilla en camino.', NULL,
   2, '2026-12-07T21:00:00-04:00'),
  (3, 'En proceso', 'Resuelto', 'Se cambiaron las tres lámparas.', '/api/uploads/alumbrado-naco-resuelto.jpg',
   2, '2026-12-08T08:10:00-04:00'),
  (4, NULL, 'Pendiente', NULL, NULL,
   5, '2026-12-08T11:20:00-04:00'),
  (5, NULL, 'Pendiente', NULL, NULL,
   NULL, '2026-12-08T12:05:00-04:00');

-- Los ids se cargaron a mano: se ajustan los contadores para que lo nuevo siga después.
DO $$ BEGIN
  PERFORM setval(pg_get_serial_sequence('categorias', 'id'), (SELECT max(id) FROM categorias));
  PERFORM setval(pg_get_serial_sequence('zonas', 'id'), (SELECT max(id) FROM zonas));
  PERFORM setval(pg_get_serial_sequence('instituciones', 'id'), (SELECT max(id) FROM instituciones));
  PERFORM setval(pg_get_serial_sequence('usuarios', 'id'), (SELECT max(id) FROM usuarios));
  PERFORM setval(pg_get_serial_sequence('reportes', 'id'), (SELECT max(id) FROM reportes));
END $$;

COMMIT;
