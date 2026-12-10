import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { cambiarEstado, crearReporte, JPG } from "./pruebas/ayudas.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";

describe("bandeja de la institución (HU-07)", { skip: omitir }, () => {
  let api;
  let ids;
  before(async () => {
    api = await iniciar();
    // Ayuntamiento: baches (2, uno En proceso) y una nota de otra categoría sin institución; Edesur: apagón.
    const a = await crearReporte(api, { descripcion: "Bache profundo frente a la escuela", sector: "Villa Mella" });
    const b = await crearReporte(api, { descripcion: "Hueco enorme en la avenida", sector: "Los Mina" });
    const c = await crearReporte(api, { categoriaId: 3, descripcion: "Sin luz desde la madrugada", sector: "Villa Mella" });
    const d = await crearReporte(api, { categoriaId: 2, descripcion: "Basura acumulada en la esquina" });
    await cambiarEstado(api, b.id, { estado: "En proceso" });
    await api.sql("UPDATE reportes SET creado_en = now() - interval '10 days' WHERE id = $1", [a.id]);
    ids = { a, b, c, d };
  });
  after(async () => {
    const urls = await api.sql("SELECT url FROM reporte_fotos");
    for (const { url } of urls) await rm(CARPETA_FOTOS + url.split("/").pop(), { force: true });
    await api.cerrar();
  });

  const bandeja = (consulta = "", token = api.tokens.institucionA) => api.pedir("GET", `/reportes${consulta}`, { token });
  const idsDe = (r) => r.datos.datos.map((x) => x.id).sort((x, y) => x - y);

  test("cada institución ve solo lo suyo, el administrador ve todo", async () => {
    assert.deepEqual(idsDe(await bandeja()), [ids.a.id, ids.b.id].sort((x, y) => x - y));
    assert.deepEqual(idsDe(await bandeja("", api.tokens.institucionB)), [ids.c.id]);
    const admin = await bandeja("", api.tokens.admin);
    assert.equal(admin.datos.total, 4);
    assert.deepEqual(idsDe(await bandeja("?institucionId=2", api.tokens.admin)), [ids.c.id]);
    assert.deepEqual(idsDe(await bandeja("?institucionId=ninguna", api.tokens.admin)), [ids.d.id]);
  });

  test("una institución no puede mirar la de otra con el filtro", async () => {
    assert.deepEqual(idsDe(await bandeja("?institucionId=2")), [ids.a.id, ids.b.id].sort((x, y) => x - y));
  });

  test("filtra por estado, categoría, fechas, sector y texto", async () => {
    assert.deepEqual(idsDe(await bandeja("?estado=En%20proceso")), [ids.b.id]);
    assert.deepEqual(idsDe(await bandeja("?categoriaId=3", api.tokens.admin)), [ids.c.id]);
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Santo_Domingo" });
    assert.deepEqual(idsDe(await bandeja(`?desde=${hoy}`)), [ids.b.id]);
    assert.deepEqual(idsDe(await bandeja(`?hasta=${hoy}`)).length, 2);
    assert.deepEqual(idsDe(await bandeja("?sector=villa", api.tokens.admin)), [ids.a.id, ids.c.id].sort((x, y) => x - y));
    assert.deepEqual(idsDe(await bandeja("?q=escuela")), [ids.a.id]);
    assert.deepEqual(idsDe(await bandeja(`?q=${ids.b.codigo.toLowerCase()}`)), [ids.b.id]);
    assert.deepEqual(idsDe(await bandeja("?q=100%25")), []);
  });

  test("combina filtros y rechaza valores inválidos", async () => {
    assert.deepEqual(idsDe(await bandeja("?estado=Pendiente&sector=mina")), []);
    for (const consulta of ["?estado=Perdido", "?categoriaId=x", "?desde=ayer"]) {
      assert.equal((await bandeja(consulta)).status, 400, consulta);
    }
  });

  test("pagina y ordena del más nuevo al más viejo", async () => {
    const primera = await bandeja("?limite=1&pagina=1");
    assert.equal(primera.datos.datos.length, 1);
    assert.equal(primera.datos.total, 2);
    assert.equal(primera.datos.paginas, 2);
    assert.equal(primera.datos.datos[0].id, ids.b.id);
    assert.equal((await bandeja("?limite=1&pagina=2")).datos.datos[0].id, ids.a.id);
  });

  test("cada fila trae lo necesario para la lista y el mapa", async () => {
    const [fila] = (await bandeja("?q=escuela")).datos.datos;
    assert.deepEqual(Object.keys(fila).sort(), [
      "categoria", "categoriaId", "codigo", "creadoEn", "descripcion", "estado", "foto", "id", "institucion",
      "latitud", "longitud", "posibleDuplicado", "sector",
    ]);
    assert.match(fila.foto, /^\/api\/uploads\//);
  });

  test("el detalle trae fotos e historial y no se abre desde otra institución", async () => {
    const r = await api.pedir("GET", `/reportes/${ids.b.id}`, { token: api.tokens.institucionA });
    assert.equal(r.status, 200);
    assert.equal(r.datos.fotos.length, 1);
    assert.deepEqual(r.datos.historial.map((h) => h.estado), ["Pendiente", "En proceso"]);
    assert.equal(r.datos.historial[1].autor, "Ayuntamiento");
    assert.equal(r.datos.anonimo, true);
    assert.equal(r.datos.usuarioId, undefined);
    assert.equal((await api.pedir("GET", `/reportes/${ids.b.id}`, { token: api.tokens.institucionB })).status, 403);
    assert.equal((await api.pedir("GET", `/reportes/${ids.b.id}`, { token: api.tokens.admin })).status, 200);
    assert.equal((await api.pedir("GET", "/reportes/999999", { token: api.tokens.admin })).status, 404);
  });

  test("pide sesión y rol de institución", async () => {
    assert.equal((await api.pedir("GET", "/reportes")).status, 401);
    assert.equal((await bandeja("", api.tokens.ciudadana)).status, 403);
  });
});
