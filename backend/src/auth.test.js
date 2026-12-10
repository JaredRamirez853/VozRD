import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { iniciar, omitir } from "./pruebas/entorno.js";
import { iniciarSesion, registrar } from "./pruebas/ayudas.js";

describe("acceso (HU-01, HU-02)", { skip: omitir }, () => {
  let api;
  before(async () => { api = await iniciar(); });
  after(() => api.cerrar());

  const post = (ruta, cuerpo) => api.pedir("POST", ruta, { cuerpo });
  const tokenDelCorreo = (correo) => correo.cuerpo.match(/token=([a-f0-9]+)/)[1];

  describe("registro", () => {
    test("crea la cuenta de ciudadano, devuelve la sesión y envía la bienvenida", async () => {
      const antes = api.correos.length;
      const r = await post("/auth/register", { nombre: "  Marta Peña ", correo: "Marta@Correo.com", contrasena: "Clave1234!" });
      assert.equal(r.status, 201);
      assert.equal(r.datos.rol, "ciudadano");
      const yo = await api.pedir("GET", "/auth/me", { token: r.datos.token });
      assert.deepEqual(
        { nombre: yo.datos.nombre, correo: yo.datos.correo, rol: yo.datos.rol, recibirAvisos: yo.datos.recibirAvisos },
        { nombre: "Marta Peña", correo: "marta@correo.com", rol: "ciudadano", recibirAvisos: true }
      );
      assert.equal(api.correos.length, antes + 1);
      assert.equal(api.correos.at(-1).para, "marta@correo.com");
    });

    test("no guarda la contraseña en claro", async () => {
      await registrar(api, { correo: "hash@correo.com", contrasena: "Secreta123" });
      const [fila] = await api.sql("SELECT contrasena_hash FROM usuarios WHERE correo = 'hash@correo.com'");
      assert.match(fila.contrasena_hash, /^\$2[aby]\$/);
      assert.ok(!fila.contrasena_hash.includes("Secreta123"));
    });

    test("rechaza un correo repetido, sin importar mayúsculas", async () => {
      await registrar(api, { correo: "repetida@correo.com" });
      const r = await post("/auth/register", { nombre: "Otra", correo: "REPETIDA@correo.com", contrasena: "Clave1234!" });
      assert.equal(r.status, 409);
      assert.match(r.datos.campos.correo, /ya está en uso/);
    });

    test("marca cada campo que hay que corregir", async () => {
      const r = await post("/auth/register", { nombre: "A", correo: "no-es-correo", contrasena: "corta" });
      assert.equal(r.status, 400);
      assert.deepEqual(Object.keys(r.datos.campos).sort(), ["contrasena", "correo", "nombre"]);
      const larga = await post("/auth/register", { nombre: "Ana", correo: "larga@correo.com", contrasena: "a".repeat(73) });
      assert.match(larga.datos.campos.contrasena, /72/);
    });
  });

  describe("inicio de sesión", () => {
    test("devuelve el token, el rol y el perfil, y anota el último acceso", async () => {
      await registrar(api, { correo: "entra@correo.com" });
      const r = await iniciarSesion(api, "ENTRA@correo.com", "Clave1234!");
      assert.equal(r.status, 200);
      assert.equal(r.datos.rol, "ciudadano");
      assert.equal(r.datos.usuario.correo, "entra@correo.com");
      const [fila] = await api.sql("SELECT ultimo_acceso FROM usuarios WHERE correo = 'entra@correo.com'");
      assert.ok(fila.ultimo_acceso);
    });

    test("responde igual si falla el correo o la contraseña", async () => {
      await registrar(api, { correo: "igual@correo.com" });
      const mala = await iniciarSesion(api, "igual@correo.com", "equivocada");
      const noExiste = await iniciarSesion(api, "nadie@correo.com", "Clave1234!");
      assert.equal(mala.status, 401);
      assert.deepEqual(mala.datos, noExiste.datos);
      assert.equal(mala.datos.error, "Correo o contraseña incorrectos");
    });

    test("bloquea 15 minutos tras 5 intentos fallidos y luego deja entrar", async () => {
      await registrar(api, { correo: "bloqueo@correo.com" });
      for (let i = 0; i < 5; i++) assert.equal((await iniciarSesion(api, "bloqueo@correo.com", "mal")).status, 401);
      const bloqueada = await iniciarSesion(api, "bloqueo@correo.com", "Clave1234!");
      assert.equal(bloqueada.status, 429);
      assert.match(bloqueada.datos.error, /15 minutos/);

      await api.sql("UPDATE usuarios SET bloqueado_hasta = now() - interval '1 minute' WHERE correo = 'bloqueo@correo.com'");
      assert.equal((await iniciarSesion(api, "bloqueo@correo.com", "Clave1234!")).status, 200);
      const [fila] = await api.sql("SELECT intentos_fallidos, bloqueado_hasta FROM usuarios WHERE correo = 'bloqueo@correo.com'");
      assert.equal(fila.intentos_fallidos, 0);
      assert.equal(fila.bloqueado_hasta, null);
    });

    test("un acierto reinicia la cuenta de intentos fallidos", async () => {
      await registrar(api, { correo: "reinicia@correo.com" });
      for (let i = 0; i < 4; i++) await iniciarSesion(api, "reinicia@correo.com", "mal");
      assert.equal((await iniciarSesion(api, "reinicia@correo.com", "Clave1234!")).status, 200);
      for (let i = 0; i < 4; i++) assert.equal((await iniciarSesion(api, "reinicia@correo.com", "mal")).status, 401);
    });

    test("una cuenta desactivada no entra y su token deja de servir", async () => {
      const { token } = await registrar(api, { correo: "baja@correo.com" });
      assert.equal((await api.pedir("GET", "/auth/me", { token })).status, 200);
      await api.sql("UPDATE usuarios SET activo = FALSE WHERE correo = 'baja@correo.com'");
      const r = await iniciarSesion(api, "baja@correo.com", "Clave1234!");
      assert.equal(r.status, 403);
      assert.match(r.datos.error, /desactivada/);
      assert.equal((await api.pedir("GET", "/auth/me", { token })).status, 401);
    });

    test("si desactivan la institución, su encargado pierde el acceso", async () => {
      await api.sql("UPDATE usuarios SET contrasena_hash = (SELECT contrasena_hash FROM usuarios WHERE correo = 'baja@correo.com') WHERE id = 3");
      assert.equal((await api.pedir("GET", "/auth/me", { token: api.tokens.institucionB })).status, 200);
      await api.sql("UPDATE instituciones SET activa = FALSE WHERE id = 2");
      assert.equal((await api.pedir("GET", "/auth/me", { token: api.tokens.institucionB })).status, 401);
      assert.equal((await iniciarSesion(api, "b@vozrd.test", "Clave1234!")).status, 403);
      await api.sql("UPDATE instituciones SET activa = TRUE WHERE id = 2");
    });

    test("un enlace de invitación no sirve como sesión", async () => {
      const invitacion = jwt.sign({ invitacionDe: 3 }, process.env.JWT_SECRET, { expiresIn: "1h" });
      assert.equal((await api.pedir("GET", "/auth/me", { token: invitacion })).status, 401);
    });
  });

  describe("recuperar la contraseña", () => {
    test("responde lo mismo exista o no el correo, y solo envía si existe", async () => {
      await registrar(api, { correo: "olvida@correo.com" });
      const antes = api.correos.length;
      const existe = await post("/auth/forgot-password", { correo: "olvida@correo.com" });
      const noExiste = await post("/auth/forgot-password", { correo: "fantasma@correo.com" });
      assert.equal(existe.status, 200);
      assert.deepEqual(existe.datos, noExiste.datos);
      await api.esperarCorreos(antes + 1);
      assert.equal(api.correos.length, antes + 1);
      assert.equal(api.correos.at(-1).para, "olvida@correo.com");
    });

    test("el enlace cambia la contraseña una sola vez", async () => {
      await registrar(api, { correo: "cambia@correo.com" });
      const antes = api.correos.length;
      await post("/auth/forgot-password", { correo: "cambia@correo.com" });
      await api.esperarCorreos(antes + 1);
      const token = tokenDelCorreo(api.correos.at(-1));
      const [guardado] = await api.sql("SELECT token_hash FROM restablecimientos ORDER BY id DESC LIMIT 1");
      assert.notEqual(guardado.token_hash, token);

      assert.equal((await post("/auth/reset-password", { token, contrasena: "Nueva12345" })).status, 200);
      assert.equal((await iniciarSesion(api, "cambia@correo.com", "Clave1234!")).status, 401);
      assert.equal((await iniciarSesion(api, "cambia@correo.com", "Nueva12345")).status, 200);
      const repetido = await post("/auth/reset-password", { token, contrasena: "Otra123456" });
      assert.equal(repetido.status, 400);
    });

    test("rechaza el enlace vencido, uno inventado y una contraseña corta", async () => {
      await registrar(api, { correo: "vence@correo.com" });
      const antes = api.correos.length;
      await post("/auth/forgot-password", { correo: "vence@correo.com" });
      await api.esperarCorreos(antes + 1);
      const token = tokenDelCorreo(api.correos.at(-1));
      assert.equal((await post("/auth/reset-password", { token, contrasena: "corta" })).status, 400);
      await api.sql("UPDATE restablecimientos SET expira_en = now() - interval '1 minute'");
      const vencido = await post("/auth/reset-password", { token, contrasena: "Nueva12345" });
      assert.equal(vencido.status, 400);
      assert.match(vencido.datos.error, /venció/);
      assert.equal((await post("/auth/reset-password", { token: "inventado", contrasena: "Nueva12345" })).status, 400);
    });

    test("pedir otro enlace invalida el anterior", async () => {
      await registrar(api, { correo: "dos@correo.com" });
      let antes = api.correos.length;
      await post("/auth/forgot-password", { correo: "dos@correo.com" });
      await api.esperarCorreos(antes + 1);
      const primero = tokenDelCorreo(api.correos.at(-1));
      antes = api.correos.length;
      await post("/auth/forgot-password", { correo: "dos@correo.com" });
      await api.esperarCorreos(antes + 1);
      const segundo = tokenDelCorreo(api.correos.at(-1));
      assert.equal((await post("/auth/reset-password", { token: primero, contrasena: "Nueva12345" })).status, 400);
      assert.equal((await post("/auth/reset-password", { token: segundo, contrasena: "Nueva12345" })).status, 200);
    });

    test("cambiar la contraseña levanta un bloqueo por intentos", async () => {
      await registrar(api, { correo: "levanta@correo.com" });
      for (let i = 0; i < 5; i++) await iniciarSesion(api, "levanta@correo.com", "mal");
      assert.equal((await iniciarSesion(api, "levanta@correo.com", "Clave1234!")).status, 429);
      const antes = api.correos.length;
      await post("/auth/forgot-password", { correo: "levanta@correo.com" });
      await api.esperarCorreos(antes + 1);
      await post("/auth/reset-password", { token: tokenDelCorreo(api.correos.at(-1)), contrasena: "Nueva12345" });
      assert.equal((await iniciarSesion(api, "levanta@correo.com", "Nueva12345")).status, 200);
    });
  });

  describe("perfil", () => {
    test("pide sesión y permite cambiar el nombre y los avisos por correo", async () => {
      assert.equal((await api.pedir("GET", "/auth/me")).status, 401);
      const { token } = await registrar(api, { correo: "perfil@correo.com" });
      const r = await api.pedir("PATCH", "/auth/me", { token, cuerpo: { nombre: "Luisa M. Gómez", recibirAvisos: false } });
      assert.equal(r.status, 200);
      assert.equal(r.datos.nombre, "Luisa M. Gómez");
      assert.equal(r.datos.recibirAvisos, false);
      const mal = await api.pedir("PATCH", "/auth/me", { token, cuerpo: { recibirAvisos: "no" } });
      assert.equal(mal.status, 400);
      assert.ok(mal.datos.campos.recibirAvisos);
    });
  });
});
