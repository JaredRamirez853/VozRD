import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dist = mkdtempSync(path.join(tmpdir(), "vozrd-dist-"));
mkdirSync(path.join(dist, "assets"));
writeFileSync(path.join(dist, "index.html"), "<!doctype html><title>VozRD</title><div id=root></div>");
writeFileSync(path.join(dist, "sw.js"), "self.addEventListener('fetch', () => {});");
writeFileSync(path.join(dist, "assets", "app-abc123.js"), "console.log('app');");
process.env.FRONTEND_DIST = dist;

const { default: app } = await import("./app.js");
const servidor = app.listen(0);
const base = `http://localhost:${servidor.address().port}`;
test.after(() => servidor.close());

test("una ruta de la aplicación devuelve index.html para que la resuelva el router", async () => {
  const res = await fetch(`${base}/panel/bandeja`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /text\/html/);
  assert.match(await res.text(), /id=root/);
});

test("el service worker y los archivos con hash se sirven como archivos", async () => {
  const sw = await fetch(`${base}/sw.js`);
  assert.equal(sw.status, 200);
  assert.match(await sw.text(), /addEventListener/);
  const js = await fetch(`${base}/assets/app-abc123.js`);
  assert.equal(js.status, 200);
  assert.match(js.headers.get("cache-control"), /immutable/);
});

test("un asset que no existe responde 404 y no index.html", async () => {
  const res = await fetch(`${base}/assets/no-existe.js`);
  assert.equal(res.status, 404);
});

test("una ruta de la API que no existe sigue respondiendo JSON 404", async () => {
  const res = await fetch(`${base}/api/no-existe`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "Ruta no encontrada" });
});

test("la API sigue funcionando junto al frontend", async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal((await res.json()).estado, "ok");
});
