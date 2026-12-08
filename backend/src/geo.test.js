import test from "node:test";
import assert from "node:assert/strict";
import { dentroDePoligono } from "./util/geo.js";

const cuadro = (a, b) => [[a, a], [b, a], [b, b], [a, b], [a, a]];

test("distingue dentro, fuera y huecos", () => {
  const zona = { type: "Polygon", coordinates: [cuadro(0, 10), cuadro(4, 6)] };
  assert.equal(dentroDePoligono(2, 3, zona), true);
  assert.equal(dentroDePoligono(12, 3, zona), false);
  assert.equal(dentroDePoligono(5, 5, zona), false);
});

test("acepta MultiPolygon", () => {
  const zona = { type: "MultiPolygon", coordinates: [[cuadro(0, 1)], [cuadro(5, 6)]] };
  assert.equal(dentroDePoligono(5.5, 5.5, zona), true);
  assert.equal(dentroDePoligono(3, 3, zona), false);
});
