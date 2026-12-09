import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import icono from "leaflet/dist/images/marker-icon.png";
import icono2x from "leaflet/dist/images/marker-icon-2x.png";
import sombra from "leaflet/dist/images/marker-shadow.png";

// Con un bundler, Leaflet no encuentra solo las imágenes del marcador.
const PIN = L.icon({
  iconUrl: icono, iconRetinaUrl: icono2x, shadowUrl: sombra,
  iconSize: [25, 41], iconAnchor: [12, 41], shadowSize: [41, 41],
});

const CENTRO = [18.4861, -69.8312]; // Santo Domingo Este
const ZOOM = 13;

// Mapa donde se marca el punto del reporte: clic en el mapa, arrastrar el pin
// o usar el GPS (el padre cambia `punto`). `punto` es { latitud, longitud } o null.
export default function MapaUbicacion({ punto, alElegir }) {
  const contenedor = useRef(null);
  const mapa = useRef(null);
  const pin = useRef(null);
  const aviso = useRef(alElegir);
  aviso.current = alElegir;

  useEffect(() => {
    const m = L.map(contenedor.current).setView(CENTRO, ZOOM);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(m);
    m.on("click", (e) => aviso.current({ latitud: e.latlng.lat, longitud: e.latlng.lng }));
    mapa.current = m;
    return () => { m.remove(); mapa.current = null; pin.current = null; };
  }, []);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (!punto) {
      if (pin.current) { pin.current.remove(); pin.current = null; }
      return;
    }
    const pos = [punto.latitud, punto.longitud];
    if (!pin.current) {
      pin.current = L.marker(pos, { icon: PIN, draggable: true }).addTo(m);
      pin.current.on("dragend", () => {
        const p = pin.current.getLatLng();
        aviso.current({ latitud: p.lat, longitud: p.lng });
      });
    } else {
      pin.current.setLatLng(pos);
    }
    m.setView(pos, Math.max(m.getZoom(), 16));
  }, [punto]);

  return <div ref={contenedor} className="mapa-ubicacion" role="application"
    aria-label="Mapa para marcar la ubicación del reporte. Haz clic para colocar el punto." />;
}
