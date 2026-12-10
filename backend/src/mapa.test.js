import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { cambiarEstado, crearReporte } from "./pruebas/ayudas.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";

describe("mapa público (HU-11)", { skip: omitir }, () => {
  let api;
  let r;
  before(async () => {
    api = await iniciar();
    r = {
      pendiente: await crearReporte(api, { descripcion: "Bache con datos privados 8095551234" }, api.tokens.ciudadana),
      proceso: await crearReporte(api, { categoriaId: 3 }),
      resuelto: await crearReporte(api, {}),
      sinAsignar: await crearReporte(api, { categoriaId: 2 }),
      cancelado: await crearReporte(api, {}, api.tokens.ciudadana),
      falso: await crearReporte(api, {}),
      duplicado: await crearReporte(api, {}),
    };
    await cambiarEstado(api, r.proceso.id, { estado: "En proceso" }, api.tokens.institucionB);
    await cambiarEstado(api, r.resuelto.id, { estado: "En proceso" });
    await cambiarEstado(api, r.resuelto.id, { estado: "Resuelto", comentario: "Listo" });
    await api.pedir("POST", `/mis-reportes/${r.cancelado.id}/cancelar`, { token: api.tokens.ciudadana, cuerpo: {} });
    const marca = (id, cuerpo) => api.pedir("PATCH", `/reportes/${id}/marca`, { token: api.tokens.institucionA, cuerpo });
    await marca(r.falso.id, { tipo: "falso", motivo: "Reporte inventado" });
    await marca(r.duplicado.id, { tipo: "duplicado", duplicadoDe: r.pendiente.id });
  });
  after(async () => {
    const urls = await api.sql("SELECT url FROM reporte_fotos");
    for (const { url } of urls) await rm(CARPETA_FOTOS + url.split("/").pop(), { force: true });
    await api.cerrar();
  });

  const mapa = (consulta = "") => api.pedir("GET", `/mapa${consulta}`);

  test("es público y solo muestra reportes vigentes", async () => {
    const res = await mapa();
    assert.equal(res.status, 200);
    const estados = res.datos.datos.map((p) => p.estado).sort();
    assert.deepEqual(estados, ["En proceso", "Pendiente", "Resuelto", "Sin asignar"]);
    assert.equal(res.datos.total, 4);
  });

  test("cada punto trae categoría, estado, fecha, foto y lugar, y nada que identifique a alguien", async () => {
    const res = await mapa("?estado=Pendiente");
    const [punto] = res.datos.datos;
    assert.deepEqual(Object.keys(punto).sort(), ["categoria", "categoriaId", "estado", "fecha", "foto", "id", "latitud", "longitud"]);
    assert.match(punto.foto, /^\/api\/uploads\//);
    const texto = JSON.stringify(res.datos);
    for (const prohibido of [r.pendiente.codigo, "8095551234", "ana@vozrd.test", "descripcion", "usuario"]) {
      assert.ok(!texto.includes(prohibido), prohibido);
    }
  });

  test("filtra por categoría, estado y fechas", async () => {
    assert.equal((await mapa("?categoriaId=3")).datos.total, 1);
    assert.equal((await mapa("?estado=Resuelto")).datos.total, 1);
    assert.equal((await mapa("?estado=Falso")).status, 400);
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Santo_Domingo" });
    assert.equal((await mapa(`?desde=${hoy}&hasta=${hoy}`)).datos.total, 4);
    assert.equal((await mapa("?desde=2020-01-01&hasta=2020-12-31")).datos.total, 0);
    assert.equal((await mapa("?desde=pronto")).status, 400);
    assert.equal((await mapa("?categoriaId=abc")).status, 400);
  });
});
