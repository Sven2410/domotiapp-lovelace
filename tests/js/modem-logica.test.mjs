/**
 * De modemkaart, op de vorm van ziggo_modem 1.8.1.
 *
 * NIEUW GEDRAG: de kaart bestond niet vóór deze ronde.
 *
 * De testinvoer is opgebouwd en is geen dump van een installatie: zie `_bron` erin.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it, beforeEach } from "node:test";

import * as L from "../../src/cards/modem-logica.js";
import { _reset } from "../../src/taal.js";

const dump = JSON.parse(readFileSync(new URL("./vaste-invoer/ziggo-modem-1.8.1.json", import.meta.url), "utf8"));
const entities = Object.fromEntries(dump.register.map(({ entity_id, platform, device_id }) => [entity_id, { entity_id, platform, device_id }]));
const uniek = new Map(dump.register.map((e) => [e.entity_id, e.unique_id]));
const TOESTEL = "modemtoestel";

/** Dezelfde entiteiten onder Engelse namen, zoals bij een integratie die op English staat. */
function inHetEngels() {
  const naar = (id) =>
    id
      .replace("internettoegang", "internet_access")
      .replace("signaalkwaliteit", "signal_quality")
      .replace("download_profiel", "download_profile")
      .replace("upload_profiel", "upload_profile")
      .replace("downstream_gelocked", "downstream_locked")
      .replace("downstream_kanalen", "downstream_channels");
  const ent = {};
  const states = {};
  for (const [id, e] of Object.entries(entities)) ent[naar(id)] = { ...e, entity_id: naar(id) };
  for (const [id, s] of Object.entries(dump.states)) states[naar(id)] = { ...s, entity_id: naar(id) };
  return { ent, states };
}

beforeEach(() => _reset({ instelling: "nl" }));

describe("het modem en zijn rollen", () => {
  it("vindt het apparaat van de integratie", () => {
    assert.deepEqual(L.modemApparaten({ ...entities, "light.x": { entity_id: "light.x", platform: "hue", device_id: "lamp" } }), [TOESTEL]);
  });

  it("legt elke sleutel op de unique_id, en _status is niet _api_status", () => {
    const r = L.modemRollen(entities, TOESTEL, uniek);
    assert.equal(r.status, "sensor.ziggo_modem_modem_status");
    assert.equal(r.api_status, "sensor.ziggo_modem_api_status");
    assert.equal(r.signal_quality, "sensor.ziggo_modem_signaalkwaliteit");
    assert.equal(r.ds_rate, "sensor.ziggo_modem_download_profiel");
    assert.equal(r.reboot, "button.ziggo_modem_modem_herstarten");
    assert.equal(r.internet_access, "binary_sensor.ziggo_modem_internettoegang");
    // De fouten per uur hebben geen rol, en pakken er ook geen.
    assert.ok(!Object.values(r).includes("sensor.ziggo_modem_ofdm_errors_per_uur"));
  });

  it("een hernoemde entiteit vindt hij op de unique_id", () => {
    const ent = { ...entities, "sensor.kwaliteit_van_de_kabel": { entity_id: "sensor.kwaliteit_van_de_kabel", platform: "ziggo_modem", device_id: TOESTEL } };
    delete ent["sensor.ziggo_modem_signaalkwaliteit"];
    const u = new Map(uniek);
    u.set("sensor.kwaliteit_van_de_kabel", u.get("sensor.ziggo_modem_signaalkwaliteit"));
    assert.equal(L.modemRollen(ent, TOESTEL, u).signal_quality, "sensor.kwaliteit_van_de_kabel");
  });

  it("zonder register op het einde van de entity_id, in het Nederlands en het Engels", () => {
    const nl = L.modemRollen(entities, TOESTEL, null);
    assert.equal(nl.status, "sensor.ziggo_modem_modem_status");
    assert.equal(nl.api_status, "sensor.ziggo_modem_api_status");
    assert.equal(nl.signal_quality, "sensor.ziggo_modem_signaalkwaliteit");
    assert.equal(nl.reboot, "button.ziggo_modem_modem_herstarten");
    const { ent } = inHetEngels();
    const en = L.modemRollen(ent, TOESTEL, null);
    assert.equal(en.signal_quality, "sensor.ziggo_modem_signal_quality");
    assert.equal(en.ds_rate, "sensor.ziggo_modem_download_profile");
    assert.equal(en.internet_access, "binary_sensor.ziggo_modem_internet_access");
  });

  it("een ander apparaat geeft niets", () => {
    assert.deepEqual(L.modemRollen(entities, "iets anders", uniek), {});
  });
});

describe("de stand", () => {
  const stand = (extra = {}) => L.modemStand({ ...dump.states, ...extra }, L.modemRollen(entities, TOESTEL, uniek));
  const metAttr = (id, attrs, state) => ({ [id]: { ...dump.states[id], ...(state ? { state } : {}), attributes: { ...dump.states[id].attributes, ...attrs } } });
  const KW = "sensor.ziggo_modem_signaalkwaliteit";

  it("rekent hetzelfde als de integratie: matig, licht wisselend, de kabel", () => {
    const s = stand();
    assert.equal(s.kop, "Internet werkt");
    assert.equal(s.kopTone, "good");
    assert.equal(s.score, 60);
    assert.equal(s.kwaliteit.soort, "matig");
    assert.equal(s.lijn.soort, "wisselend");
    // SC-QAM: 269217 fouten in 141,55 uur is 1902 per uur, boven de 100: dat noemt de integratie coax.
    assert.equal(s.oorzaak, "coax");
    assert.equal(s.oorzaakTekst, "Mogelijk een probleem met de kabel");
    assert.equal(s.online, "5 dagen 21 uur");
    assert.equal(s.docsis, "3.1");
    assert.equal(s.download, "1.070 Mbit/s");
    assert.equal(s.upload, "107 Mbit/s");
  });

  it("de stippen volgen de grenzen van de integratie", () => {
    const s = stand();
    // SNR 34 met grens 34: niet eronder, wel binnen 6 dB.
    assert.deepEqual(s.snr, { waarde: "34 dB", tone: "warn" });
    assert.deepEqual(s.dsPower, { waarde: "0,5 dBmV", tone: "good" });
    assert.deepEqual(s.usPower, { waarde: "44,3 dBmV", tone: "good" });
    assert.deepEqual(s.kanalen, { waarde: "32/32", up: 6, tone: "good" });
    assert.equal(L.snrTone(40, L.STANDAARD_GRENZEN), "good");
    assert.equal(L.snrTone(33.9, L.STANDAARD_GRENZEN), "bad");
    assert.equal(L.usPowerTone(48.5, L.STANDAARD_GRENZEN), "warn");
    assert.equal(L.usPowerTone(52.1, L.STANDAARD_GRENZEN), "bad");
    assert.equal(L.dsPowerTone(9, L.STANDAARD_GRENZEN), "warn");
    assert.equal(L.dsPowerTone(-10.5, L.STANDAARD_GRENZEN), "bad");
  });

  it("eigen grenzen uit de integratie gaan voor", () => {
    const s = stand(metAttr(KW, { signal_thresholds: { downstream_snr_min: 28, downstream_power_min: -10, downstream_power_max: 10, upstream_power_max: 52 } }));
    assert.equal(s.snr.tone, "good");
  });

  it("beslist op de score, niet op de tekst van de toestand", () => {
    // De tekst zegt Goed, de score zegt slecht: de score wint.
    const s = stand(metAttr(KW, { score: 30 }, "Goed"));
    assert.equal(s.kwaliteit.soort, "slecht");
    assert.equal(s.lijn.soort, "instabiel");
    assert.equal(s.kopTone, "warn");
    // En een Engelse tekst verandert niets.
    assert.equal(stand(metAttr(KW, {}, "Moderate")).kwaliteit.soort, "matig");
  });

  it("stabiel alleen bij een goede score zonder T3 en met weinig OFDM-fouten", () => {
    assert.equal(L.lijnUit(90, 0, 50).soort, "stabiel");
    assert.equal(L.lijnUit(90, 1, 50).soort, "wisselend");
    assert.equal(L.lijnUit(90, 0, 150).soort, "wisselend");
    assert.equal(L.lijnUit(null, 0, 0), null);
  });

  it("de oorzaak in de volgorde van de integratie", () => {
    const g = L.STANDAARD_GRENZEN;
    assert.equal(L.oorzaakUit({}, g, true), "provider");
    assert.equal(L.oorzaakUit({ gelocked: 30, totaal: 32 }, g, false), "kanaal");
    assert.equal(L.oorzaakUit({ usPower: 53 }, g, false), "coax");
    assert.equal(L.oorzaakUit({ snr: 30 }, g, false), "ruis");
    assert.equal(L.oorzaakUit({ ofdmPerUur: 6000 }, g, false), "ruis");
    assert.equal(L.oorzaakUit({ snr: 40, dsPower: 0, usPower: 44 }, g, false), null);
  });

  it("geen internet, en een storing bij de provider", () => {
    const geen = stand({ "binary_sensor.ziggo_modem_internettoegang": { ...dump.states["binary_sensor.ziggo_modem_internettoegang"], state: "off" } });
    assert.equal(geen.kop, "Geen internet");
    assert.equal(geen.kopTone, "bad");
    const storing = stand({ "binary_sensor.ziggo_modem_internet_storing": { ...dump.states["binary_sensor.ziggo_modem_internet_storing"], state: "on" } });
    assert.equal(storing.kop, "Internetstoring");
    assert.equal(storing.oorzaak, "provider");
  });

  it("het kabelprobleem met zijn redenen, op de code en niet op de tekst", () => {
    const s = stand(metAttr("binary_sensor.ziggo_modem_kabelprobleem", { reason_codes: ["downstream_snr_low", "iets_nieuws"], reasons: ["x", "y"] }, "on"));
    assert.equal(s.kabelprobleem, true);
    assert.equal(s.kop, "Internet werkt, kabel let op");
    assert.deepEqual(s.kabelRedenen, ["Downstream SNR is te laag", "iets_nieuws"]);
  });

  it("de uitleg van de integratie alleen in de taal van de kaart", () => {
    assert.match(stand().reden, /^Downstream SNR verlaagd/);
    _reset({ instelling: "en" });
    const en = stand();
    assert.equal(en.reden, null);
    assert.equal(en.kwaliteit.woord, "Moderate");
    assert.equal(en.online, "5 days 21 hours");
    const engels = stand(metAttr(KW, { reason: "Downstream SNR is reduced", advice: "Keep an eye on it" }));
    assert.equal(engels.reden, "Downstream SNR is reduced");
    assert.equal(engels.advies, "Keep an eye on it");
  });

  it("geen uitleg bij een goed signaal", () => {
    const s = stand(metAttr(KW, { score: 90 }));
    assert.equal(s.reden, null);
    assert.equal(s.advies, null);
  });

  it("de fouten voor Diagnose", () => {
    const s = stand();
    assert.deepEqual(s.fouten.ofdm, { totaal: 408, perUur: 3 });
    assert.deepEqual(s.fouten.scqam, { totaal: 269217, perUur: 1902 });
    assert.deepEqual(s.fouten.t3, { totaal: 0, perUur: 0 });
    assert.equal(L.aantal(269217), "269.217");
  });

  it("onbereikbaar als alles weg is", () => {
    const weg = Object.fromEntries(Object.entries(dump.states).map(([id, s]) => [id, { ...s, state: "unavailable" }]));
    const s = L.modemStand(weg, L.modemRollen(entities, TOESTEL, uniek));
    assert.equal(s.bereikbaar, false);
    assert.equal(s.kop, "Niet bereikbaar");
    assert.equal(s.kwaliteit, null);
  });

  it("de duur", () => {
    assert.equal(L.duurTekst(0.1), "6 min");
    assert.equal(L.duurTekst(1.5), "1 uur 30 min");
    assert.equal(L.duurTekst(24), "1 dag");
    assert.equal(L.duurTekst(49), "2 dagen 1 uur");
    _reset({ instelling: "en" });
    assert.equal(L.duurTekst(1), "1 hour");
    assert.equal(L.duurTekst(25), "1 day 1 hour");
    assert.equal(L.duurTekst(null), null);
  });
});

describe("de foto", () => {
  const apparaat = dump.apparaat;
  it("Automatisch kiest de foto bij een Sagemcom SmartWifi-modem", () => {
    assert.equal(L.modemAfbeelding({}, apparaat), "/domotiapp_lovelace/afbeeldingen/modems/ziggo-smartwifi-modem.webp");
  });
  it("een eigen afbeelding gaat voor", () => {
    assert.equal(L.modemAfbeelding({ image: "/local/mijn-modem.jpg" }, apparaat), "/local/mijn-modem.jpg");
  });
  it("een ander modem krijgt geen foto, en Geen afbeelding ook niet", () => {
    assert.equal(L.modemAfbeelding({}, { manufacturer: "Technicolor", model: "CGA" }), "");
    assert.equal(L.modemAfbeelding({ merk: "geen" }, apparaat), "");
  });
});
