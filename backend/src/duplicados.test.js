import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { cambiarEstado, crearReporte } from "./pruebas/ayudas.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";

// Un grado de latitud son unos 111 km: 0.0002 son unos 22 m y 0.001 unos 111 m.
const PUNTO = { latitud: 18.75, longitud: -69.25 };
const cerca = { latitud: PUNTO.latitud + 0.0002, longitud: PUNTO.longitud };
const lejos = { latitud: PUNTO.latitud + 0.001, longitud: PUNTO.longitud };

describe("falsos y duplicados (HU-14)", { skip: omitir }, () => {
  let api;
  before(async () => { api = await iniciar(); });
  after(async () => {
    const urls = await api.sql("SELECT url FROM reporte_fotos");
    for (const { url } of urls) await rm(CARPETA_FOTOS + url.split("/").pop(), { force: true });
    await api.cerrar();
  });

  const marcar = (id, cuerpo, token = api.tokens.institucionA) => api.pedir("PATCH", `/reportes/${id}/marca`, { token, cuerpo });
  const detalle = (id, token = api.tokens.institucionA) => api.pedir("GET", `/reportes/${id}`, { token });

  describe("detección", () => {
    test("señala un posible duplicado a 50 m o menos, de la misma categoría y de las últimas 48 horas", async () => {
      const original = await crearReporte(api, PUNTO);
      const parecido = await crearReporte(api, cerca);
      const d = (await detalle(parecido.id)).datos;
      assert.equal(d.posibleDuplicado.codigo, original.codigo);
      const fila = (await api.pedir("GET", `/reportes?q=${parecido.codigo}`, { token: api.tokens.institucionA })).datos.datos[0];
      assert.equal(fila.posibleDuplicado, true);
      assert.equal((await detalle(original.id)).datos.posibleDuplicado, undefined);
    });

    test("no lo señala si está lejos, es de otra categoría o es viejo", async () => {
      const original = await crearReporte(api, { latitud: 18.3, longitud: -69.6 });
      const lejano = await crearReporte(api, { latitud: 18.3 + 0.001, longitud: -69.6 });
      const otraCategoria = await crearReporte(api, { latitud: 18.3, longitud: -69.6, categoriaId: 3 });
      await api.sql("UPDATE reportes SET creado_en = now() - interval '49 hours' WHERE id = $1", [original.id]);
      const reciente = await crearReporte(api, { latitud: 18.3, longitud: -69.6 });
      for (const r of [lejano, otraCategoria, reciente]) {
        const [fila] = await api.sql("SELECT posible_duplicado_de FROM reportes WHERE id = $1", [r.id]);
        assert.equal(fila.posible_duplicado_de, null, r.codigo);
      }
    });
  });

  describe("marcar como duplicado", () => {
    test("une el reporte al original: mismo estado, historial compartido y aviso a quien reportó", async () => {
      const original = await crearReporte(api, { latitud: 18.4, longitud: -69.4 });
      const repetido = await crearReporte(api, { latitud: 18.4002, longitud: -69.4, correo: "vecino@correo.com" });
      const antes = api.correos.length;
      const r = await marcar(repetido.id, { tipo: "duplicado", duplicadoDe: original.id });
      assert.deepEqual(r.datos, { id: repetido.id, estado: "Duplicado", duplicadoDe: original.id });
      const aviso = api.correos.slice(antes).find((c) => c.para === "vecino@correo.com");
      assert.match(aviso.cuerpo, new RegExp(original.codigo));

      await cambiarEstado(api, original.id, { estado: "En proceso", comentario: "Cuadrilla asignada" });
      const publico = (await api.pedir("GET", `/reportes/codigo/${repetido.codigo}`)).datos;
      assert.equal(publico.estado, "En proceso");
      assert.equal(publico.unidoA, original.codigo);
      assert.ok(publico.historial.some((h) => h.comentario === "Cuadrilla asignada"));
      assert.ok(publico.historial.some((h) => h.estado === "Duplicado" && h.comentario.includes(original.codigo)));

      const d = (await detalle(original.id)).datos;
      assert.deepEqual(d.vinculados.map((v) => v.codigo), [repetido.codigo]);
      assert.equal((await detalle(repetido.id)).datos.original.codigo, original.codigo);
    });

    test("el original debe existir, ser de la misma categoría y seguir vigente", async () => {
      const a = await crearReporte(api, { latitud: 18.45, longitud: -69.45 });
      const b = await crearReporte(api, { latitud: 18.46, longitud: -69.45 });
      const otraCategoria = await crearReporte(api, { latitud: 18.47, longitud: -69.45, categoriaId: 3 });
      assert.equal((await marcar(a.id, { tipo: "duplicado", duplicadoDe: a.id })).status, 400);
      assert.equal((await marcar(a.id, { tipo: "duplicado" })).status, 400);
      assert.equal((await marcar(a.id, { tipo: "duplicado", duplicadoDe: 999999 })).status, 404);
      const distinta = await marcar(a.id, { tipo: "duplicado", duplicadoDe: otraCategoria.id });
      assert.equal(distinta.status, 400);
      assert.match(distinta.datos.campos.duplicadoDe, /misma categoría/);
      await marcar(b.id, { tipo: "falso", motivo: "Foto de otro lugar" });
      assert.equal((await marcar(a.id, { tipo: "duplicado", duplicadoDe: b.id })).status, 400);
    });
  });

  describe("marcar como falso", () => {
    test("exige un motivo, cambia el estado y avisa a quien reportó", async () => {
      const r = await crearReporte(api, { latitud: 18.5, longitud: -69.5, correo: "bromista@correo.com" });
      const sinMotivo = await marcar(r.id, { tipo: "falso", motivo: "no" });
      assert.equal(sinMotivo.status, 400);
      assert.ok(sinMotivo.datos.campos.motivo);
      const antes = api.correos.length;
      const ok = await marcar(r.id, { tipo: "falso", motivo: "La foto es de otra ciudad" });
      assert.equal(ok.datos.estado, "Falso");
      assert.ok(api.correos.slice(antes).some((c) => c.para === "bromista@correo.com" && c.asunto.includes("Falso")));
      const publico = (await api.pedir("GET", `/reportes/codigo/${r.codigo}`)).datos;
      assert.equal(publico.estado, "Falso");
    });

    test("la tercera marca de una misma cuenta abre una sola alerta de reincidencia", async () => {
      const antes = api.correos.length;
      for (let i = 0; i < 4; i++) {
        const r = await crearReporte(api, { latitud: 18.55 + i * 0.01, longitud: -69.55 }, api.tokens.ciudadana);
        assert.equal((await marcar(r.id, { tipo: "falso", motivo: "Reporte sin fundamento" })).status, 200);
        const alertas = await api.sql("SELECT * FROM alertas WHERE tipo = 'reincidencia' AND abierta");
        assert.equal(alertas.length, i < 2 ? 0 : 1, `después de la marca ${i + 1}`);
      }
      const [alerta] = await api.sql("SELECT usuario_id, mensaje FROM alertas WHERE tipo = 'reincidencia'");
      assert.equal(alerta.usuario_id, 4);
      assert.match(alerta.mensaje, /3 reportes/);
      const avisos = api.correos.slice(antes).filter((c) => c.para === "admin@vozrd.test" && c.asunto.includes("reincidencia"));
      assert.equal(avisos.length, 1);
    });
  });

  test("solo se marcan reportes de la propia institución que aún están abiertos", async () => {
    const r = await crearReporte(api, { latitud: 18.6, longitud: -69.6 });
    assert.equal((await marcar(r.id, { tipo: "falso", motivo: "Motivo suficiente" }, api.tokens.institucionB)).status, 403);
    assert.equal((await marcar(r.id, { tipo: "falso", motivo: "Motivo suficiente" }, api.tokens.ciudadana)).status, 403);
    assert.equal((await marcar(r.id, { tipo: "raro" })).status, 400);
    await cambiarEstado(api, r.id, { estado: "En proceso" });
    await cambiarEstado(api, r.id, { estado: "Resuelto", comentario: "Listo" });
    assert.equal((await marcar(r.id, { tipo: "falso", motivo: "Motivo suficiente" })).status, 409);
  });
});
