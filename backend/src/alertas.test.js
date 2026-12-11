import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import bcrypt from "bcryptjs";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { cambiarEstado, crearReporte, iniciarSesion } from "./pruebas/ayudas.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";

describe("alertas al administrador (HU-15)", { skip: omitir }, () => {
  let api;
  before(async () => {
    api = await iniciar();
    // Ambas instituciones entraron hace poco, salvo que cada prueba diga otra cosa.
    await api.sql("UPDATE usuarios SET ultimo_acceso = now() WHERE institucion_id IS NOT NULL");
  });
  after(async () => {
    const urls = await api.sql("SELECT url FROM reporte_fotos");
    for (const { url } of urls) await rm(CARPETA_FOTOS + url.split("/").pop(), { force: true });
    await api.cerrar();
  });

  const revisar = () => api.pedir("POST", "/alertas/revisar", { token: api.tokens.admin });
  const abiertas = (tipo) => api.sql("SELECT * FROM alertas WHERE abierta AND tipo = $1 ORDER BY id", [tipo]);

  describe("reportes estancados", () => {
    test("un reporte Pendiente de más de 7 días abre una alerta, una sola vez", async () => {
      const viejo = await crearReporte(api, {});
      const reciente = await crearReporte(api, {});
      await api.sql("UPDATE reportes SET actualizado_en = now() - interval '8 days' WHERE id = $1", [viejo.id]);
      await api.sql("UPDATE reportes SET actualizado_en = now() - interval '6 days' WHERE id = $1", [reciente.id]);
      const antes = api.correos.length;

      assert.deepEqual((await revisar()).datos, { nuevas: 1, cerradas: 0 });
      const [alerta] = await abiertas("reporte_estancado");
      assert.equal(alerta.reporte_id, viejo.id);
      assert.equal(alerta.institucion_id, 1);
      assert.match(alerta.mensaje, new RegExp(`${viejo.codigo} lleva 8 días`));
      assert.equal(api.correos.slice(antes).filter((c) => c.para === "admin@vozrd.test").length, 1);

      // El encargado de la institución recibe su propio recordatorio, y los de otra institución no.
      const recordatorios = api.correos.slice(antes).filter((c) => /sin atender hace más de 7 días/.test(c.asunto));
      assert.equal(recordatorios.length, 1);
      assert.equal(recordatorios[0].para, "a@vozrd.test");
      assert.match(recordatorios[0].cuerpo, new RegExp(viejo.codigo));

      assert.deepEqual((await revisar()).datos, { nuevas: 0, cerradas: 0 });
      assert.equal(api.correos.slice(antes).filter((c) => /sin atender/.test(c.asunto)).length, 1);
      assert.equal((await abiertas("reporte_estancado")).length, 1);
    });

    test("la alerta se cierra sola cuando el reporte avanza", async () => {
      const { id } = await crearReporte(api, {});
      await api.sql("UPDATE reportes SET actualizado_en = now() - interval '9 days' WHERE id = $1", [id]);
      await revisar();
      const total = (await abiertas("reporte_estancado")).length;
      await cambiarEstado(api, id, { estado: "En proceso" });
      assert.equal((await abiertas("reporte_estancado")).length, total - 1);
      const [cerrada] = await api.sql("SELECT abierta, cerrada_en FROM alertas WHERE reporte_id = $1", [id]);
      assert.equal(cerrada.abierta, false);
      assert.ok(cerrada.cerrada_en);
    });

    test("la revisión cierra alertas cuyo reporte ya no cumple la condición", async () => {
      const { id } = await crearReporte(api, {});
      await api.sql("UPDATE reportes SET actualizado_en = now() - interval '9 days' WHERE id = $1", [id]);
      await revisar();
      await api.sql("UPDATE reportes SET actualizado_en = now() WHERE id = $1", [id]);
      const r = await revisar();
      assert.ok(r.datos.cerradas >= 1);
      assert.equal((await abiertas("reporte_estancado")).filter((a) => a.reporte_id === id).length, 0);
    });
  });

  describe("instituciones sin actividad", () => {
    test("abre la alerta a los 15 días, la marca en la lista de instituciones y se cierra al iniciar sesión", async () => {
      await api.sql("UPDATE usuarios SET ultimo_acceso = now() - interval '16 days' WHERE institucion_id = 2");
      await api.sql("UPDATE instituciones SET creado_en = now() - interval '60 days'");
      const hash = await bcrypt.hash("Clave1234!", 4);
      await api.sql("UPDATE usuarios SET contrasena_hash = $1 WHERE id = 3", [hash]);

      await revisar();
      const [alerta] = await abiertas("institucion_inactiva");
      assert.equal(alerta.institucion_id, 2);
      assert.match(alerta.mensaje, /Edesur no inicia sesión desde hace 16 días/);

      const lista = (await api.pedir("GET", "/instituciones", { token: api.tokens.admin })).datos;
      assert.deepEqual(lista.map((i) => [i.nombre, i.sinActividad]), [["Ayuntamiento", false], ["Edesur", true]]);

      assert.equal((await iniciarSesion(api, "b@vozrd.test", "Clave1234!")).status, 200);
      assert.equal((await abiertas("institucion_inactiva")).length, 0);
      const despues = (await api.pedir("GET", "/instituciones", { token: api.tokens.admin })).datos;
      assert.equal(despues.find((i) => i.nombre === "Edesur").sinActividad, false);
    });

    test("una institución que nunca entró cuenta desde que se creó", async () => {
      await api.sql("UPDATE usuarios SET ultimo_acceso = NULL WHERE institucion_id = 1");
      await api.sql("UPDATE instituciones SET creado_en = now() - interval '3 days' WHERE id = 1");
      await revisar();
      assert.equal((await abiertas("institucion_inactiva")).length, 0);
      await api.sql("UPDATE instituciones SET creado_en = now() - interval '20 days' WHERE id = 1");
      await revisar();
      assert.equal((await abiertas("institucion_inactiva")).length, 1);
    });

    test("una institución desactivada deja de generar alertas", async () => {
      await api.sql("UPDATE instituciones SET activa = FALSE WHERE id = 1");
      const r = await revisar();
      assert.ok(r.datos.cerradas >= 1);
      assert.equal((await abiertas("institucion_inactiva")).length, 0);
      await api.sql("UPDATE instituciones SET activa = TRUE WHERE id = 1");
    });
  });

  describe("panel del administrador", () => {
    test("lista las abiertas y las cerradas, y deja cerrar una a mano", async () => {
      const { id } = await crearReporte(api, {});
      await api.sql("UPDATE reportes SET actualizado_en = now() - interval '12 days' WHERE id = $1", [id]);
      await revisar();
      const lista = (await api.pedir("GET", "/alertas", { token: api.tokens.admin })).datos;
      const alerta = lista.datos.find((a) => a.reporteId === id);
      assert.equal(alerta.tipo, "reporte_estancado");
      assert.equal(alerta.institucion, "Ayuntamiento");
      assert.match(alerta.reporteCodigo, /^VRD-/);

      assert.deepEqual((await api.pedir("PATCH", `/alertas/${alerta.id}/cerrar`, { token: api.tokens.admin })).datos, { id: alerta.id, abierta: false });
      assert.equal((await api.pedir("PATCH", `/alertas/${alerta.id}/cerrar`, { token: api.tokens.admin })).status, 409);
      assert.equal((await api.pedir("PATCH", "/alertas/999999/cerrar", { token: api.tokens.admin })).status, 404);
      const cerradas = (await api.pedir("GET", "/alertas?estado=cerradas", { token: api.tokens.admin })).datos.datos;
      assert.ok(cerradas.some((a) => a.id === alerta.id));
      assert.equal((await api.pedir("GET", "/alertas?estado=raras", { token: api.tokens.admin })).status, 400);
    });

    test("solo el administrador entra", async () => {
      for (const token of [api.tokens.institucionA, api.tokens.ciudadana]) {
        assert.equal((await api.pedir("GET", "/alertas", { token })).status, 403);
        assert.equal((await api.pedir("POST", "/alertas/revisar", { token })).status, 403);
      }
      assert.equal((await api.pedir("GET", "/alertas")).status, 401);
    });
  });

  test("al crear una institución se le envía la invitación por correo", async () => {
    const antes = api.correos.length;
    const r = await api.pedir("POST", "/instituciones", {
      token: api.tokens.admin,
      cuerpo: { nombre: "Obras Públicas", correo: "obras@vozrd.test", categorias: [2], zonas: [1] },
    });
    assert.equal(r.status, 201);
    const correo = api.correos.slice(antes).find((c) => c.para === "obras@vozrd.test");
    assert.ok(correo.cuerpo.includes(r.datos.enlaceInvitacion));
    assert.equal(r.datos.sinActividad, false);
  });
});
