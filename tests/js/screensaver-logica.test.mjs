/**
 * De screensaver: wanneer, hoe donker, en wat erop staat.
 *
 * NIEUW GEDRAG (0.158.0): de screensaver bestond niet vóór deze ronde.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import * as L from "../../src/cards/screensaver-logica.js";
import { _reset } from "../../src/taal.js";

beforeEach(() => _reset({ instelling: "nl" }));

const om = (u, m) => new Date(2026, 11, 12, u, m);

describe("wachten", () => {
  it("standaard een minuut, binnen de grenzen", () => {
    assert.equal(L.wachtMs({}), 60000);
    assert.equal(L.wachtMs({ wacht: 30 }), 30000);
    assert.equal(L.wachtMs({ wacht: 2 }), 10000);
    assert.equal(L.wachtMs({ wacht: 99999 }), 3600000);
    assert.equal(L.wachtMs({ wacht: "onzin" }), 60000);
  });
});

describe("de nacht", () => {
  const venster = { nacht_van: "22:00", nacht_tot: "07:00" };
  it("een venster over middernacht", () => {
    assert.equal(L.isNacht(venster, om(23, 30)), true);
    assert.equal(L.isNacht(venster, om(3, 0)), true);
    assert.equal(L.isNacht(venster, om(7, 0)), false);
    assert.equal(L.isNacht(venster, om(21, 59)), false);
    assert.equal(L.isNacht(venster, om(22, 0)), true);
  });
  it("een venster op één dag, en de tijdkiezer van Home Assistant met seconden", () => {
    assert.equal(L.isNacht({ nacht_van: "13:00:00", nacht_tot: "15:00:00" }, om(14, 0)), true);
    assert.equal(L.isNacht({ nacht_van: "13:00:00", nacht_tot: "15:00:00" }, om(15, 0)), false);
  });
  it("een entiteit gaat voor, behalve als ze niets weet", () => {
    const c = { ...venster, nacht_entiteit: "input_boolean.slaapstand" };
    assert.equal(L.isNacht(c, om(12, 0), "on"), true);
    assert.equal(L.isNacht(c, om(23, 0), "off"), false);
    assert.equal(L.isNacht(c, om(23, 0), "unavailable"), true, "dan het venster");
  });
  it("zonder venster nooit", () => {
    assert.equal(L.isNacht({}, om(3, 0)), false);
    assert.equal(L.isNacht({ nacht_van: "22:00" }, om(23, 0)), false);
  });
  it("de helderheid", () => {
    assert.equal(L.helderheid({}, false), 0.8);
    assert.equal(L.helderheid({}, true), 0.35);
    // Tot 0.169.0 was de ondergrens 5%; sindsdien 1% (de eigenaar vond de klok 's nachts te fel).
    assert.equal(L.helderheid({ helderheid: 100, nacht_helderheid: 1 }, true), 0.01);
  });
});

describe("wat erop staat", () => {
  it("de klok zonder voorloopnul op het uur", () => {
    assert.equal(L.klokTekst(om(7, 5)), "7:05");
    assert.equal(L.klokTekst(om(23, 59)), "23:59");
    assert.equal(L.klokTekst(om(0, 0)), "0:00");
  });
  it("de datum in de taal van de kaarten", () => {
    assert.equal(L.datumTekst(om(7, 5)), "zaterdag 12 december");
    _reset({ instelling: "en" });
    assert.equal(L.datumTekst(om(7, 5)), "Saturday 12 December");
  });
  it("tegen inbranden: elke minuut een andere plek, na negen weer de eerste", () => {
    const plekken = Array.from({ length: 9 }, (_, i) => JSON.stringify(L.verschuiving(i)));
    assert.equal(new Set(plekken).size, 9);
    assert.deepEqual(L.verschuiving(9), L.verschuiving(0));
    for (let i = 0; i < 9; i += 1) {
      const { x, y } = L.verschuiving(i);
      assert.ok(Math.abs(x) <= 14 && Math.abs(y) <= 14);
    }
  });
  it("de volgende minuut", () => {
    assert.equal(L.totVolgendeMinuut(120000), 60050);
    assert.equal(L.totVolgendeMinuut(179999), 51);
  });
});

// NIEUW GEDRAG (0.169.0): de eigenaar vond de klok 's nachts nog te fel, en er is geen lichtsensor in de kamer.
describe("nacht volgt een lamp, en dimmen tot 1%", () => {
  const wand = new Date(2026, 11, 16, 14, 0);
  it("met nacht_als uit is een lamp die uit staat nacht", () => {
    const c = { nacht_entiteit: "light.slaapkamer", nacht_als: "uit" };
    assert.equal(L.isNacht(c, wand, "off"), true);
    assert.equal(L.isNacht(c, wand, "on"), false);
    // Onbereikbaar: dan het venster, en zonder venster nooit.
    assert.equal(L.isNacht(c, wand, "unavailable"), false);
  });
  it("zonder nacht_als blijft aan nacht, zoals in 0.158.0", () => {
    assert.equal(L.isNacht({ nacht_entiteit: "input_boolean.x" }, wand, "on"), true);
    assert.equal(L.isNacht({ nacht_entiteit: "input_boolean.x", nacht_als: "aan" }, wand, "off"), false);
  });
  it("de helderheid gaat tot 1%", () => {
    assert.equal(L.helderheid({ nacht_helderheid: 1 }, true), 0.01);
    assert.equal(L.helderheid({ helderheid: 3 }, false), 0.03);
    assert.equal(L.helderheid({ nacht_helderheid: 0 }, true), 0.01);
  });
});
