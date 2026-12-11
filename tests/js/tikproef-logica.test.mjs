/**
 * De tikproef: welke events meegaan, met welk nummer, en wat erin staat.
 *
 * NIEUW GEDRAG: de tikproef bestond niet vóór deze ronde.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import * as P from "../../src/cards/tikproef-logica.js";

describe("gebaren", () => {
  it("een tik: één nummer voor touchstart, touchend en click", () => {
    const g = new P.Gebaren();
    assert.deepEqual(g.zie("touchstart", 1000), { stuur: true, nr: 1 });
    assert.deepEqual(g.zie("pointerdown", 1001), { stuur: true, nr: 1 });
    assert.deepEqual(g.zie("touchend", 1080), { stuur: true, nr: 1, bewegingen: 0 });
    assert.deepEqual(g.zie("click", 1100), { stuur: true, nr: 1, bewegingen: 0 });
  });

  it("een veeg: alleen de eerste beweging gaat mee, het aantal staat bij het einde", () => {
    const g = new P.Gebaren();
    g.zie("touchstart", 0);
    assert.equal(g.zie("touchmove", 10).stuur, true);
    for (let i = 2; i <= 12; i += 1) assert.equal(g.zie("touchmove", i * 10).stuur, false);
    assert.equal(g.zie("scroll", 130).stuur, true);
    assert.deepEqual(g.zie("touchend", 200), { stuur: true, nr: 1, bewegingen: 13 });
  });

  it("na stilte een nieuw nummer, ook als het begin nooit kwam", () => {
    const g = new P.Gebaren();
    g.zie("touchstart", 0);
    g.zie("touchend", 50);
    assert.equal(g.zie("touchstart", 300).nr, 1, "binnen de stilte: hetzelfde gebaar");
    assert.equal(g.zie("scroll", 300 + P.GEBAAR_STIL_MS + 1).nr, 2);
    assert.equal(g.zie("touchend", 300 + 3 * P.GEBAAR_STIL_MS).nr, 3);
  });
});

describe("de gegevens", () => {
  const stand = { tijd: "2026-12-11T20:00:00.000Z", zichtbaar: "visible", verborgen: 0 };

  it("een touchend met de plek, het doel en echt", () => {
    const doel = { localName: "ha-tile-card", className: "", id: "" };
    const e = {
      type: "touchend",
      isTrusted: true,
      cancelable: true,
      changedTouches: [{ clientX: 412.4, clientY: 180.6 }],
      touches: [],
      composedPath: () => [{ localName: "div", className: "content vlak", id: "" }, { nodeType: 11 }, { localName: "slot" }, doel, { nodeType: 9 }],
    };
    assert.deepEqual(P.gegevens(e, { nr: 3, bewegingen: 0 }, stand), {
      soort: "touchend",
      tijd: stand.tijd,
      nr: 3,
      echt: true,
      zichtbaar: "visible",
      x: 412,
      y: 181,
      vingers: 0,
      bewegingen: 0,
      doel: "div.content < ha-tile-card",
    });
  });

  it("een pointerup die niet te annuleren is, en wat verborgen is", () => {
    const e = { type: "pointerup", isTrusted: true, pointerType: "touch", cancelable: false, clientX: 1, clientY: 2 };
    const d = P.gegevens(e, { nr: 1 }, { ...stand, verborgen: 2 });
    assert.equal(d.aanwijzer, "touch");
    assert.equal(d.annuleerbaar, false);
    assert.equal(d.touch_controls_verborgen, 2);
    assert.equal(P.regel(d), "1 pointerup/touch 1,2");
  });

  it("de pagina zelf", () => {
    const d = P.gegevens({ type: "visibilitychange", isTrusted: true }, { nr: 0 }, { ...stand, zichtbaar: "hidden" });
    assert.deepEqual(d, { soort: "visibilitychange", tijd: stand.tijd, nr: 0, echt: true, zichtbaar: "hidden" });
  });
});

describe("diep zoeken", () => {
  it("vindt touch-controls ook in een shadow root", () => {
    const laag = { localName: "touch-controls", children: [] };
    const host = { localName: "hc-main", children: [], shadowRoot: { children: [{ localName: "div", children: [laag] }] } };
    const wortel = { localName: "html", children: [{ localName: "body", children: [host, { localName: "touch-controls", children: [] }] }] };
    assert.equal(P.zoekDiep(wortel, "touch-controls").length, 2);
    assert.equal(P.zoekDiep(wortel, "touch-controls", 3).length, 0, "het plafond houdt op");
  });
});

describe("de kanalen (0.153.1)", () => {
  const d = { soort: "touchend", nr: 2, doel: "x".repeat(700) };

  it("eerst het eigen commando, dat iedere gebruiker mag; lange tekst wordt ingekort", () => {
    const b = P.bericht("eigen", d);
    assert.equal(b.type, "domotiapp_lovelace/tikproef");
    assert.equal(b.gegevens.doel.length, 600);
    assert.equal(b.gegevens.nr, 2);
  });

  it("dan fire_event, dan system_log.write met de gegevens als JSON", () => {
    assert.deepEqual(P.bericht("fire_event", d), { type: "fire_event", event_type: "domotiapp_proef", event_data: d });
    const b = P.bericht("system_log", { soort: "click", nr: 1 });
    assert.equal(b.type, "call_service");
    assert.equal(`${b.domain}.${b.service}`, "system_log.write");
    assert.deepEqual(b.service_data, { message: 'domotiapp_proef {"soort":"click","nr":1}', logger: "domotiapp.tikproef", level: "warning" });
  });

  it("de volgorde, en waar hij begint", () => {
    assert.equal(P.volgendKanaal("eigen"), "fire_event");
    assert.equal(P.volgendKanaal("fire_event"), "system_log");
    assert.equal(P.volgendKanaal("system_log"), null);
    assert.equal(P.beginKanaal(undefined), "eigen");
    assert.equal(P.beginKanaal("system_log"), "system_log");
    assert.equal(P.beginKanaal("onzin"), "eigen");
  });
});
