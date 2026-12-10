import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { centroDe } from "../util/geo.js";
import { contenidoPopup, crearMapa, dibujarZonas, iconoDe } from "./capas.js";
import { cargarLeaflet } from "./leaflet.js";

// Mapa con los reportes agrupados por cercanía. Cada punto es {id, estado, categoria, fecha, latitud, longitud, foto, enlace}.
export default function MapaReportes({ puntos, zonas, etiqueta = "Mapa de reportes", corto = false }) {
  const contenedor = useRef(null);
  const navegar = useNavigate();
  const navegarRef = useRef(navegar);
  navegarRef.current = navegar;
  const [leaflet, setLeaflet] = useState(null);
  const instancia = useRef({ mapa: null, grupo: null, zonas: null, ajustado: false });

  useEffect(() => {
    let vigente = true;
    cargarLeaflet().then((L) => vigente && setLeaflet(L));
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    if (!leaflet || !contenedor.current) return undefined;
    const mapa = crearMapa(leaflet, contenedor.current, { centro: centroDe([]), zoom: 12 });
    const grupo = leaflet.markerClusterGroup({
      showCoverageOnHover: false,
      animate: false,
      maxClusterRadius: 45,
      iconCreateFunction: (c) => leaflet.divIcon({ className: "", html: `<div class="agrupacion">${c.getChildCount()}</div>`, iconSize: [38, 38] }),
    });
    mapa.addLayer(grupo);
    instancia.current = { mapa, grupo, zonas: null, ajustado: false };
    return () => {
      mapa.remove();
      instancia.current = { mapa: null, grupo: null, zonas: null, ajustado: false };
    };
  }, [leaflet]);

  useEffect(() => {
    const { mapa } = instancia.current;
    if (!leaflet || !mapa || !zonas?.length) return;
    instancia.current.zonas?.remove();
    instancia.current.zonas = dibujarZonas(leaflet, mapa, zonas);
    if (!instancia.current.ajustado) {
      const { lat, lng } = centroDe(zonas);
      mapa.setView([lat, lng], 13, { animate: false });
    }
  }, [leaflet, zonas]);

  useEffect(() => {
    const { mapa, grupo } = instancia.current;
    if (!leaflet || !mapa) return;
    grupo.clearLayers();
    const marcadores = puntos.map((punto) => {
      const marcador = leaflet.marker([punto.latitud, punto.longitud], {
        icon: iconoDe(leaflet, punto.estado),
        title: `${punto.categoria}, ${punto.estado}`,
        alt: `${punto.categoria}, ${punto.estado}`,
      });
      marcador.bindPopup(() => contenidoPopup(punto, (p) => navegarRef.current(p.enlace)));
      return marcador;
    });
    grupo.addLayers(marcadores);
    if (marcadores.length) {
      mapa.fitBounds(grupo.getBounds(), { padding: [32, 32], maxZoom: 16, animate: false });
      instancia.current.ajustado = true;
    }
  }, [leaflet, puntos]);

  return (
    <div className={`mapa${corto ? " mapa-corto" : ""}`} ref={contenedor} role="region" aria-label={etiqueta}>
      {!leaflet && <p className="cargando">Cargando mapa...</p>}
    </div>
  );
}
