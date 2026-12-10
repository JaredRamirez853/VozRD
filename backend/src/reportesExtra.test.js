import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { formulario } from "./pruebas/ayudas.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";

describe("reportes: límite anónimo y reenvíos (HU-04, HU-12)", { skip: omitir }, () => {
  let api;
  before(async () => { api = await iniciar(); });
  after(async () => {
    const urls = await api.sql("SELECT url FROM reporte_fotos");
    for (const { url } of urls) await rm(CARPETA_FOTOS + url.split("/").pop(), { force: true });
    await api.cerrar();
  });

  const enviar = (cambios, token) => api.pedir("POST", "/reportes", { token, cuerpo: formulario(cambios) });

  test("un reenvío con el mismo clienteId devuelve el reporte original y no crea otro", async () => {
    const primero = await enviar({ clienteId: "cel-1-0001", correo: "a@correo.com" });
    assert.equal(primero.status, 201);
    const repetido = await enviar({ clienteId: "cel-1-0001", correo: "a@correo.com" });
    assert.equal(repetido.status, 200);
    assert.equal(repetido.datos.id, primero.datos.id);
    assert.equal(repetido.datos.codigo, primero.datos.codigo);
    assert.equal(repetido.datos.repetido, true);
    assert.equal((await api.sql("SELECT 1 FROM reportes WHERE cliente_id = 'cel-1-0001'")).length, 1);
    assert.equal((await api.sql("SELECT 1 FROM reporte_fotos WHERE reporte_id = $1", [primero.datos.id])).length, 1);
  });

  test("dos envíos simultáneos con el mismo clienteId dejan un solo reporte", async () => {
    const [a, b] = await Promise.all([enviar({ clienteId: "cel-1-0002" }), enviar({ clienteId: "cel-1-0002" })]);
    assert.deepEqual([a.status, b.status].sort(), [200, 201]);
    assert.equal(a.datos.id, b.datos.id);
    assert.equal((await api.sql("SELECT 1 FROM reportes WHERE cliente_id = 'cel-1-0002'")).length, 1);
  });

  test("guarda el sector que escribió la persona", async () => {
    const r = await enviar({ sector: "  Cerca del parque central " });
    const [fila] = await api.sql("SELECT sector FROM reportes WHERE id = $1", [r.datos.id]);
    assert.equal(fila.sector, "Cerca del parque central");
  });

  describe("límite sin cuenta", () => {
    let anterior;
    before(() => { anterior = process.env.LIMITE_ANONIMOS_HORA; process.env.LIMITE_ANONIMOS_HORA = "5"; });
    after(() => { process.env.LIMITE_ANONIMOS_HORA = anterior; });

    test("al sexto reporte de una hora desde el mismo dispositivo responde 429 con el tiempo de espera", async () => {
      for (let i = 0; i < 5; i++) assert.equal((await enviar({ dispositivoId: "tel-limite" })).status, 201);
      const sexto = await enviar({ dispositivoId: "tel-limite" });
      assert.equal(sexto.status, 429);
      assert.match(sexto.datos.error, /Espera \d+ minutos? o crea una cuenta/);
      assert.ok(sexto.datos.reintentarEnMinutos >= 1 && sexto.datos.reintentarEnMinutos <= 60);
      assert.equal((await api.sql("SELECT 1 FROM reportes WHERE dispositivo_id = 'tel-limite'")).length, 5);
    });

    test("otro dispositivo y una cuenta no quedan limitados, y vencida la hora se puede reportar", async () => {
      assert.equal((await enviar({ dispositivoId: "tel-otro" })).status, 201);
      for (let i = 0; i < 6; i++) assert.equal((await enviar({}, api.tokens.ciudadana)).status, 201);
      await api.sql("UPDATE reportes SET creado_en = now() - interval '61 minutes' WHERE dispositivo_id = 'tel-limite'");
      assert.equal((await enviar({ dispositivoId: "tel-limite" })).status, 201);
    });

    test("sin dispositivoId el límite se aplica por dirección IP", async () => {
      // Las pruebas anteriores de este archivo ya enviaron algunos desde la misma IP.
      const [{ n }] = await api.sql("SELECT count(*)::int AS n FROM reportes WHERE dispositivo_id LIKE 'ip:%' AND creado_en > now() - interval '1 hour'");
      for (let i = n; i < 5; i++) assert.equal((await enviar({})).status, 201);
      assert.equal((await enviar({})).status, 429);
    });
  });
});
