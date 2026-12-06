/**
 * Het routerdeel van de modemkaart, op de echte dump van een UniFi Dream Machine Pro.
 *
 * NIEUW GEDRAG: de router bestond niet op de kaart vóór deze ronde.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, describe, it } from "node:test";

import * as R from "../../src/cards/router-logica.js";
import { _reset } from "../../src/taal.js";

const dump = JSON.parse(readFileSync(new URL("./vaste-invoer/unifi-udm-pro.json", import.meta.url), "utf8"));
const NETWORK = dump.apparaten.find((a) => a.platform === "unifi");
const regels = dump.register.filter((e) => e.device_id === NETWORK.id);
const states = dump.states;
const NU = Date.parse("2026-12-06T14:00:00+00:00");

beforeEach(() => _reset({ instelling: "nl" }));

describe("de rollen", () => {
  it("de WAN-poort van een UDM Pro is 9", () => {
    assert.equal(R.standaardWanPoort(NETWORK), 9);
    assert.equal(R.standaardWanPoort({ model: "UCG-Ultra" }), null);
  });

  it("vindt alles op de echte dump", () => {
    const { rollen, uit } = R.routerRollen(regels, 9);
    assert.equal(rollen.stand, "sensor.dream_machine_pro_state");
    assert.equal(rollen.uptime, "sensor.dream_machine_pro_uptime");
    assert.equal(rollen.cpu, "sensor.dream_machine_pro_cpu_utilization");
    assert.equal(rollen.geheugen, "sensor.dream_machine_pro_memory_utilization");
    assert.equal(rollen.temperatuur, "sensor.dream_machine_pro_dream_machine_pro_cpu_temperature");
    assert.deepEqual(rollen.wan.sort(), [
      "sensor.dream_machine_pro_cloudflare_wan_latency",
      "sensor.dream_machine_pro_google_wan_latency",
      "sensor.dream_machine_pro_microsoft_wan_latency",
    ]);
    assert.equal(rollen.wan2.length, 3);
    assert.equal(rollen.rx, "sensor.dream_machine_pro_port_9_rx");
    assert.equal(rollen.tx, "sensor.dream_machine_pro_port_9_tx");
    assert.equal(rollen.link, "sensor.dream_machine_pro_port_9_link_speed");
    assert.equal(rollen.update, "update.dream_machine_pro");
    assert.deepEqual(uit, []);
  });

  it("de Protect-kant van dezelfde UDM hoort er niet bij", () => {
    const { rollen } = R.routerRollen(regels, 9);
    assert.ok(!Object.values(rollen).flat().includes("sensor.dream_machine_pro_uptime_2"));
  });

  it("een andere poort: poort 1 staat uit, en dat zegt hij", () => {
    const { rollen, uit } = R.routerRollen(regels, 1);
    assert.equal(rollen.rx, undefined);
    assert.deepEqual(
      uit.map((u) => [u.rol, u.entity_id]),
      [
        ["rx", "sensor.dream_machine_pro_port_1_rx"],
        ["tx", "sensor.dream_machine_pro_port_1_tx"],
        ["link", "sensor.dream_machine_pro_port_1_link_speed"],
      ]
    );
  });

  it("zoals bij een installatie waar alles uit staat", () => {
    const alleUit = regels.map((e) => ({ ...e, disabled_by: e.disabled_by ?? "integration" }));
    const { rollen, uit } = R.routerRollen(alleUit, 9);
    assert.deepEqual(rollen, { wan: [], wan2: [] });
    assert.deepEqual(uit.map((u) => u.rol).sort(), ["cpu", "geheugen", "link", "rx", "stand", "temperatuur", "tx", "update", "uptime", "wan", "wan2"]);
  });

  it("zonder register op translation_key en entity_id", () => {
    const zonder = regels.filter((e) => !e.disabled_by).map(({ unique_id: _u, ...e }) => e);
    const { rollen } = R.routerRollen(zonder, 9);
    assert.equal(rollen.stand, "sensor.dream_machine_pro_state");
    assert.equal(rollen.uptime, "sensor.dream_machine_pro_uptime");
    assert.equal(rollen.rx, "sensor.dream_machine_pro_port_9_rx");
    assert.equal(rollen.update, "update.dream_machine_pro");
  });
});

describe("de stand", () => {
  const { rollen } = R.routerRollen(regels, 9);

  it("de echte dump, naast een abonnement van 1070", () => {
    const s = R.routerStand(states, rollen, { nu: NU, abonnement: 1070 });
    assert.deepEqual(s.stand, { soort: "connected", woord: "Verbonden", tone: "good" });
    assert.equal(s.online, "5 dagen 22 uur");
    assert.equal(s.internet, true);
    // (14 + 10 + 11) / 3
    assert.deepEqual(s.wan, { waarde: "12 ms", tone: "good" });
    assert.equal(s.wan2, null);
    assert.equal(s.verkeer, "↓ 37 · ↑ 0,5");
    // De poort linkt op 1000 en het abonnement is 1070: de poort is de grens.
    assert.deepEqual(s.link, { waarde: "1.000 Mbit/s", tone: "warn", trager: true });
    assert.deepEqual(s.cpu, { waarde: "31%", tone: "good" });
    assert.deepEqual(s.geheugen, { waarde: "62%", tone: "good" });
    assert.deepEqual(s.temperatuur, { waarde: "40 °C", tone: "good" });
    assert.deepEqual(s.update, { beschikbaar: false, versie: "6.0.19.36569" });
  });

  it("zonder modem is de poort niet trager", () => {
    assert.equal(R.routerStand(states, rollen, { nu: NU }).link.trager, false);
  });

  it("niet verbonden, een update, en een warme router", () => {
    const zet = (id, state, attributes) => ({ [id]: { ...states[id], state, attributes: { ...states[id].attributes, ...attributes } } });
    const s = R.routerStand(
      {
        ...states,
        ...zet("sensor.dream_machine_pro_state", "heartbeat_missed"),
        ...zet("update.dream_machine_pro", "on", { latest_version: "6.1.0" }),
        ...zet("sensor.dream_machine_pro_dream_machine_pro_cpu_temperature", "86"),
        ...zet("sensor.dream_machine_pro_port_9_link_speed", "0"),
      },
      rollen,
      { nu: NU }
    );
    assert.deepEqual(s.stand, { soort: "heartbeat_missed", woord: "Geen contact", tone: "bad" });
    assert.equal(s.internet, false);
    assert.deepEqual(s.update, { beschikbaar: true, versie: "6.1.0" });
    assert.equal(s.temperatuur.tone, "warn");
    assert.deepEqual(s.link, { waarde: "Geen verbinding", tone: "bad", trager: false });
  });

  it("een onbekende stand blijft staan, als let op", () => {
    const s = R.routerStand({ ...states, "sensor.dream_machine_pro_state": { state: "inform_error", attributes: {} } }, rollen, { nu: NU });
    assert.deepEqual(s.stand, { soort: "inform_error", woord: "inform_error", tone: "warn" });
  });

  it("de grenzen", () => {
    assert.equal(R.vertragingTone(49), "good");
    assert.equal(R.vertragingTone(50), "warn");
    assert.equal(R.vertragingTone(150), "bad");
    assert.equal(R.belastingTone(90), "warn");
    assert.equal(R.temperatuurTone(90), "bad");
  });

  it("in het Engels", () => {
    _reset({ instelling: "en" });
    const s = R.routerStand(states, rollen, { nu: NU, abonnement: 1070 });
    assert.equal(s.stand.woord, "Connected");
    assert.equal(s.online, "5 days 22 hours");
    assert.equal(s.link.waarde, "1,000 Mbit/s");
  });
});

describe("de foto", () => {
  it("de UDM Pro uit de dump krijgt zijn foto", () => {
    assert.equal(R.routerAfbeelding(NETWORK), "/domotiapp_lovelace/afbeeldingen/routers/unifi-dream-machine-pro.webp");
  });
  it("een ander model niet, ook een UDM Pro Max niet", () => {
    assert.equal(R.routerAfbeelding({ manufacturer: "Ubiquiti Networks", model: "UDMPROMAX", model_id: "UDM-PRO-MAX" }), "");
    assert.equal(R.routerAfbeelding({ manufacturer: "Ubiquiti Networks", model: "UCG-Ultra" }), "");
    assert.equal(R.routerAfbeelding(null), "");
  });
});
