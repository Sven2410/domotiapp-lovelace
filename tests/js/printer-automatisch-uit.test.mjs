/**
 * 0.149.0, de knop Automatisch uit op de 3D-printerkaart. **NIEUW GEDRAG**: `autoUit` en `toonBlijftAan` bestaan op
 * 0.148.0 niet. De eigenaar, 05-12-2026: "ik wil op de 3d printer kaart ook een knop hebben om de automatisering uit te
 * schakelen als ik de printer aan zet nu en hij print niet gaat hij automatisch uit".
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import * as P from "../../src/cards/printer-logica.js";

const s = (state) => ({ state, attributes: {} });

test("de stand van de helper", () => {
  assert.equal(P.autoUit(s("on")), "auto");
  assert.equal(P.autoUit(s("off")), "blijft_aan");
  assert.equal(P.autoUit(s("unavailable")), "onbekend");
  assert.equal(P.autoUit(null), "onbekend");
});

test("'blijft aan' alleen als de helper uit staat en de printer aan", () => {
  assert.equal(P.toonBlijftAan(s("off"), s("on"), true), true);
  assert.equal(P.toonBlijftAan(s("off"), s("off"), true), false);
  assert.equal(P.toonBlijftAan(s("on"), s("on"), true), false);
  assert.equal(P.toonBlijftAan(s("unavailable"), s("on"), true), false);
  // Zonder aan/uit-schakelaar op de kaart weet hij niet beter: dan staat het er.
  assert.equal(P.toonBlijftAan(s("off"), null, false), true);
});
