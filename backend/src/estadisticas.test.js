import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { cambiarEstado, crearReporte } from "./pruebas/ayudas.js";
import { CARPETA_FOTOS } from "./servicios/fotos.js";

describe("estadísticas y exportación (HU-13)", { skip: omitir }, () => {
  let api;
  before(async () => {
    api = await iniciar();
    const resuelto = await crearReporte(api, { descripcion: "=HYPERLINK(\"http://malo.test\",\"clic\"), con coma" });
    const enProceso = await crearReporte(api, {});
    await crearReporte(api, {});
    await crearReporte(api, { categoriaId: 3 });
    await crearReporte(api, { categoriaId: 2 });
    const falso = await crearReporte(api, {});
    const cancelado = await crearReporte(api, {}, api.tokens.ciudadana);

    await cambiarEstado(api, resuelto.id, { estado: "En proceso" });
    await cambiarEstado(api, resuelto.id, { estado: "Resuelto", comentario: "Listo" });
    await cambiarEstado(api, enProceso.id, { estado: "En proceso" });
    await api.pedir("PATCH", `/reportes/${falso.id}/marca`, { token: api.tokens.institucionA, cuerpo: { tipo: "falso", motivo: "Inventado por completo" } });
    await api.pedir("POST", `/mis-reportes/${cancelado.id}/cancelar`, { token: api.tokens.ciudadana, cuerpo: {} });

    // Tiempos fijos: ambos nacen hace 10 h. El primero pasa a En proceso a las 2 h y se resuelve a las 6 h; el segundo a las 4 h.
    await api.sql("UPDATE reportes SET creado_en = now() - interval '10 hours' WHERE id = ANY($1)", [[resuelto.id, enProceso.id]]);
    await api.sql(
      `UPDATE historial_estados SET creado_en = now() - interval '10 hours' - interval '0' + CASE
         WHEN estado_nuevo = 'Pendiente' THEN interval '0'
         WHEN estado_nuevo = 'En proceso' AND reporte_id = $1 THEN interval '2 hours'
         WHEN estado_nuevo = 'Resuelto' THEN interval '6 hours'
         WHEN estado_nuevo = 'En proceso' THEN interval '4 hours' END
       WHERE reporte_id = ANY($2)`,
      [resuelto.id, [resuelto.id, enProceso.id]]
    );
  });
  after(async () => {
    const urls = await api.sql("SELECT url FROM reporte_fotos");
    for (const { url } of urls) await rm(CARPETA_FOTOS + url.split("/").pop(), { force: true });
    await api.cerrar();
  });

  const estadisticas = (consulta = "", token = api.tokens.admin) => api.pedir("GET", `/estadisticas${consulta}`, { token });

  test("el administrador ve totales por estado y los reportes descartados aparte", async () => {
    const { status, datos } = await estadisticas();
    assert.equal(status, 200);
    assert.equal(datos.total, 5);
    assert.deepEqual(datos.estados, { Pendiente: 2, "En proceso": 1, Resuelto: 1, "Sin asignar": 1 });
    assert.equal(datos.descartados, 2);
    assert.equal(datos.sinDatos, false);
  });

  test("calcula los tiempos promedio de respuesta y de resolución en horas", async () => {
    const { datos } = await estadisticas();
    assert.equal(datos.horasPromedioRespuesta, 3);
    assert.equal(datos.horasPromedioResolucion, 6);
  });

  test("agrupa por categoría y por zona y entrega los puntos del mapa de calor", async () => {
    const { datos } = await estadisticas();
    assert.deepEqual(datos.porCategoria.map((c) => [c.categoria, c.total, c.resueltos]), [["Baches", 3, 1], ["Apagones", 1, 0], ["Basura", 1, 0]]);
    assert.deepEqual(datos.porZona.map((z) => [z.zona, z.total]), [["Centro", 5]]);
    assert.equal(datos.puntosCalor.length, 5);
    assert.deepEqual(Object.keys(datos.puntosCalor[0]).sort(), ["latitud", "longitud"]);
  });

  test("una institución solo mide lo suyo", async () => {
    const a = await estadisticas("", api.tokens.institucionA);
    assert.equal(a.datos.total, 3);
    assert.equal(a.datos.estados["Sin asignar"], 0);
    assert.equal(a.datos.descartados, 2);
    const b = await estadisticas("", api.tokens.institucionB);
    assert.equal(b.datos.total, 1);
    const intento = await estadisticas("?institucionId=2", api.tokens.institucionA);
    assert.equal(intento.datos.total, 3);
    assert.equal((await estadisticas("?institucionId=2")).datos.total, 1);
  });

  test("filtra por categoría y por rango de fechas, y avisa cuando no hay datos", async () => {
    assert.equal((await estadisticas("?categoriaId=3")).datos.total, 1);
    const vacio = (await estadisticas("?desde=2020-01-01&hasta=2020-01-31")).datos;
    assert.equal(vacio.sinDatos, true);
    assert.equal(vacio.total, 0);
    assert.equal(vacio.horasPromedioRespuesta, null);
    assert.deepEqual(vacio.rango, { desde: "2020-01-01", hasta: "2020-01-31" });
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Santo_Domingo" });
    assert.equal((await estadisticas(`?desde=${hoy}&hasta=${hoy}`)).datos.total, 5);
  });

  test("rechaza fechas mal escritas o al revés y pide rol de institución", async () => {
    assert.equal((await estadisticas("?desde=ayer")).status, 400);
    const alReves = await estadisticas("?desde=2026-02-01&hasta=2026-01-01");
    assert.equal(alReves.status, 400);
    assert.match(alReves.datos.campos.desde, /posterior/);
    assert.equal((await estadisticas("", api.tokens.ciudadana)).status, 403);
    assert.equal((await api.pedir("GET", "/estadisticas")).status, 401);
  });

  describe("exportar a CSV", () => {
    test("entrega un archivo con encabezado, una fila por reporte y el filtro aplicado", async () => {
      const r = await api.texto("/estadisticas/exportar", { token: api.tokens.institucionA });
      assert.equal(r.status, 200);
      assert.match(r.tipo, /text\/csv/);
      assert.match(r.disposicion, /reportes-vozrd\.csv/);
      assert.ok(r.texto.startsWith("﻿codigo,categoria,estado"));
      const lineas = r.texto.trim().split("\r\n");
      assert.equal(lineas.length, 1 + 5);
      const apagones = await api.texto("/estadisticas/exportar?categoriaId=3", { token: api.tokens.admin });
      assert.equal(apagones.texto.trim().split("\r\n").length, 2);
    });

    test("neutraliza fórmulas y escapa comas y comillas", async () => {
      const { texto } = await api.texto("/estadisticas/exportar", { token: api.tokens.institucionA });
      assert.ok(texto.includes(`"'=HYPERLINK(""http://malo.test"",""clic""), con coma"`));
      assert.ok(!/,=HYPERLINK/.test(texto));
    });

    test("avisa si no hay nada que exportar y exige rol", async () => {
      const vacio = await api.pedir("GET", "/estadisticas/exportar?desde=2020-01-01&hasta=2020-01-02", { token: api.tokens.admin });
      assert.equal(vacio.status, 404);
      assert.equal((await api.texto("/estadisticas/exportar", { token: api.tokens.ciudadana })).status, 403);
    });
  });
});
