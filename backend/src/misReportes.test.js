import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { cambiarEstado, crearReporte, formulario, JPG, registrar } from "./pruebas/ayudas.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";

describe("mis reportes (HU-10)", { skip: omitir }, () => {
  let api;
  let otra;
  before(async () => {
    api = await iniciar();
    otra = (await registrar(api, { correo: "otra@correo.com" })).token;
  });
  after(async () => {
    const urls = await api.sql("SELECT url FROM reporte_fotos");
    for (const { url } of urls) await rm(CARPETA_FOTOS + url.split("/").pop(), { force: true });
    await api.cerrar();
  });

  const mios = (token = api.tokens.ciudadana) => api.pedir("GET", "/mis-reportes", { token });
  const editar = (id, cuerpo, token = api.tokens.ciudadana) => api.pedir("PATCH", `/mis-reportes/${id}`, { token, cuerpo });

  test("lista solo los reportes de quien pregunta, del más nuevo al más viejo", async () => {
    const a = await crearReporte(api, {}, api.tokens.ciudadana);
    const b = await crearReporte(api, { categoriaId: 3 }, api.tokens.ciudadana);
    await crearReporte(api, {}, otra);
    await crearReporte(api, {});
    const r = await mios();
    assert.equal(r.status, 200);
    assert.deepEqual(r.datos.datos.map((x) => x.id).slice(0, 2), [b.id, a.id]);
    assert.ok(r.datos.datos.every((x) => x.codigo.startsWith("VRD-")));
    assert.equal(r.datos.datos[0].categoria, "Apagones");
    assert.match(r.datos.datos[0].foto, /^\/api\/uploads\//);
    assert.equal(r.datos.datos[0].editable, true);
    assert.equal((await mios(otra)).datos.total, 1);
  });

  test("filtra por estado y pide sesión de ciudadano", async () => {
    const { id } = await crearReporte(api, {}, api.tokens.ciudadana);
    await cambiarEstado(api, id, { estado: "En proceso" });
    const r = await api.pedir("GET", "/mis-reportes?estado=En%20proceso", { token: api.tokens.ciudadana });
    assert.ok(r.datos.datos.length >= 1 && r.datos.datos.every((x) => x.estado === "En proceso"));
    assert.equal(r.datos.datos.find((x) => x.id === id).editable, false);
    assert.equal((await api.pedir("GET", "/mis-reportes?estado=Perdido", { token: api.tokens.ciudadana })).status, 400);
    assert.equal((await api.pedir("GET", "/mis-reportes")).status, 401);
    assert.equal((await mios(api.tokens.institucionA)).status, 403);
  });

  test("el detalle trae fotos e historial y no se abre desde otra cuenta", async () => {
    const { id } = await crearReporte(api, {}, api.tokens.ciudadana);
    const r = await api.pedir("GET", `/mis-reportes/${id}`, { token: api.tokens.ciudadana });
    assert.equal(r.status, 200);
    assert.equal(r.datos.fotos.length, 1);
    assert.equal(r.datos.historial[0].estado, "Pendiente");
    assert.equal(r.datos.editable, true);
    assert.equal(r.datos.usuarioId, undefined);
    assert.equal((await api.pedir("GET", `/mis-reportes/${id}`, { token: otra })).status, 404);
    assert.equal((await api.pedir("GET", "/mis-reportes/999999", { token: otra })).status, 404);
  });

  describe("editar", () => {
    test("cambia la descripción y las fotos mientras está Pendiente", async () => {
      const { id } = await crearReporte(api, {}, api.tokens.ciudadana);
      const f = new FormData();
      f.append("descripcion", "El bache ya tiene medio metro de ancho");
      f.append("sector", "Cerca del colegio");
      f.append("fotos", new Blob([JPG], { type: "image/jpeg" }), "nueva.jpg");
      const r = await editar(id, f);
      assert.equal(r.status, 200);
      assert.equal(r.datos.descripcion, "El bache ya tiene medio metro de ancho");
      assert.equal(r.datos.sector, "Cerca del colegio");
      assert.equal(r.datos.fotos.length, 2);

      const quitar = new FormData();
      quitar.append("quitarFotos", String(r.datos.fotos[0].id));
      const sinUna = await editar(id, quitar);
      assert.equal(sinUna.datos.fotos.length, 1);
      assert.equal(sinUna.datos.fotos[0].id, r.datos.fotos[1].id);
    });

    test("exige entre 1 y 3 fotos", async () => {
      const { id } = await crearReporte(api, { fotos: [JPG, JPG, JPG] }, api.tokens.ciudadana);
      const detalle = (await api.pedir("GET", `/mis-reportes/${id}`, { token: api.tokens.ciudadana })).datos;

      const demas = new FormData();
      demas.append("fotos", new Blob([JPG]), "extra.jpg");
      const r = await editar(id, demas);
      assert.equal(r.status, 400);
      assert.ok(r.datos.campos.fotos);

      const todas = new FormData();
      for (const foto of detalle.fotos) todas.append("quitarFotos", String(foto.id));
      assert.equal((await editar(id, todas)).status, 400);
      assert.equal((await api.sql("SELECT 1 FROM reporte_fotos WHERE reporte_id = $1", [id])).length, 3);
    });

    test("al cambiar de categoría vuelve a elegir la institución y le avisa", async () => {
      const { id, codigo } = await crearReporte(api, { categoriaId: 1 }, api.tokens.ciudadana);
      const antes = api.correos.length;
      const r = await editar(id, { categoriaId: 3 });
      assert.equal(r.status, 200);
      assert.equal(r.datos.institucion, "Edesur");
      assert.equal(r.datos.estado, "Pendiente");
      const aviso = api.correos.slice(antes).find((c) => c.para === "b@vozrd.test");
      assert.match(aviso.asunto, new RegExp(codigo));
      const historial = await api.sql("SELECT estado_nuevo, comentario FROM historial_estados WHERE reporte_id = $1 ORDER BY id", [id]);
      assert.equal(historial.length, 2);
    });

    test("si ninguna institución atiende la nueva categoría queda Sin asignar", async () => {
      const { id } = await crearReporte(api, { categoriaId: 1 }, api.tokens.ciudadana);
      const r = await editar(id, { categoriaId: 2 });
      assert.equal(r.datos.estado, "Sin asignar");
      assert.equal(r.datos.institucion, null);
      assert.equal((await mios()).datos.datos.find((x) => x.id === id).editable, true);
    });

    test("no deja mover el reporte fuera de la zona cubierta", async () => {
      const { id } = await crearReporte(api, {}, api.tokens.ciudadana);
      const r = await editar(id, { latitud: 18.5, longitud: -68.5 });
      assert.equal(r.status, 422);
      assert.match(r.datos.campos.ubicacion, /todavía no está cubierta/);
      const [fila] = await api.sql("SELECT longitud::float8 AS longitud FROM reportes WHERE id = $1", [id]);
      assert.notEqual(fila.longitud, -68.5);
    });

    test("valida los campos y no deja editar lo que ya atiende alguien o es de otra persona", async () => {
      const { id } = await crearReporte(api, {}, api.tokens.ciudadana);
      assert.equal((await editar(id, { descripcion: "corta" })).status, 400);
      assert.equal((await editar(id, { categoriaId: 99 })).status, 400);
      assert.equal((await editar(id, { descripcion: "Otra descripción larga" }, otra)).status, 404);
      await cambiarEstado(api, id, { estado: "En proceso" });
      const r = await editar(id, { descripcion: "Otra descripción larga" });
      assert.equal(r.status, 409);
      assert.match(r.datos.error, /en proceso/);
    });
  });

  describe("cancelar", () => {
    test("pasa a Cancelado, queda en el historial y avisa a la institución", async () => {
      const { id, codigo } = await crearReporte(api, {}, api.tokens.ciudadana);
      const antes = api.correos.length;
      const r = await api.pedir("POST", `/mis-reportes/${id}/cancelar`, { token: api.tokens.ciudadana, cuerpo: { motivo: "Ya lo arreglaron" } });
      assert.deepEqual(r.datos, { id, estado: "Cancelado" });
      const historial = await api.sql("SELECT estado_nuevo, comentario FROM historial_estados WHERE reporte_id = $1 ORDER BY id DESC LIMIT 1", [id]);
      assert.deepEqual(historial[0], { estado_nuevo: "Cancelado", comentario: "Ya lo arreglaron" });
      assert.ok(api.correos.slice(antes).some((c) => c.para === "a@vozrd.test" && c.asunto.includes(codigo)));
      const publico = await api.pedir("GET", `/reportes/codigo/${codigo}`);
      assert.equal(publico.datos.estado, "Cancelado");
      assert.equal((await editar(id, { descripcion: "Algo más largo aquí" })).status, 409);
    });

    test("no cancela un reporte que ya está en proceso ni uno ajeno", async () => {
      const { id } = await crearReporte(api, {}, api.tokens.ciudadana);
      assert.equal((await api.pedir("POST", `/mis-reportes/${id}/cancelar`, { token: otra, cuerpo: {} })).status, 404);
      await cambiarEstado(api, id, { estado: "En proceso" });
      const r = await api.pedir("POST", `/mis-reportes/${id}/cancelar`, { token: api.tokens.ciudadana, cuerpo: {} });
      assert.equal(r.status, 409);
    });
  });
});
