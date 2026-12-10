import { ErrorDeApi, enviarReporte } from "../api.js";

// Cola de reportes hechos sin conexión (HU-12). Las fotos se guardan como archivos dentro de IndexedDB.
const BD = "vozrd";
const ALMACEN = "pendientes";
export const EVENTO_COLA = "vozrd:cola";

function abrir() {
  return new Promise((ok, mal) => {
    const peticion = indexedDB.open(BD, 1);
    peticion.onupgradeneeded = () => peticion.result.createObjectStore(ALMACEN, { keyPath: "clienteId" });
    peticion.onsuccess = () => ok(peticion.result);
    peticion.onerror = () => mal(peticion.error);
  });
}

async function operar(modo, accion) {
  const bd = await abrir();
  return new Promise((ok, mal) => {
    const transaccion = bd.transaction(ALMACEN, modo);
    const peticion = accion(transaccion.objectStore(ALMACEN));
    transaccion.oncomplete = () => {
      bd.close();
      ok(peticion?.result);
    };
    transaccion.onerror = () => {
      bd.close();
      mal(transaccion.error);
    };
  });
}

const avisarCambio = () => window.dispatchEvent(new Event(EVENTO_COLA));

export async function pendientes() {
  try {
    const lista = await operar("readonly", (almacen) => almacen.getAll());
    return lista.sort((a, b) => a.creadoLocal.localeCompare(b.creadoLocal));
  } catch {
    return [];
  }
}

export async function encolar(reporte) {
  await operar("readwrite", (almacen) => almacen.put({ ...reporte, creadoLocal: new Date().toISOString(), estado: "esperando" }));
  avisarCambio();
}

export async function quitar(clienteId) {
  await operar("readwrite", (almacen) => almacen.delete(clienteId));
  avisarCambio();
}

async function marcar(item, cambios) {
  await operar("readwrite", (almacen) => almacen.put({ ...item, ...cambios }));
  avisarCambio();
}

let enCurso = null;

// Envía en orden lo que haya esperando. Se detiene ante una caída de red o un límite de envíos,
// porque el resto fallaría igual. Un rechazo del servidor solo descarta ese reporte.
export function sincronizar() {
  enCurso ??= (async () => {
    const resultado = { enviados: [], rechazados: 0, restantes: 0 };
    const lista = (await pendientes()).filter((r) => r.estado !== "rechazado");
    for (const [posicion, item] of lista.entries()) {
      try {
        const creado = await enviarReporte(item);
        await quitar(item.clienteId);
        resultado.enviados.push({ codigo: creado.codigo, clienteId: item.clienteId });
      } catch (error) {
        if (!(error instanceof ErrorDeApi) || error.sinConexion || error.status === 429 || error.status >= 500) {
          if (error instanceof ErrorDeApi && error.status === 429) await marcar(item, { ultimoError: error.message });
          resultado.restantes = lista.length - posicion;
          break;
        }
        await marcar(item, { estado: "rechazado", ultimoError: error.message });
        resultado.rechazados += 1;
      }
    }
    return resultado;
  })().finally(() => {
    enCurso = null;
  });
  return enCurso;
}

export function mensajeDeSincronizacion({ enviados, rechazados }) {
  const partes = [];
  if (enviados.length === 1) partes.push(`Se envió tu reporte ${enviados[0].codigo}.`);
  else if (enviados.length > 1) partes.push(`Se enviaron ${enviados.length} reportes: ${enviados.map((e) => e.codigo).join(", ")}.`);
  if (rechazados === 1) partes.push("Un reporte no se pudo enviar. Revisa la lista de reportes en espera.");
  else if (rechazados > 1) partes.push(`${rechazados} reportes no se pudieron enviar. Revisa la lista de reportes en espera.`);
  return partes.join(" ");
}
