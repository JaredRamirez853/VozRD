// Punto dentro de un anillo por trazado de rayo. Las coordenadas de GeoJSON van como [longitud, latitud].
function enAnillo(x, y, anillo) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

function enPoligono(x, y, anillos) {
  const [exterior, ...huecos] = anillos;
  return enAnillo(x, y, exterior) && !huecos.some((hueco) => enAnillo(x, y, hueco));
}

export function dentroDeGeojson(lng, lat, geojson) {
  if (!geojson) return false;
  if (geojson.type === "Polygon") return enPoligono(lng, lat, geojson.coordinates);
  if (geojson.type === "MultiPolygon") return geojson.coordinates.some((p) => enPoligono(lng, lat, p));
  return false;
}

export function zonaDe(lat, lng, zonas) {
  return zonas.find((zona) => dentroDeGeojson(lng, lat, zona.poligono)) ?? null;
}

// Centro del rectángulo que envuelve todas las zonas, para abrir el mapa en un lugar con sentido.
export function centroDe(zonas) {
  const puntos = zonas.flatMap((z) => (z.poligono?.type === "MultiPolygon" ? z.poligono.coordinates.flat(2) : z.poligono?.coordinates?.flat(1) ?? []));
  if (!puntos.length) return { lat: 18.4861, lng: -69.9312 };
  const lngs = puntos.map((p) => p[0]);
  const lats = puntos.map((p) => p[1]);
  return { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lng: (Math.min(...lngs) + Math.max(...lngs)) / 2 };
}
