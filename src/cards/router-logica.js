/**
 * Het routerdeel van de modemkaart, los van hoe het eruitziet.
 *
 * Gevraagd op 6 december 2026, via de beheersessie: "de modem kaart uit te breiden ook voor
 * unifi routers. dus check van de dream machine van mij de belangrijkste entiteiten". Eerst
 * de UniFi Network-integratie (`unifi`) met een Dream Machine Pro. De echte dump staat in
 * `tests/js/vaste-invoer/unifi-udm-pro.json`.
 *
 * DE ROLLEN
 *
 * Op de `translation_key` waar UniFi die zet, en anders op het begin van de `unique_id`
 * (`device_uptime-<mac>`, `device_update-<mac>`). Een poort heeft zijn nummer achter in de
 * unique_id: `port_rx-<mac>_9`. Welke poort de WAN is, zegt Home Assistant niet; dat hangt
 * af van het model (`WAN_POORT`), en anders kies je hem in de editor.
 *
 * WAT UIT STAAT
 *
 * UniFi maakt honderden entiteiten, en bij een installatie gaan die vaak in één keer uit. Een
 * entiteit die uit staat, heeft geen toestand en staat niet in `hass.entities`; wel in het
 * register, met `disabled_by`. De kaart noemt wat ze mist bij naam, zodat het aan te zetten is.
 *
 * Geen DOM: dit hoort in een gewone Node-test.
 */

import { locale, nt, t } from "../taal.js";
import { duurTekst, getal } from "./modem-logica.js";
import { productAfbeelding } from "./productfoto.js";

/** Het domein van de integratie, zoals in het register. */
export const ROUTER_PLATFORM = "unifi";

/**
 * De WAN-poort per model, op `model_id` of `model`. Alleen wat in een echte dump gezien is:
 * bij de UDM Pro is WAN 1 poort 9 (RJ45), en daar liep het verkeer.
 */
export const WAN_POORT = {
  "UDM-PRO": 9,
  UDMPRO: 9,
};

/**
 * De productfoto per model (zie de kop van `productfoto.js`), alleen op een code uit een echte
 * dump. De foto van de UDM Pro kwam van de eigenaar, met zijn ja op het fotorecht (6 december 2026).
 * Een foto van een UDM Pro Max is er ook, maar staat er niet in: van dat model is geen code gezien.
 */
export const ROUTERS = {
  ubiquiti: {
    label: "Ubiquiti",
    fabrikant: "ubiquiti",
    modellen: {
      udm_pro: { label: "Dream Machine Pro", pad: "routers/unifi-dream-machine-pro.webp", codes: ["UDM-PRO", "UDMPRO"] },
    },
  },
};

/** De foto bij de router, of "". Alleen Automatisch: een router heeft geen eigen afbeelding op de kaart. */
export const routerAfbeelding = (apparaat) => productAfbeelding({ merk: "auto" }, apparaat, ROUTERS);

/** De standaard-WAN-poort bij een apparaat uit `hass.devices`, of null. */
export function standaardWanPoort(apparaat) {
  for (const code of [apparaat?.model_id, apparaat?.model]) {
    const k = String(code ?? "").toUpperCase();
    if (k in WAN_POORT) return WAN_POORT[k];
  }
  return null;
}

/** De namen van de rollen voor wat uit staat, in de taal van nu. */
export const ROL_NAMEN = {
  stand: nt("Status"),
  uptime: nt("Uptime"),
  cpu: nt("CPU-gebruik"),
  geheugen: nt("Geheugengebruik"),
  temperatuur: nt("Temperatuur"),
  wan: nt("WAN-vertraging"),
  rx: nt("Ontvangen op de WAN-poort"),
  tx: nt("Verzonden op de WAN-poort"),
  link: nt("Snelheid van de WAN-poort"),
  update: nt("Firmware"),
};

const poortVan = (uid) => {
  const m = /_(\d+)$/.exec(String(uid ?? ""));
  return m ? Number(m[1]) : null;
};

/**
 * De rollen van de router, uit de registerregels van zijn apparaat.
 *
 * @param {object[]} regels uit `config/entity_registry/list`, of uit `hass.entities` als het
 *   register er niet is (dan zonder `unique_id` en zonder wat uit staat)
 * @param {number|null} wanPoort
 * @returns {{rollen: Record<string, string|string[]>, uit: {rol: string, entity_id: string}[]}}
 */
export function routerRollen(regels, wanPoort) {
  const rollen = { wan: [], wan2: [] };
  const uit = [];
  const neem = (rol, e) => {
    if (e.disabled_by) {
      if (!uit.some((u) => u.rol === rol)) uit.push({ rol, entity_id: e.entity_id });
      return;
    }
    if (rol === "wan" || rol === "wan2") rollen[rol].push(e.entity_id);
    else if (!rollen[rol]) rollen[rol] = e.entity_id;
  };
  // De CPU-temperatuur eerst, de rest als die er niet is.
  const gesorteerd = [...(regels ?? [])].sort((a, b) => /^temperature-cpu-/.test(b.unique_id ?? "") - /^temperature-cpu-/.test(a.unique_id ?? ""));
  for (const e of gesorteerd) {
    const tk = e.translation_key;
    const uid = String(e.unique_id ?? "");
    const id = String(e.entity_id ?? "");
    const poort = uid ? poortVan(uid) : Number(/_port_(\d+)_/.exec(id)?.[1] ?? NaN) || null;
    if (tk === "device_state") neem("stand", e);
    else if (tk === "device_cpu_utilization") neem("cpu", e);
    else if (tk === "device_memory_utilization") neem("geheugen", e);
    else if (tk === "device_sub_temperature") neem("temperatuur", e);
    else if (tk === "wan_latency") neem(/wan2_latency/.test(uid || id) ? "wan2" : "wan", e);
    else if (uid.startsWith("device_uptime-") || (!uid && id.startsWith("sensor.") && id.endsWith("_uptime"))) neem("uptime", e);
    else if (uid.startsWith("device_update-") || (!uid && id.startsWith("update."))) neem("update", e);
    else if (wanPoort != null && poort === wanPoort) {
      if (tk === "port_bandwidth_rx") neem("rx", e);
      else if (tk === "port_bandwidth_tx") neem("tx", e);
      else if (tk === "port_link_speed") neem("link", e);
    }
  }
  // Wat er wel is, telt niet als ontbrekend (een tweede temperatuur die uit staat).
  return { rollen, uit: uit.filter((u) => !(rollen[u.rol]?.length ?? rollen[u.rol])) };
}

/** De stand van UniFi (de opties van `device_state`), met een woord en een kleur. */
const STANDEN = {
  connected: { woord: nt("Verbonden"), tone: "good" },
  disconnected: { woord: nt("Niet verbonden"), tone: "bad" },
  heartbeat_missed: { woord: nt("Geen contact"), tone: "bad" },
  upgrading: { woord: nt("Wordt bijgewerkt"), tone: "warn" },
  provisioning: { woord: nt("Wordt ingesteld"), tone: "warn" },
  pending: { woord: nt("Wacht op adoptie"), tone: "warn" },
  adopting: { woord: nt("Wordt geadopteerd"), tone: "warn" },
};

const leeg = (s) => s == null || s === "" || s === "unknown" || s === "unavailable";

const fmt = (n, decimalen = 0) =>
  n.toLocaleString(locale(), { minimumFractionDigits: decimalen, maximumFractionDigits: decimalen });

/** Een getal: onder de 10 met een decimaal. */
const getalKort = (n) => fmt(n, n < 10 && n !== 0 ? 1 : 0);

/** Een snelheid: onder de 10 met een decimaal. */
const mbit = (n) => `${getalKort(n)} Mbit/s`;

/** De kleur van een vertraging naar internet. */
export function vertragingTone(ms) {
  if (ms == null) return null;
  if (ms < 50) return "good";
  if (ms < 150) return "warn";
  return "bad";
}

/** De kleur van een belasting in procenten. */
export const belastingTone = (pct) => (pct == null ? null : pct >= 90 ? "warn" : "good");

/** De kleur van een temperatuur in °C. */
export const temperatuurTone = (c) => (c == null ? null : c >= 90 ? "bad" : c >= 80 ? "warn" : "good");

/** Het gemiddelde van de metingen die er zijn, of null. */
function gemiddeld(states, ids) {
  const waarden = (ids ?? []).map((id) => getal(states?.[id]?.state)).filter((x) => x != null);
  return waarden.length ? waarden.reduce((a, b) => a + b, 0) / waarden.length : null;
}

/**
 * Alles wat het routerdeel toont.
 *
 * @param {object} states `hass.states`
 * @param {Record<string, string|string[]>} r de rollen uit `routerRollen`
 * @param {{nu?: number, abonnement?: number|null}} opties `abonnement` is de download van het
 *   modem in Mbit/s, om de snelheid van de WAN-poort mee te vergelijken
 */
export function routerStand(states, r, { nu = Date.now(), abonnement = null } = {}) {
  const st = (rol) => (r[rol] ? states?.[r[rol]] : undefined);
  const num = (rol) => getal(st(rol)?.state);

  const ruw = st("stand")?.state;
  const bekend = STANDEN[ruw];
  const stand = leeg(ruw) ? null : { soort: ruw, woord: bekend ? t(bekend.woord) : String(ruw), tone: bekend?.tone ?? "warn" };

  const sinds = Date.parse(st("uptime")?.state ?? "");
  const online = Number.isFinite(sinds) && sinds <= nu ? duurTekst((nu - sinds) / 3600000) : null;

  const wan = gemiddeld(states, r.wan);
  const wan2 = gemiddeld(states, r.wan2);
  const rx = num("rx");
  const tx = num("tx");
  const link = num("link");
  const cpu = num("cpu");
  const geheugen = num("geheugen");
  const temperatuur = num("temperatuur");

  const upd = st("update");
  const update = leeg(upd?.state)
    ? null
    : {
        beschikbaar: upd.state === "on",
        versie: upd.state === "on" ? upd.attributes?.latest_version ?? null : upd.attributes?.installed_version ?? null,
      };

  // De poort is trager dan het abonnement: dan haalt het huis nooit wat het betaalt.
  const trager = link != null && link > 0 && abonnement != null && abonnement > link;

  const bereikbaar = [stand, wan, rx, cpu].some((x) => x != null);
  const internet = stand?.soort === "connected" && wan != null;

  return {
    bereikbaar,
    stand,
    online,
    internet,
    wan: wan == null ? null : { waarde: `${fmt(Math.round(wan))} ms`, tone: vertragingTone(wan) },
    wan2: wan2 == null ? null : { waarde: `${fmt(Math.round(wan2))} ms`, tone: vertragingTone(wan2) },
    // Zonder eenheid: "↓ 37 · ↑ 0,5". De eenheid staat eronder, anders past het niet in een tegel.
    verkeer: rx == null && tx == null ? null : `↓ ${rx == null ? "–" : getalKort(rx)} · ↑ ${tx == null ? "–" : getalKort(tx)}`,
    link:
      link == null
        ? null
        : link === 0
          ? { waarde: t("Geen verbinding"), tone: "bad", trager: false }
          : { waarde: mbit(link), tone: trager ? "warn" : "good", trager },
    abonnement: abonnement == null ? null : mbit(abonnement),
    cpu: cpu == null ? null : { waarde: `${fmt(Math.round(cpu))}%`, tone: belastingTone(cpu) },
    geheugen: geheugen == null ? null : { waarde: `${fmt(Math.round(geheugen))}%`, tone: belastingTone(geheugen) },
    temperatuur: temperatuur == null ? null : { waarde: `${fmt(Math.round(temperatuur))} °C`, tone: temperatuurTone(temperatuur) },
    update,
  };
}
