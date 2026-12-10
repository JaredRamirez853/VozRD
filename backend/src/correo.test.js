import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { cambiarEstado, crearReporte, registrar } from "./pruebas/ayudas.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";

describe("avisos por correo (HU-09)", { skip: omitir }, () => {
  let api;
  before(async () => { api = await iniciar(); });
  after(async () => {
    const urls = await api.sql("SELECT url FROM reporte_fotos");
    for (const { url } of urls) await rm(CARPETA_FOTOS + url.split("/").pop(), { force: true });
    await api.cerrar();
  });

  const paraEl = (correo, desde) => api.correos.slice(desde).filter((c) => c.para === correo);

  test("avisa a la cuenta del ciudadano en cada cambio, con el comentario y el enlace de seguimiento", async () => {
    const r = await crearReporte(api, {}, api.tokens.ciudadana);
    const antes = api.correos.length;
    await cambiarEstado(api, r.id, { estado: "En proceso", comentario: "Brigada en camino" });
    const [correo] = paraEl("ana@vozrd.test", antes);
    assert.match(correo.asunto, new RegExp(`${r.codigo} ahora está En proceso`));
    assert.match(correo.cuerpo, /Brigada en camino/);
    assert.match(correo.cuerpo, new RegExp(`/consultar/${r.codigo}`));
    const [fila] = await api.sql("SELECT estado, intentos, reporte_id FROM notificaciones WHERE correo = 'ana@vozrd.test' ORDER BY id DESC LIMIT 1");
    assert.deepEqual(fila, { estado: "enviado", intentos: 1, reporte_id: r.id });
  });

  test("respeta la preferencia de quien desactivó los avisos", async () => {
    const { token } = await registrar(api, { correo: "callada@correo.com" });
    await api.pedir("PATCH", "/auth/me", { token, cuerpo: { recibirAvisos: false } });
    const r = await crearReporte(api, {}, token);
    const antes = api.correos.length;
    await cambiarEstado(api, r.id, { estado: "En proceso" });
    assert.equal(paraEl("callada@correo.com", antes).length, 0);
  });

  test("a quien reportó sin cuenta le escribe solo si dejó correo", async () => {
    const conCorreo = await crearReporte(api, { correo: "vecina@correo.com" });
    const sinCorreo = await crearReporte(api, {});
    const antes = api.correos.length;
    await cambiarEstado(api, conCorreo.id, { estado: "En proceso" });
    await cambiarEstado(api, sinCorreo.id, { estado: "En proceso" });
    assert.equal(paraEl("vecina@correo.com", antes).length, 1);
    assert.equal(api.correos.length - antes, 1);
  });

  test("reintenta hasta 3 veces y deja registrados los intentos", async () => {
    const r = await crearReporte(api, { correo: "reintento@correo.com" });
    api.fallarEnvios(2);
    await cambiarEstado(api, r.id, { estado: "En proceso" });
    const [fila] = await api.sql("SELECT estado, intentos FROM notificaciones WHERE correo = 'reintento@correo.com' ORDER BY id DESC LIMIT 1");
    assert.deepEqual(fila, { estado: "enviado", intentos: 3 });
  });

  test("si el correo falla las 3 veces, el cambio de estado igual queda guardado", async () => {
    const r = await crearReporte(api, { correo: "caido@correo.com" });
    api.fallarEnvios(3);
    const cambio = await api.pedir("PATCH", `/reportes/${r.id}/estado`, { token: api.tokens.institucionA, cuerpo: { estado: "En proceso" } });
    assert.equal(cambio.status, 200);
    const [fila] = await api.sql("SELECT estado, intentos, ultimo_error FROM notificaciones WHERE correo = 'caido@correo.com' ORDER BY id DESC LIMIT 1");
    assert.deepEqual(fila, { estado: "fallido", intentos: 3, ultimo_error: "SMTP caído" });
    const [reporte] = await api.sql("SELECT estado FROM reportes WHERE id = $1", [r.id]);
    assert.equal(reporte.estado, "En proceso");
    api.fallarEnvios(0);
  });

  describe("enviar el código de seguimiento", () => {
    test("manda el código al correo indicado, hasta 3 veces por reporte", async () => {
      const r = await crearReporte(api, {});
      const enviar = (correo) => api.pedir("POST", `/reportes/codigo/${r.codigo.toLowerCase()}/correo`, { cuerpo: { correo } });
      const antes = api.correos.length;
      assert.equal((await enviar("guarda@correo.com")).status, 200);
      const [correo] = paraEl("guarda@correo.com", antes);
      assert.match(correo.cuerpo, new RegExp(r.codigo));
      assert.equal((await enviar("guarda@correo.com")).status, 200);
      assert.equal((await enviar("guarda@correo.com")).status, 200);
      const cuarta = await enviar("guarda@correo.com");
      assert.equal(cuarta.status, 429);
    });

    test("valida el correo y el código", async () => {
      const r = await crearReporte(api, {});
      assert.equal((await api.pedir("POST", `/reportes/codigo/${r.codigo}/correo`, { cuerpo: { correo: "no" } })).status, 400);
      assert.equal((await api.pedir("POST", "/reportes/codigo/VRD-NOHAY0/correo", { cuerpo: { correo: "a@b.co" } })).status, 404);
    });
  });
});
