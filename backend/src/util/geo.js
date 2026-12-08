// Punto dentro de polígono por el método del rayo: se cuenta cuántos bordes cruza una línea
// que sale del punto. Si es impar, está dentro. GeoJSON guarda [longitud, latitud].
function dentroDeAnillo(lng, lat, anillo) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [x1, y1] = anillo[i];
    const [x2, y2] = anillo[j];
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) dentro = !dentro;
  }
  return dentro;
}

// El primer anillo es el contorno y los demás son huecos. Acepta Polygon y MultiPolygon.
export function dentroDePoligono(lng, lat, geojson) {
  const poligonos = geojson.type === "MultiPolygon" ? geojson.coordinates : [geojson.coordinates];
  return poligonos.some(
    ([contorno, ...huecos]) =>
      dentroDeAnillo(lng, lat, contorno) && !huecos.some((hueco) => dentroDeAnillo(lng, lat, hueco))
  );
}
