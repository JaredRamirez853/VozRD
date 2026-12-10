import { Router } from "express";
import { pool } from "../db.js";
import { requiereRol, sesionOpcional } from "../middleware/auth.js";
import { subirFotos } from "../middleware/subirFotos.js";
import { avisarAdministradores, buscarInstitucionPara, buscarZona } from "../servicios/asignacion.js";
import { guardarFoto } from "../servicios/fotos.js";
import { avisarCambioDeEstado, avisarDuplicado, enviarCodigo } from "../servicios/notificaciones.js";
import {
  buscarPosibleDuplicado, cargarReporte, cerrarAlertasDeReporte, detalleDe, ESTADOS, exigirAcceso, historialDe,
} from "../servicios/reportes.js";
import { generarCodigo } from "../util/codigo.js";
import { asincrono, ErrorApi } from "../util/errores.js";
import { consultar, transaccion } from "../util/bd.js";
import { esCorreo, esId, exigirSinErrores, idDeRuta, texto } from "../util/validar.js";

const router = Router();

// Se lee en cada petición para que las pruebas puedan cambiarlo.
const limiteAnonimos = () => Number(process.env.LIMITE_ANONIMOS_HORA || 5);
const SQL_ANONIMOS_RECIENTES = `
  SELECT count(*)::int AS total, min(creado_en) AS primero FROM reportes
  WHERE usuario_id IS NULL AND dispositivo_id = $1 AND creado_en > now() - interval '1 hour'`;

// En multipart todo llega como texto. Un campo vacío no debe convertirse en 0.
const numero = (valor) => (typeof valor === "number" ? valor : texto(valor) ? Number(valor) : NaN);

export async function leerReporte(req) {
  const campos = {};
  const datos = {
    categoriaId: numero(req.body.categoriaId),
    descripcion: texto(req.body.descripcion),
    latitud: numero(req.body.latitud),
    longitud: numero(req.body.longitud),
    sector: texto(req.body.sector).slice(0, 120) || null,
    correo: texto(req.body.correo).toLowerCase() || null,
    dispositivoId: texto(req.body.dispositivoId).slice(0, 100) || null,
    clienteId: texto(req.body.clienteId).slice(0, 80) || null,
  };
  const existe = esId(datos.categoriaId)
    && (await consultar("SELECT 1 FROM categorias WHERE id = $1 AND activa", [datos.categoriaId])).length;
  if (!existe) campos.categoriaId = "Elige una categoría";
  if (datos.descripcion.length < 10) campos.descripcion = "Escribe al menos 10 caracteres";
  if (datos.descripcion.length > 2000) campos.descripcion = "Escribe como máximo 2000 caracteres";
  if (!(Math.abs(datos.latitud) <= 90 && Math.abs(datos.longitud) <= 180)) {
    campos.ubicacion = "Activa tu ubicación o marca el punto en el mapa";
  }
  if (!req.fotos.length) campos.fotos = "Agrega al menos una foto";
  if (datos.correo && !esCorreo(datos.correo)) campos.correo = "Escribe un correo válido";
  exigirSinErrores(campos);
  return datos;
}

// Inserta el reporte con un código que no exista. Si coincide con otro, prueba uno nuevo.
async function insertarConCodigo(cliente, datos, usuarioId, zonaId, institucion, duplicadoDe) {
  for (let intento = 0; intento < 5; intento++) {
    const { rows } = await cliente.query(
      `INSERT INTO reportes (codigo, categoria_id, descripcion, latitud, longitud, usuario_id, correo_contacto,
         dispositivo_id, zona_id, institucion_id, estado, sector, cliente_id, posible_duplicado_de)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       ON CONFLICT (codigo) DO NOTHING
       RETURNING id, codigo, estado, creado_en AS "creadoEn"`,
      [generarCodigo(), datos.categoriaId, datos.descripcion, datos.latitud, datos.longitud,
        usuarioId, datos.correo, datos.dispositivoId, zonaId, institucion?.id ?? null,
        institucion ? "Pendiente" : "Sin asignar", datos.sector, datos.clienteId, duplicadoDe]
    );
    if (rows.length) return rows[0];
  }
  throw new Error("No se pudo generar un código único");
}

async function reporteDeCliente(clienteId) {
  const [existente] = await consultar(
    `SELECT r.id, r.codigo, r.estado, r.creado_en AS "creadoEn", i.nombre AS institucion
     FROM reportes r LEFT JOIN instituciones i ON i.id = r.institucion_id WHERE r.cliente_id = $1`,
    [clienteId]
  );
  return existente;
}

// Crear reporte, con o sin cuenta (HU-04, HU-05, HU-12).
router.post("/", sesionOpcional, subirFotos("fotos", 3), asincrono(async (req, res) => {
  const datos = await leerReporte(req);

  // Un reenvío del mismo dispositivo devuelve el reporte original en vez de crear otro (HU-12).
  if (datos.clienteId) {
    const existente = await reporteDeCliente(datos.clienteId);
    if (existente) return res.status(200).json({ ...existente, repetido: true });
  }

  const usuarioId = req.usuario?.id ?? null;
  if (!usuarioId) {
    datos.dispositivoId ??= `ip:${req.ip}`;
    const [{ total, primero }] = await consultar(SQL_ANONIMOS_RECIENTES, [datos.dispositivoId]);
    if (total >= limiteAnonimos()) {
      const minutos = Math.max(1, Math.ceil((new Date(primero).getTime() + 3600000 - Date.now()) / 60000));
      throw new ErrorApi(429, `Ya enviaste ${limiteAnonimos()} reportes sin cuenta en la última hora. Espera ${minutos} minuto${minutos === 1 ? "" : "s"} o crea una cuenta para seguir reportando.`, { reintentarEnMinutos: minutos });
    }
  }

  // Se revisa antes de guardar las fotos: fuera del municipio no se crea nada (HU-06).
  const zonaId = await buscarZona(pool, datos.latitud, datos.longitud);
  if (!zonaId) {
    const mensaje = "Esa zona todavía no está cubierta por VozRD";
    throw new ErrorApi(422, mensaje, { campos: { ubicacion: mensaje } });
  }
  const urls = await Promise.all(req.fotos.map((f) => guardarFoto(f.contenido, f.extension)));

  let reporte;
  try {
    reporte = await transaccion(async (cliente) => {
      const institucion = await buscarInstitucionPara(cliente, datos.categoriaId, zonaId);
      const duplicado = await buscarPosibleDuplicado(cliente, datos);
      const creado = await insertarConCodigo(cliente, datos, usuarioId, zonaId, institucion, duplicado);
      for (const [i, url] of urls.entries()) {
        await cliente.query("INSERT INTO reporte_fotos (reporte_id, url, orden) VALUES ($1, $2, $3)", [creado.id, url, i + 1]);
      }
      await cliente.query(
        "INSERT INTO historial_estados (reporte_id, estado_nuevo, usuario_id) VALUES ($1, $2, $3)",
        [creado.id, creado.estado, usuarioId]
      );
      return { ...creado, institucion: institucion?.nombre ?? null };
    });
  } catch (err) {
    if (err.constraint === "reportes_cliente_uk") {
      return res.status(200).json({ ...(await reporteDeCliente(datos.clienteId)), repetido: true });
    }
    throw err;
  }

  if (reporte.estado === "Sin asignar") {
    await avisarAdministradores(null, reporte.id, `Reporte ${reporte.codigo} sin asignar`);
  }
  res.status(201).json(reporte);
}));

// Consulta pública por código (HU-05). No devuelve descripción, ubicación, nombres ni correos,
// porque cualquiera que tenga el código puede verla.
router.get("/codigo/:codigo", asincrono(async (req, res) => {
  const codigo = req.params.codigo.trim().toUpperCase();
  const [reporte] = await consultar(
    `SELECT r.id, r.codigo, r.estado, c.nombre AS categoria, i.nombre AS institucion, r.creado_en AS "creadoEn",
            r.duplicado_de AS "duplicadoDe"
     FROM reportes r
     JOIN categorias c ON c.id = r.categoria_id
     LEFT JOIN instituciones i ON i.id = r.institucion_id
     WHERE r.codigo = $1`,
    [codigo]
  );
  if (!reporte) throw new ErrorApi(404, "No se encontró ningún reporte con ese código");
  const { id, duplicadoDe, ...publico } = reporte;
  let historial = await historialDe(id);

  // Un duplicado sigue el estado y el avance del reporte original (HU-14).
  if (duplicadoDe) {
    const original = await cargarReporte(duplicadoDe);
    publico.estado = original.estado;
    publico.institucion = original.institucion;
    publico.unidoA = original.codigo;
    historial = [...historial, ...(await historialDe(duplicadoDe))].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  }
  // Públicamente solo se ve qué pasó, cuándo y quién (la institución o el rol, nunca una persona).
  const visible = historial.map(({ estado, comentario, evidenciaUrl, autor, fecha }) => ({ estado, comentario, evidenciaUrl, autor, fecha }));
  res.json({ ...publico, historial: visible });
}));

// Ofrece enviar el código a un correo después de reportar (HU-05, escenario 1).
router.post("/codigo/:codigo/correo", asincrono(async (req, res) => {
  const codigo = req.params.codigo.trim().toUpperCase();
  const correo = texto(req.body.correo).toLowerCase();
  if (!esCorreo(correo)) exigirSinErrores({ correo: "Escribe un correo válido" });
  const [reporte] = await consultar("SELECT id FROM reportes WHERE codigo = $1", [codigo]);
  if (!reporte) throw new ErrorApi(404, "No se encontró ningún reporte con ese código");
  const [{ total }] = await consultar(
    "SELECT count(*)::int AS total FROM notificaciones WHERE reporte_id = $1 AND asunto LIKE 'Tu código de seguimiento%'",
    [reporte.id]
  );
  if (total >= 3) throw new ErrorApi(429, "Ya enviamos este código tres veces. Guárdalo en un lugar seguro.");
  await enviarCodigo(reporte.id, correo, codigo);
  res.json({ mensaje: `Enviamos el código a ${correo}` });
}));

const escaparLike = (valor) => valor.replace(/[\\%_]/g, "\\$&");
const esFecha = (valor) => typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor);

// Bandeja con filtros y paginación (HU-07). La institución solo ve lo suyo.
router.get("/", requiereRol("institucion", "administrador"), asincrono(async (req, res) => {
  const q = req.query;
  const params = [];
  const donde = [];
  const par = (valor) => { params.push(valor); return `$${params.length}`; };
  const esAdmin = req.usuario.rol === "administrador";

  const campos = {};
  if (esAdmin) {
    if (q.institucionId === "ninguna") donde.push("r.institucion_id IS NULL");
    else if (q.institucionId !== undefined) {
      if (esId(Number(q.institucionId))) donde.push(`r.institucion_id = ${par(Number(q.institucionId))}`);
      else campos.institucionId = "Elige una institución válida";
    }
  } else {
    donde.push(`r.institucion_id = ${par(req.usuario.institucionId)}`);
  }
  if (q.estado) {
    if (ESTADOS.includes(q.estado)) donde.push(`r.estado = ${par(q.estado)}`);
    else campos.estado = "Elige un estado válido";
  }
  if (!q.estado || !esAdmin) donde.push("r.estado <> 'Cancelado'");
  if (q.categoriaId !== undefined) {
    if (esId(Number(q.categoriaId))) donde.push(`r.categoria_id = ${par(Number(q.categoriaId))}`);
    else campos.categoriaId = "Elige una categoría válida";
  }
  for (const [nombre, operador] of [["desde", ">="], ["hasta", "<="]]) {
    if (q[nombre] === undefined) continue;
    if (esFecha(q[nombre])) donde.push(`(r.creado_en AT TIME ZONE 'America/Santo_Domingo')::date ${operador} ${par(q[nombre])}::date`);
    else campos[nombre] = "Usa el formato AAAA-MM-DD";
  }
  exigirSinErrores(campos);
  if (texto(q.sector)) donde.push(`r.sector ILIKE ${par(`%${escaparLike(texto(q.sector))}%`)}`);
  if (texto(q.q)) {
    const patron = par(`%${escaparLike(texto(q.q))}%`);
    donde.push(`(r.codigo ILIKE ${patron} OR r.descripcion ILIKE ${patron})`);
  }

  const limite = Math.min(100, Math.max(1, Number.parseInt(q.limite, 10) || 20));
  const pagina = Math.max(1, Number.parseInt(q.pagina, 10) || 1);
  const filtro = donde.length ? `WHERE ${donde.join(" AND ")}` : "";
  const [{ total }] = await consultar(`SELECT count(*)::int AS total FROM reportes r ${filtro}`, params);
  const datos = await consultar(
    `SELECT r.id, r.codigo, r.estado, r.descripcion, r.sector, r.latitud::float8 AS latitud, r.longitud::float8 AS longitud,
            r.creado_en AS "creadoEn", r.categoria_id AS "categoriaId", c.nombre AS categoria, i.nombre AS institucion,
            (r.posible_duplicado_de IS NOT NULL AND r.duplicado_de IS NULL AND r.estado NOT IN ('Falso', 'Duplicado')) AS "posibleDuplicado",
            (SELECT url FROM reporte_fotos f WHERE f.reporte_id = r.id ORDER BY orden, id LIMIT 1) AS foto
     FROM reportes r
     JOIN categorias c ON c.id = r.categoria_id
     LEFT JOIN instituciones i ON i.id = r.institucion_id
     ${filtro}
     ORDER BY r.creado_en DESC, r.id DESC
     LIMIT ${par(limite)} OFFSET ${par((pagina - 1) * limite)}`,
    params
  );
  res.json({ datos, total, pagina, paginas: Math.max(1, Math.ceil(total / limite)) });
}));

router.get("/:id", requiereRol("institucion", "administrador"), asincrono(async (req, res) => {
  const reporte = await detalleDe(idDeRuta(req.params.id), { vistaInstitucion: true });
  exigirAcceso(req.usuario, reporte);
  res.json(reporte);
}));

// Reasignación manual del administrador (HU-06, escenario 4).
router.patch("/:id/asignacion", requiereRol("administrador"), asincrono(async (req, res) => {
  const id = idDeRuta(req.params.id);
  const { institucionId } = req.body;
  if (!esId(institucionId)) exigirSinErrores({ institucionId: "Elige una institución" });

  const reporte = await transaccion(async (cliente) => {
    const { rows: [actual] } = await cliente.query("SELECT * FROM reportes WHERE id = $1 FOR UPDATE", [id]);
    if (!actual) throw new ErrorApi(404, "No existe ese reporte");
    if (["Resuelto", "Cancelado", "Falso", "Duplicado"].includes(actual.estado)) {
      throw new ErrorApi(409, `Un reporte ${actual.estado.toLowerCase()} no se puede reasignar`);
    }
    if (actual.institucion_id === institucionId) throw new ErrorApi(409, "El reporte ya está asignado a esa institución");
    const { rows: [institucion] } = await cliente.query(
      "SELECT id, nombre FROM instituciones WHERE id = $1 AND activa", [institucionId]
    );
    if (!institucion) throw new ErrorApi(400, "Esa institución no existe o está inactiva");

    // Para la institución nueva el caso empieza de cero, aunque la anterior lo tuviera En proceso.
    await cliente.query(
      "UPDATE reportes SET institucion_id = $1, estado = 'Pendiente', actualizado_en = now() WHERE id = $2",
      [institucion.id, id]
    );
    await cliente.query(
      `INSERT INTO historial_estados (reporte_id, estado_anterior, estado_nuevo, comentario, usuario_id)
       VALUES ($1, $2, 'Pendiente', $3, $4)`,
      [id, actual.estado, `Asignado a ${institucion.nombre}`, req.usuario.id]
    );
    await cerrarAlertasDeReporte(cliente, id);
    return { id, estado: "Pendiente", institucion: institucion.nombre };
  });
  res.json(reporte);
}));

// A qué estados puede pasar un reporte desde cada uno (HU-08). "No corresponde" no es un
// estado: devuelve el reporte al administrador como Sin asignar.
const TRANSICIONES = {
  Pendiente: ["En proceso", "No corresponde"],
  "En proceso": ["Resuelto", "No corresponde"],
  Resuelto: ["Pendiente"], // reabrir: solo el administrador
  "Sin asignar": [],
};

// Cambiar el estado con comentario o foto de evidencia (HU-08).
router.patch("/:id/estado", requiereRol("institucion", "administrador"), subirFotos("evidencia", 1), asincrono(async (req, res) => {
  const id = idDeRuta(req.params.id);
  const pedido = texto(req.body.estado);
  const comentario = texto(req.body.comentario) || null;
  const [evidencia] = req.fotos;
  if (!["Pendiente", "En proceso", "Resuelto", "No corresponde"].includes(pedido)) {
    exigirSinErrores({ estado: "Elige un estado válido" });
  }

  const reporte = await transaccion(async (cliente) => {
    const { rows: [actual] } = await cliente.query("SELECT * FROM reportes WHERE id = $1 FOR UPDATE", [id]);
    if (!actual) throw new ErrorApi(404, "No existe ese reporte");
    const esAdmin = req.usuario.rol === "administrador";
    exigirAcceso(req.usuario, actual);
    if (actual.estado === "Resuelto" && !esAdmin) {
      throw new ErrorApi(409, "El reporte ya está resuelto. Solo el administrador puede reabrirlo");
    }
    if (!TRANSICIONES[actual.estado]?.includes(pedido)) {
      throw new ErrorApi(409, `Un reporte en estado ${actual.estado} no puede pasar a ${pedido}`);
    }
    if (pedido === "Resuelto" && !comentario && !evidencia) {
      exigirSinErrores({ evidencia: "Agrega un comentario o una foto de evidencia para marcarlo como resuelto" });
    }
    if (pedido === "No corresponde" && !comentario) {
      exigirSinErrores({ comentario: "Indica por qué no corresponde a tu institución" });
    }

    const devuelto = pedido === "No corresponde";
    const estado = devuelto ? "Sin asignar" : pedido;
    const evidenciaUrl = evidencia ? await guardarFoto(evidencia.contenido, evidencia.extension) : null;
    await cliente.query(
      "UPDATE reportes SET estado = $1, institucion_id = $2, actualizado_en = now() WHERE id = $3",
      [estado, devuelto ? null : actual.institucion_id, id]
    );
    await cliente.query(
      `INSERT INTO historial_estados (reporte_id, estado_anterior, estado_nuevo, comentario, evidencia_url, usuario_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, actual.estado, estado, comentario, evidenciaUrl, req.usuario.id]
    );
    await cerrarAlertasDeReporte(cliente, id);
    return { id, codigo: actual.codigo, estado, comentario, evidenciaUrl, devuelto };
  });

  // Los avisos van después de guardar: si el correo falla, el cambio de estado ya está hecho.
  if (reporte.devuelto) await avisarAdministradores(null, id, `Reporte ${reporte.codigo} devuelto: no corresponde`);
  else await avisarCambioDeEstado(id, { estado: reporte.estado, comentario });
  const { codigo: _codigo, devuelto: _devuelto, ...respuesta } = reporte;
  res.json(respuesta);
}));

// Marcar un reporte como falso o como duplicado de otro (HU-14).
router.patch("/:id/marca", requiereRol("institucion", "administrador"), asincrono(async (req, res) => {
  const id = idDeRuta(req.params.id);
  const tipo = texto(req.body.tipo);
  const motivo = texto(req.body.motivo);
  if (!["falso", "duplicado"].includes(tipo)) exigirSinErrores({ tipo: "Elige falso o duplicado" });

  const resultado = await transaccion(async (cliente) => {
    const { rows: [actual] } = await cliente.query("SELECT * FROM reportes WHERE id = $1 FOR UPDATE", [id]);
    if (!actual) throw new ErrorApi(404, "No existe ese reporte");
    exigirAcceso(req.usuario, actual);
    if (!["Pendiente", "En proceso", "Sin asignar"].includes(actual.estado)) {
      throw new ErrorApi(409, `Un reporte ${actual.estado.toLowerCase()} ya no se puede marcar`);
    }

    let comentario;
    let duplicadoDe = null;
    let original = null;
    if (tipo === "falso") {
      if (motivo.length < 5) exigirSinErrores({ motivo: "Explica por qué el reporte no es real" });
      comentario = motivo;
    } else {
      duplicadoDe = Number(req.body.duplicadoDe);
      if (!esId(duplicadoDe) || duplicadoDe === id) exigirSinErrores({ duplicadoDe: "Elige el reporte original" });
      const { rows: [encontrado] } = await cliente.query("SELECT id, codigo, categoria_id, estado FROM reportes WHERE id = $1", [duplicadoDe]);
      if (!encontrado) throw new ErrorApi(404, "No existe el reporte original");
      if (encontrado.categoria_id !== actual.categoria_id) exigirSinErrores({ duplicadoDe: "El original debe ser de la misma categoría" });
      if (["Duplicado", "Falso", "Cancelado"].includes(encontrado.estado)) {
        exigirSinErrores({ duplicadoDe: `El reporte ${encontrado.codigo} está ${encontrado.estado.toLowerCase()} y no sirve como original` });
      }
      original = encontrado;
      comentario = `Duplicado del reporte ${encontrado.codigo}${motivo ? `. ${motivo}` : ""}`;
    }

    const estado = tipo === "falso" ? "Falso" : "Duplicado";
    await cliente.query(
      "UPDATE reportes SET estado = $1, duplicado_de = $2, actualizado_en = now() WHERE id = $3",
      [estado, duplicadoDe, id]
    );
    await cliente.query(
      `INSERT INTO historial_estados (reporte_id, estado_anterior, estado_nuevo, comentario, usuario_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, actual.estado, estado, comentario, req.usuario.id]
    );
    await cerrarAlertasDeReporte(cliente, id);

    // La tercera marca como falso de una misma cuenta alerta al administrador (HU-14, escenario 4).
    let reincidencia = null;
    if (tipo === "falso" && actual.usuario_id) {
      const { rows: [{ total }] } = await cliente.query(
        "SELECT count(*)::int AS total FROM reportes WHERE usuario_id = $1 AND estado = 'Falso'", [actual.usuario_id]
      );
      if (total >= 3) {
        const mensaje = `Una cuenta acumula ${total} reportes marcados como falsos. Conviene revisarla.`;
        const { rowCount } = await cliente.query(
          `INSERT INTO alertas (tipo, usuario_id, mensaje)
           SELECT 'reincidencia', $1, $2
           WHERE NOT EXISTS (SELECT 1 FROM alertas WHERE abierta AND tipo = 'reincidencia' AND usuario_id = $1)`,
          [actual.usuario_id, mensaje]
        );
        if (rowCount) reincidencia = mensaje;
      }
    }
    return { id, codigo: actual.codigo, estado, duplicadoDe, original, comentario, reincidencia };
  });

  if (resultado.reincidencia) await avisarAdministradores(null, id, `Alerta de reincidencia: ${resultado.reincidencia}`);
  if (tipo === "duplicado") await avisarDuplicado(id, resultado.original.codigo);
  else await avisarCambioDeEstado(id, { estado: "Falso", comentario: resultado.comentario });
  res.json({ id, estado: resultado.estado, duplicadoDe: resultado.duplicadoDe });
}));

export default router;
