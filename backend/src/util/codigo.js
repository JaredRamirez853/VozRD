import { randomInt } from "node:crypto";

// Sin 0, O, 1, I ni L, que se confunden al copiar el código a mano.
const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const generarCodigo = () =>
  "VRD-" + Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
