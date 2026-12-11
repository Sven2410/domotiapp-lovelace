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

describe("de app stoppen na wegvegen", () => {
  const t0 = 1_000_000;
  it("mag alleen na minstens vijf seconden zichtbaar", () => {
    assert.equal(C.magStoppen({ zichtbaarSinds: t0, nu: t0 + C.ZICHTBAAR_MIN_MS }), true);
    assert.equal(C.magStoppen({ zichtbaarSinds: t0, nu: t0 + C.ZICHTBAAR_MIN_MS - 1 }), false);
    assert.equal(C.magStoppen({ zichtbaarSinds: null, nu: t0 + 60_000 }), false, "verborgen begonnen: nooit, anders een lus");
  });
  it("verbergen: de timer van 0.156.0, die op de Hub werkte", () => {
    assert.equal(C.STOP_NA_MS, 10000);
    assert.equal(C.bijVerbergen({ soort: "visibilitychange", mag: true }), "timer");
  });
  it("bevriezen (0.157.0): meteen, want dan loopt de timer nooit af", () => {
    assert.equal(C.bijVerbergen({ soort: "freeze", mag: true }), "meteen");
  });
  it("niet als het niet mag, en niet bij een ander event", () => {
    assert.equal(C.bijVerbergen({ soort: "freeze", mag: false }), "niets");
    assert.equal(C.bijVerbergen({ soort: "visibilitychange", mag: false }), "niets");
    assert.equal(C.bijVerbergen({ soort: "pagehide", mag: true }), "niets");
  });
  it("gestopt en start zijn standen", () => {
    assert.ok(C.STANDEN.includes("gestopt"));
    assert.ok(C.STANDEN.includes("start"));
  });
});
