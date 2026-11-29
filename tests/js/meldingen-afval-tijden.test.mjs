/**
 * Afval per persoon: een eigen tijd (0.146.0). **NIEUW GEDRAG**: `afvalTijdKeuzes` en de rest bestaan op 0.145.0 niet.
 * Dezelfde regels als `tijd_voor` in meldingen/afval.py (tests/meldingen/test_afval_tijden.py).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import * as M from "../../src/cards/meldingen-logica.js";

const CONFIG = { afval_vandaag: "sensor.afval_vandaag", afval_morgen: "sensor.afval_morgen", tijd_morgen: "19:30:00", tijd_vandaag: "07:30:00" };
const STAND = { bekend: true, tijden: { morgen: "19:30", vandaag: "07:30" }, keuzes: {}, verstuurd: {}, verstuurd_per: {} };
const ANNA = "person.anna";
const gekozen = (g) => g.opties.filter((o) => o.aan).map((o) => o.id);

describe("afval per persoon: de tijd", () => {
  it("wie niets koos, krijgt de tijd van de server", () => {
    const [morgen, vandaag] = M.afvalTijdKeuzes(CONFIG, STAND, ANNA);
    assert.equal(morgen.groep, "tijd_morgen");
    assert.equal(morgen.kop, "Avond ervoor om");
    assert.deepEqual(morgen.opties.map((o) => o.id), ["18:00", "19:00", "19:30", "20:00", "21:00", "22:00"]);
    assert.deepEqual(gekozen(morgen), ["19:30"]);
    assert.equal(vandaag.kop, "Ochtend zelf om");
    assert.deepEqual(gekozen(vandaag), ["07:30"]);
    assert.ok(morgen.enkel && vandaag.enkel);
    // De tijd die de server gebruikt, gaat voor die van deze kaart.
    assert.equal(M.afvalStandaardTijd(CONFIG, { ...STAND, tijden: { morgen: "20:15" } }, "morgen"), "20:15");
  });

  it("een eigen tijd, ook een die niet in het rijtje staat; wat niet deugt laat de kaart staan", () => {
    const stand = { ...STAND, keuzes: { [ANNA]: { tijd_morgen: ["21:00"], tijd_vandaag: ["06:45"] } } };
    assert.equal(M.afvalTijd(CONFIG, stand, ANNA, "morgen"), "21:00");
    const [morgen, vandaag] = M.afvalTijdKeuzes(CONFIG, stand, ANNA);
    assert.deepEqual(gekozen(morgen), ["21:00"]);
    assert.deepEqual(vandaag.opties.map((o) => o.id), ["06:00", "06:30", "06:45", "07:00", "07:30", "08:00"]);
    const raar = { ...STAND, keuzes: { [ANNA]: { tijd_morgen: ["25:00"] } } };
    assert.equal(M.afvalTijd(CONFIG, raar, ANNA, "morgen"), "19:30");
  });

  it("alleen een rijtje voor de momenten die hij krijgt", () => {
    const stand = { ...STAND, keuzes: { [ANNA]: { momenten: ["vandaag"] } } };
    assert.deepEqual(M.afvalTijdKeuzes(CONFIG, stand, ANNA).map((g) => g.groep), ["tijd_vandaag"]);
    assert.deepEqual(M.afvalTijdKeuzes({ ...CONFIG, afval_vandaag: "" }, STAND, ANNA).map((g) => g.groep), ["tijd_morgen"]);
  });

  it("de tijd van de kaart kiezen haalt de keuze weg", () => {
    assert.equal(M.nieuweAfvalTijd(CONFIG, STAND, "tijd_morgen", "19:30"), null);
    assert.deepEqual(M.nieuweAfvalTijd(CONFIG, STAND, "tijd_morgen", "21:00"), ["21:00"]);
    assert.deepEqual(M.nieuweAfvalTijd(CONFIG, STAND, "tijd_vandaag", "06:30"), ["06:30"]);
  });

  it("de regel noemt de eigen tijd, en wat HIJ al kreeg", () => {
    const stand = { ...STAND, keuzes: { [ANNA]: { tijd_morgen: ["21:00"] } } };
    const nu = new Date(2026, 8, 26, 12, 0);
    const regel = M.afvalRegel({ config: CONFIG, stand, persoon: ANNA, vandaag: "", morgen: "", nu });
    assert.equal(regel, "De avond ervoor om 21:00 en de ochtend zelf om 07:30");
    // REGRESSIEWACHT: zonder persoon de kaart.
    assert.equal(M.afvalRegel({ config: CONFIG, stand, vandaag: "", morgen: "", nu }), "De avond ervoor om 19:30 en de ochtend zelf om 07:30");
  });
});
