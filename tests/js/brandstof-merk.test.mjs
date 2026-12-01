/**
 * Een tankstation aanvullen vanaf de site van zijn merk (0.148.0). **NIEUW GEDRAG**: `merkSite`, `kanAanvullen` en
 * `aangevuld` bestaan op 0.147.0 niet. Dezelfde merkregel als `merk_van` in brandstof_merk.py.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import * as B from "../../src/cards/brandstof-logica.js";
import { _reset } from "../../src/taal.js";

const VELDEN = ["breedte", "lengte", "naam", "merk", "adres", "postcode", "plaats", "open", "brandstoffen", "site"];
const station = (rij, nr = 0) => ({ ...B.stationUit(rij, VELDEN), nr });
const TINQ = station([52.1, 5.1, "TinQ Voorbeeld", "TinQ", "Voorbeeldweg 3", "1234 AB", "Voorbeeld", "", "", "/tankstations/x"]);

describe("aanvullen vanaf de site van het merk", () => {
  it("welk merk meedoet", () => {
    assert.equal(B.merkSite(TINQ), "tinq");
    assert.equal(B.merkSite({ merk: "", naam: "Argos Limmen" }), "argos");
    assert.equal(B.merkSite({ merk: "Esso", naam: "Esso" }), null);
    assert.equal(B.merkSite({ merk: "Shell" }), null);
  });

  it("alleen vragen als er iets onbekend is, bij een merk dat meedoet, met een nummer", () => {
    assert.equal(B.kanAanvullen(TINQ), true);
    assert.equal(B.kanAanvullen({ ...TINQ, open: "24/7", brandstoffen: ["Diesel"] }), false);
    assert.equal(B.kanAanvullen({ ...TINQ, open: "24/7" }), true);
    assert.equal(B.kanAanvullen({ ...TINQ, nr: undefined }), false);
    assert.equal(B.kanAanvullen({ ...TINQ, merk: "Shell", naam: "Shell" }), false);
  });

  it("alleen aanvullen wat OpenStreetMap niet wist, met de bron erbij", () => {
    const antwoord = { gevonden: true, bron: "TinQ", url: "https://www.tinq.nl/tankstations/x", open: "24/7", brandstoffen: "d98" };
    const s = B.aangevuld(TINQ, antwoord);
    assert.equal(s.open, "24/7");
    assert.deepEqual(s.brandstoffen, ["Diesel", "Euro95", "98"]);
    assert.deepEqual(s.bron, { naam: "TinQ", url: antwoord.url });
    const regels = B.stationRegels(s);
    assert.ok(regels.open.bekend && regels.brandstoffen.bekend);
    // Wat OpenStreetMap wel wist, blijft staan.
    const half = B.aangevuld({ ...TINQ, open: "Mo-Su 06:00-22:00" }, antwoord);
    assert.equal(half.open, "Mo-Su 06:00-22:00");
    assert.deepEqual(half.brandstoffen, ["Diesel", "Euro95", "98"]);
  });

  it("niet gevonden, of niets nieuws: het station blijft zoals het was", () => {
    assert.equal(B.aangevuld(TINQ, { gevonden: false, reden: "niet gevonden" }), TINQ);
    assert.equal(B.aangevuld(TINQ, null), TINQ);
    const bekend = { ...TINQ, open: "24/7", brandstoffen: ["Diesel"] };
    assert.equal(B.aangevuld(bekend, { gevonden: true, open: "Mo 06:00-22:00", brandstoffen: "9" }), bekend);
  });

  it("openingstijden van Argos staan in het Nederlands", () => {
    _reset();
    const s = B.aangevuld(TINQ, { gevonden: true, bron: "Argos", url: "", open: "Mo-Fr 07:00-20:00; Sa 08:00-20:00", brandstoffen: "" });
    assert.equal(B.stationRegels(s).open.tekst, "Open: ma-vr 07:00-20:00; za 08:00-20:00");
  });

  it("REGRESSIEWACHT: een bestand zonder het veld site leest nog gewoon", () => {
    const oud = B.stationUit([52, 5, "X", "TinQ", "", "", "", "", "d"], VELDEN.slice(0, 9));
    assert.deepEqual(oud.brandstoffen, ["Diesel"]);
  });
});
