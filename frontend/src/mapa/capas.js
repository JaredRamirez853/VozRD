import { claseEstado, fecha } from "../util/formato.js";
import { ATRIBUCION, TESELAS } from "./leaflet.js";

export function crearMapa(L, contenedor, { centro, zoom }) {
  const mapa = L.map(contenedor, { zoomControl: true, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false }).setView([centro.lat, centro.lng], zoom);
  L.tileLayer(TESELAS, { maxZoom: 19, attribution: ATRIBUCION }).addTo(mapa);
  return mapa;
}

// El contorno de las zonas cubiertas queda visible aunque las teselas no carguen.
export function dibujarZonas(L, mapa, zonas) {
  const capa = L.layerGroup().addTo(mapa);
  for (const zona of zonas) {
    L.geoJSON(zona.poligono, { interactive: false, style: { color: "#1E3A5F", weight: 2, dashArray: "6 5", fillColor: "#0F766E", fillOpacity: 0.05 } }).addTo(capa);
  }
  return capa;
}

export function iconoDe(L, estado) {
  return L.divIcon({ className: "", html: `<div class="marcador marcador-${claseEstado(estado)}"></div>`, iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -12] });
}

// Todo el texto entra por textContent: la descripción y el sector los escribe el ciudadano.
export function contenidoPopup(punto, alAbrir) {
  const caja = document.createElement("div");
  caja.className = "popup-reporte";

  const titulo = document.createElement("strong");
  titulo.textContent = punto.categoria;
  const estado = document.createElement("span");
  estado.className = `estado estado-${claseEstado(punto.estado)}`;
  estado.textContent = punto.estado;
  const cuando = document.createElement("span");
  cuando.textContent = fecha(punto.fecha);
  caja.append(titulo, estado, cuando);

  if (punto.foto) {
    const foto = document.createElement("img");
    foto.src = punto.foto;
    foto.alt = `Foto del reporte de ${punto.categoria.toLowerCase()}`;
    foto.width = 160;
    foto.height = 120;
    foto.loading = "lazy";
    caja.append(foto);
  }
  if (punto.enlace) {
    const enlace = document.createElement("a");
    enlace.href = punto.enlace;
    enlace.textContent = punto.textoEnlace ?? "Abrir reporte";
    enlace.addEventListener("click", (evento) => {
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.button !== 0) return;
      evento.preventDefault();
      alAbrir?.(punto);
    });
    caja.append(enlace);
  }
  return caja;
}
