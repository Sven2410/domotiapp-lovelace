/**
 * Home Assistant Cast op een Nest Hub: herkennen, en wat de pagina meldt.
 *
 * NIEUW GEDRAG (0.154.0): cast-logica.js bestond niet vóór deze ronde.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import * as C from "../../src/cast-logica.js";

const HUB = "Mozilla/5.0 (Fuchsia) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36 CrKey/1.56.500000";

describe("Cast herkennen", () => {
  it("de Nest Hub uit de tikproef, en geen gewone browser", () => {
    assert.equal(C.isCastOntvanger(HUB), true);
    assert.equal(C.isCastOntvanger("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/152.0.0.0 Mobile Safari/537.36"), false);
    assert.equal(C.isCastOntvanger("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Home Assistant/2026.12"), false);
    assert.equal(C.isCastOntvanger(undefined), false);
  });
});

describe("de stand van de pagina", () => {
  it("verborgen, weer zichtbaar, en weg", () => {
    assert.equal(C.standBij("visibilitychange", "hidden"), "verborgen");
    assert.equal(C.standBij("visibilitychange", "visible"), "zichtbaar");
    assert.equal(C.standBij("pagehide", "hidden"), "weg");
    assert.equal(C.standBij("blur", "visible"), null);
    for (const s of ["verborgen", "zichtbaar", "weg"]) assert.ok(C.STANDEN.includes(s));
  });

  it("de standen zijn die van de server", async () => {
    const { readFileSync } = await import("node:fs");
    const py = readFileSync(new URL("../../custom_components/domotiapp_lovelace/tikproef.py", import.meta.url), "utf8");
    const server = /CAST_STANDEN = \(([^)]*)\)/.exec(py)[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1));
    assert.deepEqual(server, C.STANDEN);
  });
});

describe("de app stoppen na wegvegen (0.157.0: meteen, niet na een timer)", () => {
  const t0 = 1_000_000;
  it("minstens vijf seconden zichtbaar geweest, nu verborgen: meteen stoppen", () => {
    assert.equal(C.moetStoppen({ zichtbaarSinds: t0, nu: t0 + C.ZICHTBAAR_MIN_MS, zichtbaarheid: "hidden" }), true);
    assert.equal(C.moetStoppen({ zichtbaarSinds: t0, nu: t0 + C.ZICHTBAAR_MIN_MS - 1, zichtbaarheid: "hidden" }), false);
  });
  it("verborgen begonnen: nooit, anders zet de automatisering hem terug en stopt hij weer", () => {
    assert.equal(C.moetStoppen({ zichtbaarSinds: null, nu: t0 + 60_000, zichtbaarheid: "hidden" }), false);
  });
  it("zichtbaar: niet", () => {
    assert.equal(C.moetStoppen({ zichtbaarSinds: t0, nu: t0 + 60_000, zichtbaarheid: "visible" }), false);
  });
  it("gestopt en start zijn standen, en er is geen timer meer", () => {
    assert.ok(C.STANDEN.includes("gestopt"));
    assert.ok(C.STANDEN.includes("start"));
    assert.equal(C.STOP_NA_MS, undefined);
  });
});
