const ZONA_HORARIA = "America/Santo_Domingo";

export const ESTADOS = ["Pendiente", "En proceso", "Resuelto", "Sin asignar", "Cancelado", "Falso", "Duplicado"];

const formatoFecha = new Intl.DateTimeFormat("es-DO", { day: "numeric", month: "short", year: "numeric", timeZone: ZONA_HORARIA });
const formatoFechaHora = new Intl.DateTimeFormat("es-DO", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: ZONA_HORARIA,
});

export const fecha = (iso) => formatoFecha.format(new Date(iso));
export const fechaHora = (iso) => formatoFechaHora.format(new Date(iso));

// Fecha de hoy en formato AAAA-MM-DD según la hora de República Dominicana.
export const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: ZONA_HORARIA });

export function duracion(horas) {
  if (horas === null || horas === undefined) return "Sin datos";
  const numero = (valor) => valor.toLocaleString("es-DO", { maximumFractionDigits: 1 });
  if (horas < 1) return `${Math.max(1, Math.round(horas * 60))} min`;
  if (horas < 48) return `${numero(horas)} h`;
  return `${numero(horas / 24)} días`;
}

export const claseEstado = (estado) => estado.toLowerCase().replaceAll(" ", "-");

export const plural = (n, uno, varios) => `${n.toLocaleString("es-DO")} ${n === 1 ? uno : varios}`;

export function pesoLegible(bytes) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
