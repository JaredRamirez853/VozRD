// Service worker de VozRD: deja la app abierta sin conexión. Los datos de la API no se guardan aquí.
const ESTATICOS = "vozrd-estaticos-v1";
const FOTOS = "vozrd-fotos-v1";
const MOSAICOS = "vozrd-mosaicos-v1";
const LIMITE_MOSAICOS = 400;

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    (async () => {
      const cache = await caches.open(ESTATICOS);
      // Los archivos de la compilación llevan un código en el nombre, así que se leen de la portada.
      const html = await (await fetch("/", { cache: "reload" })).text();
      const activos = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
      await cache.addAll(["/", "/manifest.webmanifest", "/icono-192.png", "/icono-512.png", ...activos]);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      const vigentes = [ESTATICOS, FOTOS, MOSAICOS];
      for (const nombre of await caches.keys()) {
        if (!vigentes.includes(nombre)) await caches.delete(nombre);
      }
      await self.clients.claim();
    })()
  );
});

async function cachePrimero(nombre, peticion) {
  const cache = await caches.open(nombre);
  const guardada = await cache.match(peticion);
  if (guardada) return guardada;
  const respuesta = await fetch(peticion);
  if (respuesta.ok) cache.put(peticion, respuesta.clone());
  return respuesta;
}

async function cacheYActualiza(nombre, peticion) {
  const cache = await caches.open(nombre);
  const guardada = await cache.match(peticion);
  const actualizada = fetch(peticion)
    .then((respuesta) => {
      if (respuesta.ok) cache.put(peticion, respuesta.clone());
      return respuesta;
    })
    .catch(() => guardada);
  return guardada ?? actualizada;
}

async function mosaico(peticion) {
  const cache = await caches.open(MOSAICOS);
  const guardado = await cache.match(peticion);
  if (guardado) return guardado;
  const respuesta = await fetch(peticion);
  // Las teselas de otro dominio llegan como respuestas opacas, que también se pueden guardar.
  if (respuesta.ok || respuesta.type === "opaque") {
    await cache.put(peticion, respuesta.clone());
    const claves = await cache.keys();
    if (claves.length > LIMITE_MOSAICOS) await cache.delete(claves[0]);
  }
  return respuesta;
}

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.mode === "navigate") {
    evento.respondWith(fetch(request).catch(() => caches.match("/")));
    return;
  }
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/api/uploads/")) evento.respondWith(cacheYActualiza(FOTOS, request));
    else if (!url.pathname.startsWith("/api/")) evento.respondWith(cachePrimero(ESTATICOS, request));
    return;
  }
  if (url.hostname.endsWith("tile.openstreetmap.org")) evento.respondWith(mosaico(request));
});
