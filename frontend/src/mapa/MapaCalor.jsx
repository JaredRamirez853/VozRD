import { useEffect, useRef, useState } from "react";
import { centroDe } from "../util/geo.js";
import { crearMapa, dibujarZonas } from "./capas.js";
import { cargarLeaflet } from "./leaflet.js";

// Mapa de calor: cada reporte suma intensidad, así que las zonas con más reportes se ven más oscuras.
export default function MapaCalor({ puntos, zonas }) {
  const contenedor = useRef(null);
  const [leaflet, setLeaflet] = useState(null);

  useEffect(() => {
    let vigente = true;
    cargarLeaflet({ calor: true }).then((L) => vigente && setLeaflet(L));
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    if (!leaflet || !contenedor.current) return undefined;
    const centro = centroDe(zonas ?? []);
    const mapa = crearMapa(leaflet, contenedor.current, { centro, zoom: 13 });
    if (zonas?.length) dibujarZonas(leaflet, mapa, zonas);
    if (puntos.length) {
      leaflet
        .heatLayer(
          puntos.map((p) => [p.latitud, p.longitud, 1]),
          { radius: 26, blur: 20, minOpacity: 0.35, gradient: { 0.2: "#99F6E4", 0.5: "#14B8A6", 0.8: "#0F766E", 1: "#1E3A5F" } }
        )
        .addTo(mapa);
      mapa.fitBounds(puntos.map((p) => [p.latitud, p.longitud]), { padding: [32, 32], maxZoom: 16, animate: false });
    }
    return () => mapa.remove();
  }, [leaflet, puntos, zonas]);

  return (
    <div className="mapa" ref={contenedor} role="region" aria-label="Mapa de calor de reportes. La tabla por zona muestra los mismos datos en texto.">
      {!leaflet && <p className="cargando">Cargando mapa...</p>}
    </div>
  );
}
