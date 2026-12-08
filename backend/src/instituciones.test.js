import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { iniciar, omitir } from "./pruebas/entorno.js";

describe("instituciones, categorías y zonas (HU-03)", { skip: omitir }, () => {
  let api, admin;
  before(async () => {
    api = await iniciar();
    admin = api.tokens.admin;
  });
  after(() => api?.cerrar());

  const nueva = (cambios) => ({ nombre: "Obras", correo: "obras@vozrd.test", categorias: [2], zonas: [1], ...cambios });

  test("las categorías y zonas son públicas", async () => {
    const categorias = await api.pedir("GET", "/categorias");
    assert.deepEqual(categorias.datos.map((c) => c.nombre), ["Baches", "Basura", "Apagones"]);
    const zonas = await api.pedir("GET", "/zonas");
    assert.equal(zonas.datos[0].poligono.type, "Polygon");
  });

  test("solo el administrador entra", async () => {
    assert.equal((await api.pedir("GET", "/instituciones")).status, 401);
    assert.equal((await api.pedir("GET", "/instituciones", { token: "inventado" })).status, 401);
    assert.equal((await api.pedir("GET", "/instituciones", { token: api.tokens.institucionA })).status, 403);
    assert.equal((await api.pedir("GET", "/instituciones", { token: admin })).datos.length, 2);
  });

  test("marca los campos con error", async () => {
    const r = await api.pedir("POST", "/instituciones", { token: admin, cuerpo: { correo: "no", categorias: [] } });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.datos.campos), ["nombre", "correo", "categorias", "zonas"]);
  });

  test("registra la institución y el encargado crea su contraseña una sola vez", async () => {
    const r = await api.pedir("POST", "/instituciones", { token: admin, cuerpo: nueva() });
    assert.equal(r.status, 201);
    assert.equal(r.datos.activa, true);
    assert.equal(r.datos.cobertura[0].categoria, "Basura");

    const token = new URL(r.datos.enlaceInvitacion).searchParams.get("token");
    assert.equal((await api.pedir("GET", "/instituciones", { token })).status, 401);
    const aceptar = (contrasena) => api.pedir("POST", "/instituciones/invitacion", { cuerpo: { token, contrasena } });
    assert.equal((await aceptar("corta")).status, 400);
    assert.equal((await aceptar("Segura123")).status, 200);
    assert.equal((await aceptar("Otra12345")).status, 409);
    const [u] = await api.sql("SELECT * FROM usuarios WHERE correo = 'obras@vozrd.test'");
    assert.equal(u.institucion_id, r.datos.id);
    assert.ok(await bcrypt.compare("Segura123", u.contrasena_hash));
  });

  test("rechaza nombre o correo repetido y categorías que no existen", async () => {
    const enviar = async (cambios) => (await api.pedir("POST", "/instituciones", { token: admin, cuerpo: nueva({ principal: "nueva", ...cambios }) })).status;
    assert.equal(await enviar({ nombre: "AYUNTAMIENTO", correo: "x@vozrd.test" }), 409);
    assert.equal(await enviar({ nombre: "Otra", correo: "ana@vozrd.test" }), 409);
    assert.equal(await enviar({ nombre: "Otra", correo: "x@vozrd.test", categorias: [99] }), 400);
  });

  test("avisa del conflicto de cobertura y respeta la principal elegida", async () => {
    const enviar = (n, principal) =>
      api.pedir("POST", "/instituciones", { token: admin, cuerpo: nueva({ nombre: `Vial ${n}`, correo: `vial${n}@vozrd.test`, categorias: [1], principal }) });
    const duena = async () => (await api.sql("SELECT institucion_id FROM cobertura WHERE categoria_id = 1"))[0].institucion_id;

    const aviso = await enviar(1);
    assert.equal(aviso.status, 409);
    assert.equal(aviso.datos.conflictos[0].institucion, "Ayuntamiento");
    assert.equal((await api.sql("SELECT 1 FROM instituciones WHERE nombre = 'Vial 1'")).length, 0);

    assert.equal((await enviar(1, "actual")).status, 201);
    assert.equal(await duena(), 1);
    const reemplazo = await enviar(2, "nueva");
    assert.equal(await duena(), reemplazo.datos.id);
  });

  test("al desactivar conserva los datos y bloquea a sus usuarios", async () => {
    const r = await api.pedir("PATCH", "/instituciones/2", { token: admin, cuerpo: { activa: false } });
    assert.equal(r.datos.activa, false);
    assert.equal(r.datos.cobertura.length, 1);
    assert.equal((await api.sql("SELECT activo FROM usuarios WHERE institucion_id = 2"))[0].activo, false);
    // Una institución inactiva no genera conflicto.
    const otra = await api.pedir("POST", "/instituciones", { token: admin, cuerpo: nueva({ nombre: "Luz", correo: "luz@vozrd.test", categorias: [3] }) });
    assert.equal(otra.status, 201);
  });

  test("edita solo lo enviado", async () => {
    const r = await api.pedir("PATCH", "/instituciones/1", { token: admin, cuerpo: { telefono: "809-555-0000" } });
    assert.equal(r.datos.nombre, "Ayuntamiento");
    assert.equal(r.datos.telefono, "809-555-0000");
    assert.equal((await api.pedir("PATCH", "/instituciones/999", { token: admin, cuerpo: {} })).status, 404);
    assert.equal((await api.pedir("PATCH", "/instituciones/abc", { token: admin, cuerpo: {} })).status, 400);
  });
});
