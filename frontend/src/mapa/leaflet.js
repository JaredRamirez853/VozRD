import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";

let promesa;

// Los complementos de Leaflet buscan la variable global L, así que se publican antes de cargarlos.
export function cargarLeaflet({ calor = false } = {}) {
  window.L = L;
  promesa ??= import("leaflet.markercluster");
  return promesa.then(() => (calor ? import("leaflet.heat") : null)).then(() => L);
}

export const TESELAS = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const ATRIBUCION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
