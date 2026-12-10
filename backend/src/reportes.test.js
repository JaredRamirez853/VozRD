import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";

const JPG = Buffer.from("ffd8ffe000104a464946", "hex");

function formulario({ fotos = [JPG], ...cambios } = {}) {
  const datos = { categoriaId: 1, descripcion: "Bache grande en la calle", latitud: 18.5, longitud: -69.5, ...cambios };
  const f = new FormData();
  for (const [campo, valor] of Object.entries(datos)) f.append(campo, String(valor));
  for (const foto of fotos) f.append("fotos", new Blob([foto], { type: "image/jpeg" }), "foto.jpg");
  return f;
}

describe("reportes", { skip: omitir }, () => {
  let api;
  before(async () => { api = await iniciar(); });
  after(async () => {
    const urls = await api.sql("SELECT url FROM reporte_fotos UNION SELECT evidencia_url FROM historial_estados WHERE evidencia_url IS NOT NULL");
    for (const { url } of urls) await rm(CARPETA_FOTOS + url.split("/").pop(), { force: true });
    await api.cerrar();
  });

  const crear = (cambios, token) => api.pedir("POST", "/reportes", { token, cuerpo: formulario(cambios) });

  describe("crear (HU-04)", () => {
    test("guarda un reporte completo con sus fotos e historial", async () => {
      const r = await crear({ fotos: [JPG, JPG, JPG] }, api.tokens.ciudadana);
      assert.equal(r.status, 201);
      assert.equal(r.datos.estado, "Pendiente");
      assert.match(r.datos.codigo, /^VRD-[A-Z2-9]{6}$/);
      const [fila] = await api.sql("SELECT * FROM reportes WHERE id = $1", [r.datos.id]);
      assert.equal(fila.usuario_id, 4);
      assert.equal(Number(fila.latitud), 18.5);
      const fotos = await api.sql("SELECT url FROM reporte_fotos WHERE reporte_id = $1", [r.datos.id]);
      assert.equal(fotos.length, 3);
      const historial = await api.sql("SELECT * FROM historial_estados WHERE reporte_id = $1", [r.datos.id]);
      assert.equal(historial.length, 1);
      assert.equal(historial[0].estado_anterior, null);
    });

    test("acepta reportes sin cuenta, con correo opcional", async () => {
      const r = await crear({ correo: "Vecino@Correo.com", dispositivoId: "abc" });
      const [fila] = await api.sql("SELECT * FROM reportes WHERE id = $1", [r.datos.id]);
      assert.equal(fila.usuario_id, null);
      assert.equal(fila.correo_contacto, "vecino@correo.com");
      assert.equal(fila.dispositivo_id, "abc");
    });

    test("marca los campos pendientes", async () => {
      const r = await crear({ categoriaId: "", descripcion: "Bache", latitud: "", longitud: "", correo: "no", fotos: [] });
      assert.equal(r.status, 400);
      assert.deepEqual(Object.keys(r.datos.campos).sort(), ["categoriaId", "correo", "descripcion", "fotos", "ubicacion"]);
    });

    test("rechaza más de 3 fotos, archivos que no son imagen y fotos de más de 5 MB", async () => {
      const pesada = Buffer.concat([JPG, Buffer.alloc(5 * 1024 * 1024)]);
      for (const fotos of [[JPG, JPG, JPG, JPG], [Buffer.from("<script>")], [pesada]]) {
        const r = await crear({ fotos });
        assert.equal(r.status, 400);
        assert.ok(r.datos.campos.fotos);
      }
    });
  });

  describe("consultar por código (HU-05)", () => {
    test("muestra estado e historial sin datos personales", async () => {
      const { datos: { codigo } } = await crear({ correo: "privado@correo.com" }, api.tokens.ciudadana);
      const r = await api.pedir("GET", `/reportes/codigo/${codigo.toLowerCase()}`);
      assert.equal(r.status, 200);
      assert.deepEqual(Object.keys(r.datos).sort(), ["categoria", "codigo", "creadoEn", "estado", "historial", "institucion"]);
      assert.deepEqual(Object.keys(r.datos.historial[0]).sort(), ["autor", "comentario", "estado", "evidenciaUrl", "fecha"]);
    });

    test("informa si el código no existe", async () => {
      const r = await api.pedir("GET", "/reportes/codigo/VRD-NOHAY0");
      assert.equal(r.status, 404);
      assert.equal(r.datos.error, "No se encontró ningún reporte con ese código");
    });
  });

  describe("asignación (HU-06)", () => {
    test("asigna según la categoría y la zona", async () => {
      assert.equal((await crear({ categoriaId: 1 })).datos.institucion, "Ayuntamiento");
      assert.equal((await crear({ categoriaId: 3 })).datos.institucion, "Edesur");
    });

    test("sin institución activa queda Sin asignar y avisa al administrador", async () => {
      const { datos } = await crear({ categoriaId: 2 });
      assert.equal(datos.estado, "Sin asignar");
      assert.equal(datos.institucion, null);
      const avisos = await api.sql("SELECT correo, estado FROM notificaciones WHERE reporte_id = $1", [datos.id]);
      assert.deepEqual(avisos, [{ correo: "admin@vozrd.test", estado: "enviado" }]);
    });

    test("solo el administrador reasigna y el cambio queda en el historial", async () => {
      const { datos: { id, codigo } } = await crear({ categoriaId: 2 });
      const reasignar = (token, institucionId) =>
        api.pedir("PATCH", `/reportes/${id}/asignacion`, { token, cuerpo: { institucionId } });
      assert.equal((await reasignar(api.tokens.institucionA, 1)).status, 403);
      assert.equal((await reasignar(api.tokens.admin, 99)).status, 400);
      assert.deepEqual((await reasignar(api.tokens.admin, 2)).datos, { id, estado: "Pendiente", institucion: "Edesur" });
      assert.equal((await reasignar(api.tokens.admin, 2)).status, 409);
      const { datos } = await api.pedir("GET", `/reportes/codigo/${codigo}`);
      assert.equal(datos.institucion, "Edesur");
      assert.equal(datos.historial.at(-1).comentario, "Asignado a Edesur");
    });

    test("fuera del municipio informa y no crea el reporte", async () => {
      const contar = async () => (await api.sql("SELECT count(*)::int AS n FROM reportes"))[0].n;
      const antes = await contar();
      const r = await crear({ latitud: 18.5, longitud: -68.5 });
      assert.equal(r.status, 422);
      assert.match(r.datos.campos.ubicacion, /todavía no está cubierta/);
      assert.equal(await contar(), antes);
    });
  });

  describe("cambiar el estado (HU-08)", () => {
    const cambiar = (id, cuerpo, token = api.tokens.institucionA) => api.pedir("PATCH", `/reportes/${id}/estado`, { token, cuerpo });
    const nuevo = async () => (await crear()).datos;

    test("recorre Pendiente, En proceso y Resuelto, y guarda quién y cuándo", async () => {
      const { id } = await nuevo();
      assert.equal((await cambiar(id, { estado: "En proceso", comentario: "Brigada en camino" })).status, 200);
      const sinEvidencia = await cambiar(id, { estado: "Resuelto" });
      assert.equal(sinEvidencia.status, 400);
      assert.ok(sinEvidencia.datos.campos.evidencia);

      const conFoto = new FormData();
      conFoto.append("estado", "Resuelto");
      conFoto.append("evidencia", new Blob([JPG]), "listo.jpg");
      const r = await cambiar(id, conFoto);
      assert.equal(r.datos.estado, "Resuelto");
      assert.match(r.datos.evidenciaUrl, /\.jpg$/);

      const historial = await api.sql("SELECT * FROM historial_estados WHERE reporte_id = $1 ORDER BY id", [id]);
      assert.deepEqual(historial.map((h) => h.estado_nuevo), ["Pendiente", "En proceso", "Resuelto"]);
      assert.equal(historial[1].usuario_id, 2);
      assert.ok(historial[1].creado_en);
    });

    test("solo el administrador puede reabrir un reporte resuelto", async () => {
      const { id } = await nuevo();
      await cambiar(id, { estado: "En proceso" });
      await cambiar(id, { estado: "Resuelto", comentario: "Listo" });
      assert.equal((await cambiar(id, { estado: "Pendiente" })).status, 409);
      assert.equal((await cambiar(id, { estado: "Pendiente" }, api.tokens.admin)).status, 200);
    });

    test("bloquea saltos, estados inventados y reportes de otra institución", async () => {
      const { id } = await nuevo();
      assert.equal((await cambiar(id, { estado: "Resuelto", comentario: "Listo" })).status, 409);
      assert.equal((await cambiar(id, { estado: "Perdido" })).status, 400);
      assert.equal((await cambiar(id, { estado: "En proceso" }, api.tokens.institucionB)).status, 403);
      assert.equal((await cambiar(id, { estado: "En proceso" }, api.tokens.ciudadana)).status, 403);
      assert.equal((await cambiar(999999, { estado: "En proceso" })).status, 404);
    });

    test("No corresponde exige motivo y devuelve el reporte al administrador", async () => {
      const { id } = await nuevo();
      assert.equal((await cambiar(id, { estado: "No corresponde" })).status, 400);
      const r = await cambiar(id, { estado: "No corresponde", comentario: "Es de Obras Públicas" });
      assert.equal(r.datos.estado, "Sin asignar");
      const [fila] = await api.sql("SELECT institucion_id FROM reportes WHERE id = $1", [id]);
      assert.equal(fila.institucion_id, null);
      assert.equal((await api.sql("SELECT 1 FROM notificaciones WHERE reporte_id = $1", [id])).length, 1);
    });
  });
});
