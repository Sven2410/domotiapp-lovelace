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

// --- Sinds 0.162.0: het kanaal van Home Assistant in het framework van Cast. NIEUW GEDRAG. ---

const { HAST, cafAnders, cafStand } = C;

const nepCtx = (namespaces, extra = {}) => ({
  getApplicationData: () => ({ namespaces, sessionId: "3f90", id: "A078F6B0" }),
  getSenders: () => [{ id: "a" }],
  isSystemReady: () => true,
  getStandbyState: () => "STANDBY",
  getVisibilityState: () => "VISIBLE",
  ...extra,
});

describe("cafStand", () => {
  it("met het kanaal", () => {
    const s = cafStand(nepCtx(["urn:x-cast:com.google.cast.cac", HAST]));
    assert.equal(s.hast, true);
    assert.equal(s.namespaces, `urn:x-cast:com.google.cast.cac ${HAST}`);
    assert.deepEqual([s.sessie, s.zenders, s.klaar, s.standby, s.cast_zicht], ["3f90", 1, true, "STANDBY", "VISIBLE"]);
  });

  it("zonder het kanaal, zoals op de Hub om 09:15", () => {
    assert.equal(cafStand(nepCtx(["urn:x-cast:com.google.cast.cac", "urn:x-cast:com.google.cast.media"])).hast, false);
  });

  it("wat gooit of ontbreekt wordt null, en zonder framework is er geen stand", () => {
    const s = cafStand({ getApplicationData: () => { throw new Error("nog niet gestart"); } });
    assert.deepEqual(s, { soort: "caf", namespaces: null, hast: null, sessie: null, zenders: null, klaar: null, standby: null, cast_zicht: null });
    assert.equal(cafStand(null), null);
  });

  it("is plat: elk veld een getal, tekst, boolean of null (het commando tikproef wil niets anders)", () => {
    for (const v of Object.values(cafStand(nepCtx([HAST])))) assert.ok(v === null || ["string", "number", "boolean"].includes(typeof v));
  });
});

describe("cafAnders", () => {
  it("de eerste is nieuws, dezelfde niet, een verdwenen kanaal wel", () => {
    const met = cafStand(nepCtx([HAST]));
    assert.equal(cafAnders(null, met), true);
    assert.equal(cafAnders(met, cafStand(nepCtx([HAST]))), false);
    assert.equal(cafAnders(met, cafStand(nepCtx([]))), true);
    assert.equal(cafAnders(met, null), false);
  });
});

// --- Sinds 0.163.0: stoppen op verzoek van cast_herstel, alleen voor de eigen sessie. NIEUW GEDRAG. ---

describe("moetStoppen", () => {
  it("alleen bij de eigen sessie", () => {
    assert.equal(C.moetStoppen({ stop: "aff612a4" }, "aff612a4"), true);
    assert.equal(C.moetStoppen({ stop: "aff612a4" }, "3f90580d"), false);
  });
  it("zonder eigen sessie, of met een leeg of vreemd bericht, nooit", () => {
    assert.equal(C.moetStoppen({ stop: "aff612a4" }, null), false);
    assert.equal(C.moetStoppen({ stop: "" }, ""), false);
    assert.equal(C.moetStoppen({}, "aff612a4"), false);
    assert.equal(C.moetStoppen(null, "aff612a4"), false);
    assert.equal(C.moetStoppen({ stop: 1 }, "1"), false);
  });
});

// --- Sinds 0.164.0: de LOAD van de ontvanger meten. NIEUW GEDRAG. ---

describe("meten rond de media-LOAD", () => {
  it("de eerste twee minuten elke 2 s, daarna weer elke minuut", () => {
    assert.equal(C.CAF_SNEL_MS, 2000);
    assert.equal(C.CAF_SNEL_DUUR_MS, 120000);
    assert.ok(C.CAF_KIJK_MS > C.CAF_SNEL_MS);
  });
  it("de mediaevents rond het laden, als sleutels van cast.framework.events.EventType", () => {
    assert.ok(C.MEDIA_EVENTS.includes("PLAYER_LOAD_COMPLETE") && C.MEDIA_EVENTS.includes("REQUEST_LOAD"));
    for (const s of C.MEDIA_EVENTS) assert.match(s, /^[A-Z_]+$/);
  });
});

// NIEUW GEDRAG (0.169.0): tijdens een herstart stond "Verbinding verbroken" onderin de Hub, en de eigenaar veegde daarom de
// pagina weg. Alleen die twee meldingen van de frontend, op hun id; een andere melding blijft.
describe("stille meldingen op Cast", () => {
  it("verbinding verbroken en opstarten afronden niet, de rest wel", () => {
    assert.equal(C.stilHouden({ id: "connection-lost", message: "Verbinding verbroken" }), true);
    assert.equal(C.stilHouden({ id: "connection-lost", message: "" }), true);
    assert.equal(C.stilHouden({ id: "server-startup", message: "x" }), true);
    assert.equal(C.stilHouden({ message: "Kan dienst light.turn_on niet aanroepen" }), false);
    assert.equal(C.stilHouden(undefined), false);
  });
});

// NIEUW GEDRAG (0.170.0): cast_stop vraagt de pagina te stoppen met reden nacht.
describe("de reden van een stop op verzoek", () => {
  it("nacht blijft nacht, al het andere is herstel", () => {
    assert.equal(C.stopReden("nacht"), "nacht");
    assert.equal(C.stopReden("herstel"), "herstel");
    assert.equal(C.stopReden(undefined), "herstel");
    assert.equal(C.stopReden("iets"), "herstel");
  });
});
