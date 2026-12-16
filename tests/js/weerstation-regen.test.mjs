/**
 * Regen per periode op de weerstationkaart. NIEUW GEDRAG (sinds 0.168.0; `regenPerPeriode` bestond niet).
 *
 * Bij een klant stond de teller van de Shelly BLU (141 mm sinds het station aanging) op de kaart, en dat las als de regen
 * van nu. De vaste invoer is een echte week van die teller, met een bui op de laatste dag.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  REGEN_PERIODES,
  isRegenteller,
  regenPerPeriode,
  regenPunten,
  regenSinds,
  vandaagVan,
} from "../../src/cards/weerstation-logica.js";

const dump = JSON.parse(readFileSync(new URL("./vaste-invoer/shelly-blu-neerslag-7d.json", import.meta.url)));
// Zoals history/history_during_period het geeft met minimal_response: `s` en `lu` in seconden.
const geschiedenis = dump.toestanden.map((x) => ({ s: x.v, lu: Date.parse(x.t) / 1000 }));
const laatste = dump.toestanden.at(-1);
const huidig = { state: laatste.v, last_changed: laatste.t, attributes: dump.attributes };
const NU = Date.parse("2026-12-16T20:30:00+00:00");

test("een echte week: vandaag en elke periode", () => {
  const uit = regenPerPeriode(regenPunten(geschiedenis, huidig), NU, dump.tijdzone);
  // Nagerekend als de stand van nu min de stand aan het begin (er zit geen daling in deze week).
  assert.deepEqual(uit, { vandaag: 25.7, "1u": 0, "3u": 0.4, "12u": 25.6, "24u": 25.7, "3d": 25.9, "7d": 26.4 });
  assert.deepEqual(REGEN_PERIODES.map((p) => p.sleutel), ["1u", "3u", "12u", "24u", "3d", "7d"]);
});

test("de teller zelf is een teller, een intensiteit niet", () => {
  assert.equal(isRegenteller(huidig), true);
  assert.equal(isRegenteller({ state: "2", attributes: { device_class: "precipitation_intensity", unit_of_measurement: "mm/h" } }), false);
  assert.equal(isRegenteller({ state: "2", attributes: { state_class: "total_increasing" } }), true);
});

test("een periode waarvoor de geschiedenis niet ver genoeg teruggaat, krijgt geen getal", () => {
  // Zoals de recorder het geeft met een begin twee dagen terug: de stand op dat moment voorop.
  const begin = NU - 2 * 86400000;
  const kort = [{ s: "141.7", lu: begin / 1000 }, ...geschiedenis.filter((p) => p.lu * 1000 > begin)];
  const uit = regenPerPeriode(regenPunten(kort, huidig), NU, dump.tijdzone);
  assert.equal(uit["3d"], null);
  assert.equal(uit["7d"], null);
  assert.equal(uit["24u"], 25.7);
});

test("na een batterijwissel telt de daling niet, en de regen daarna wel", () => {
  const p = (min, n) => ({ op: min * 60000, n });
  assert.equal(regenSinds([p(0, 10), p(10, 12), p(20, 0), p(30, 0.5)], 0), 2.5);
});

test("een hapering naar 0 en terug telt niet als een bui", () => {
  const p = (min, n) => ({ op: min * 60000, n });
  assert.equal(regenSinds([p(0, 167.4), p(10, 0), p(20, 167.4), p(30, 167.6)], 0), 0.2);
  // Ook als de hapering vóór het begin van de periode viel.
  assert.equal(regenSinds([p(0, 167.4), p(10, 0), p(20, 167.5), p(30, 167.6)], 15 * 60000), 0.2);
});

test("onbereikbaar en onbekend tellen niet mee", () => {
  const punten = regenPunten([{ s: "5", lu: 0 }, { s: "unavailable", lu: 60 }, { s: "5.3", lu: 120 }], null);
  assert.equal(regenSinds(punten, 0), 0.3);
});

test("vandaag begint om middernacht in de tijdzone van Home Assistant", () => {
  const nu = Date.parse("2026-12-16T20:30:00Z");
  assert.equal(new Date(vandaagVan(nu, "UTC")).toISOString(), "2026-12-16T00:00:00.000Z");
  assert.equal(new Date(vandaagVan(nu, "Europe/Amsterdam")).toISOString(), "2026-12-15T23:00:00.000Z");
  // Om 00:30 in Amsterdam is het in UTC nog gisteren.
  assert.equal(new Date(vandaagVan(Date.parse("2026-12-16T23:30:00Z"), "Europe/Amsterdam")).toISOString(), "2026-12-16T23:00:00.000Z");
});

// NIEUW GEDRAG (0.168.1): de laatste kleine tegel staat niet meer alleen links met een gat ernaast.
test("de laatste kleine tegel vult zijn rij", async () => {
  const { laatsteSpan } = await import("../../src/cards/weerstation-logica.js");
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => laatsteSpan(n)), [
    { span2: 2, span4: 4 },
    { span2: 1, span4: 3 },
    { span2: 2, span4: 2 },
    { span2: 1, span4: 1 },
    { span2: 2, span4: 4 },
    { span2: 1, span4: 3 },
    { span2: 2, span4: 2 },
    { span2: 1, span4: 1 },
  ]);
});
