import { useEffect, useId, useRef, useState } from "react";
import { centroDe, zonaDe } from "../util/geo.js";
import { crearMapa, dibujarZonas } from "./capas.js";
import { cargarLeaflet } from "./leaflet.js";

const MENSAJES_GPS = {
  1: "No tenemos permiso para ver tu ubicación. Mueve el mapa hasta el lugar del problema.",
  2: "No pudimos saber dónde estás. Mueve el mapa hasta el lugar del problema.",
  3: "Tu ubicación tardó demasiado en responder. Intenta de nuevo o mueve el mapa a mano.",
};

// El pin queda fijo en el centro y se mueve el mapa por debajo. Así funciona igual con el dedo,
// con el ratón y con las flechas del teclado.
export default function SelectorUbicacion({ valor, alCambiar, zonas, error }) {
  const contenedor = useRef(null);
  const [leaflet, setLeaflet] = useState(null);
  const [mensajeGps, setMensajeGps] = useState("");
  const [buscando, setBuscando] = useState(false);
  const idCoordenadas = useId();

  const instancia = useRef(null);
  const alCambiarRef = useRef(alCambiar);
  alCambiarRef.current = alCambiar;
  const valorRef = useRef(valor);
  valorRef.current = valor;
  const centroInicial = useRef(null);
  const programatico = useRef(false);
  const usuarioMueve = useRef(false);

  useEffect(() => {
    let vigente = true;
    cargarLeaflet().then((L) => vigente && setLeaflet(L));
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    if (!leaflet || !contenedor.current) return undefined;
    const inicio = valorRef.current ? { lat: valorRef.current.latitud, lng: valorRef.current.longitud } : centroDe(zonas);
    centroInicial.current = inicio;
    const mapa = crearMapa(leaflet, contenedor.current, { centro: inicio, zoom: valorRef.current ? 17 : 13 });
    instancia.current = { mapa, zonas: dibujarZonas(leaflet, mapa, zonas) };

    mapa.on("movestart", () => {
      if (!programatico.current) usuarioMueve.current = true;
    });
    mapa.on("moveend", () => {
      if (programatico.current || !usuarioMueve.current) return;
      usuarioMueve.current = false;
      const { lat, lng } = mapa.getCenter();
      // Un zoom sin mover el mapa no debe contar como haber elegido el lugar.
      const sinElegir = !valorRef.current;
      const igualAlInicio = Math.abs(lat - centroInicial.current.lat) < 1e-6 && Math.abs(lng - centroInicial.current.lng) < 1e-6;
      if (sinElegir && igualAlInicio) return;
      alCambiarRef.current({ latitud: Number(lat.toFixed(6)), longitud: Number(lng.toFixed(6)) });
    });
    return () => {
      mapa.remove();
      instancia.current = null;
    };
    // El mapa se crea una vez que hay zonas; después solo se mueve.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaflet, zonas.length > 0]);

  function irA(latitud, longitud, zoom = 17) {
    const mapa = instancia.current?.mapa;
    if (mapa) {
      programatico.current = true;
      mapa.setView([latitud, longitud], zoom, { animate: false });
      programatico.current = false;
    }
    alCambiar({ latitud: Number(latitud.toFixed(6)), longitud: Number(longitud.toFixed(6)) });
  }

  function usarMiUbicacion() {
    if (!navigator.geolocation) {
      setMensajeGps("Este navegador no puede darnos tu ubicación. Mueve el mapa hasta el lugar del problema.");
      return;
    }
    setBuscando(true);
    setMensajeGps("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBuscando(false);
        irA(coords.latitude, coords.longitude);
      },
      (fallo) => {
        setBuscando(false);
        setMensajeGps(MENSAJES_GPS[fallo.code] ?? MENSAJES_GPS[2]);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  const zona = valor ? zonaDe(valor.latitud, valor.longitud, zonas) : null;

  let estado;
  if (!valor) estado = <p className="ayuda">Mueve el mapa hasta que el pin quede sobre el problema, o usa tu ubicación.</p>;
  else if (zona) estado = <p className="ayuda">Punto marcado en {zona.nombre}, {zona.municipio}.</p>;
  else estado = <p className="error-campo">Ese punto está fuera de la zona cubierta por VozRD (la línea punteada del mapa). Mueve el pin dentro de ella.</p>;

  return (
    <div className="campo">
      <span className="etiqueta" id={`${idCoordenadas}-titulo`}>Lugar del problema</span>
      <div className="selector-mapa">
        <div className="mapa mapa-corto" ref={contenedor} role="group" aria-labelledby={`${idCoordenadas}-titulo`}>
          {!leaflet && <p className="cargando">Cargando mapa...</p>}
        </div>
        <div className="pin" aria-hidden="true" />
      </div>
      <div className="acciones">
        <button id="campo-ubicacion" type="button" className="boton boton-secundario" onClick={usarMiUbicacion} disabled={buscando}>
          {buscando ? "Buscando tu ubicación..." : "Usar mi ubicación"}
        </button>
      </div>
      <div aria-live="polite">{estado}</div>
      {mensajeGps && <p className="error-campo" role="alert">{mensajeGps}</p>}
      {error && <p className="error-campo" role="alert">{error}</p>}
      <Coordenadas valor={valor} alAplicar={irA} />
    </div>
  );
}

// Alternativa escrita al mapa, para quien no puede usarlo.
function Coordenadas({ valor, alAplicar }) {
  const [latitud, setLatitud] = useState("");
  const [longitud, setLongitud] = useState("");
  const [fallo, setFallo] = useState("");

  useEffect(() => {
    if (valor) {
      setLatitud(String(valor.latitud));
      setLongitud(String(valor.longitud));
    }
  }, [valor]);

  function aplicar() {
    const lat = Number(latitud.replace(",", "."));
    const lng = Number(longitud.replace(",", "."));
    if (!latitud.trim() || !longitud.trim() || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
      setFallo("Escribe la latitud (entre -90 y 90) y la longitud (entre -180 y 180).");
      return;
    }
    setFallo("");
    alAplicar(lat, lng);
  }

  return (
    <details>
      <summary>Escribir las coordenadas en lugar de usar el mapa</summary>
      <div className="filtros separado">
        <div className="campo">
          <label htmlFor="coordenada-lat">Latitud</label>
          <input id="coordenada-lat" type="text" inputMode="decimal" value={latitud} onChange={(e) => setLatitud(e.target.value)} placeholder="18.4861" />
        </div>
        <div className="campo">
          <label htmlFor="coordenada-lng">Longitud</label>
          <input id="coordenada-lng" type="text" inputMode="decimal" value={longitud} onChange={(e) => setLongitud(e.target.value)} placeholder="-69.9312" />
        </div>
        <button type="button" className="boton boton-secundario" onClick={aplicar}>
          Marcar estas coordenadas
        </button>
      </div>
      {fallo && <p className="error-campo" role="alert">{fallo}</p>}
    </details>
  );
}
