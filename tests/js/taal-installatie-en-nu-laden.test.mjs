/**
 * 0.147.0. **NIEUW GEDRAG**, behalve waar REGRESSIEWACHT staat.
 *
 * - Het infoscherm volgt op Automatisch de taal van de installatie (`hass.config.language`), niet die van de browser van
 *   de tablet. De eigenaar, 01-12-2026: "[de klant] is toch gewoon in het Nederlands?".
 * - De knop Snel op de laadpaalkaart heet "Nu laden" (de eigenaar, 01-12-2026: ja).
 */

import { strict as assert } from "node:assert";
import { afterEach, test } from "node:test";

import { _reset, t, taal, volgInstallatie, volgTaal, zetInstelling, zieHass } from "../../src/taal.js";
import { KAARTKNOPPEN, MODI } from "../../src/cards/laadpaal-logica.js";

afterEach(() => _reset());

// Een tablet met een Engelse browser in een huis met Home Assistant in het Nederlands.
const TABLET = { language: "en", locale: { language: "en" }, config: { language: "nl" } };

test("REGRESSIEWACHT: zonder infoscherm volgt Automatisch de gebruiker", () => {
  zieHass(TABLET);
  assert.equal(taal(), "en");
});

test("met een infoscherm in de pagina volgt Automatisch de installatie", () => {
  const gezien = [];
  volgTaal((nieuw) => gezien.push(nieuw));
  zieHass(TABLET);
  const los = volgInstallatie();
  assert.equal(taal(), "nl");
  // Een volgende hass verandert daar niets aan, en geeft geen seintje.
  assert.equal(zieHass({ ...TABLET }), false);
  assert.equal(taal(), "nl");
  los();
  assert.equal(taal(), "en");
  // Twee keer loslaten telt één keer.
  los();
  assert.deepEqual(gezien, ["en", "nl", "en"]);
});

test("ook als de hass pas na het vastzetten komt", () => {
  const los = volgInstallatie();
  zieHass(TABLET);
  assert.equal(taal(), "nl");
  los();
});

test("een andere taal van de installatie komt door, en een vaste keuze gaat voor", () => {
  const los = volgInstallatie();
  zieHass(TABLET);
  assert.equal(zieHass({ ...TABLET, config: { language: "en-GB" } }), true);
  assert.equal(taal(), "en");
  zieHass(TABLET);
  zetInstelling("en");
  assert.equal(taal(), "en");
  los();
});

test("REGRESSIEWACHT: zonder taal van de installatie (een oude hass) blijft het de gebruiker", () => {
  const los = volgInstallatie();
  zieHass({ language: "en", locale: { language: "en" } });
  assert.equal(taal(), "en");
  los();
});

test("de knop Snel heet Nu laden, ook in de editor; de sleutel blijft snel", () => {
  const snel = MODI.find((m) => m.sleutel === "snel");
  assert.equal(t(snel.label), "Nu laden");
  assert.equal(t(KAARTKNOPPEN.find((k) => k.sleutel === "snel").label), "Nu laden");
  _reset({ instelling: "en" });
  assert.equal(t(snel.label), "Charge now");
});
