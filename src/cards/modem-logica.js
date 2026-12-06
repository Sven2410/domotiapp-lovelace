/**
 * Wat de modemkaart zegt, los van hoe hij eruitziet.
 *
 * Gevraagd op 6 december 2026, via de beheersessie: een kaart voor de belangrijke
 * entiteiten van het kabelmodem, met een afbeelding van het modem erbij. Eerst de
 * integratie `ziggo_modem` (een Sagemcom SmartWifi-modem, DOCSIS 3.1), versie 1.8.1.
 *
 * DE ROLLEN VIND JE OP DE SLEUTEL VAN DE INTEGRATIE, NIET OP DE NAAM
 *
 * De integratie zet geen `translation_key` in het register: de naam komt uit haar eigen
 * vertaling, in de taal die bij de integratie is gekozen. `sensor.ziggo_modem_signaalkwaliteit`
 * heet in het Engels `sensor.ziggo_modem_signal_quality`. Wat vast is, is de `unique_id`:
 * `<config_entry_id>_<sleutel>`, zoals `..._signal_quality`. Die staat niet in `hass.entities`,
 * wel in `config/entity_registry/list` (geen beheerder nodig). Dus: daarop, en alleen als dat
 * niet lukt op het einde van de entity_id, in beide talen.
 *
 * DE TOESTAND IS TEKST IN DE TAAL VAN DE INTEGRATIE
 *
 * "Matig" of "Moderate", "Licht wisselend" of "Slightly unstable". De kaart beslist daar
 * niet op (valkuil 67). Ze rekent met de ATTRIBUTEN van de signaalkwaliteit (`score`, de
 * gemiddelden, de fouten per uur en de grenzen), met dezelfde regels als de integratie in
 * `sensor.py`: kwaliteit, lijnstabiliteit en de vermoedelijke oorzaak. De uitleg van de
 * integratie zelf (`reden`/`advies`, of `reason`/`advice` in het Engels) staat er alleen
 * als die in de taal van de kaart is; de naam van het attribuut zegt welke taal het is.
 *
 * Geen DOM: dit hoort in een gewone Node-test.
 */

import { locale, nt, t, taal, tc, tn } from "../taal.js";
import { productAfbeelding } from "./productfoto.js";

/**
 * Merk en type, met hun foto (zie de kop van `productfoto.js`). De foto van het Ziggo-modem
 * kwam van de eigenaar, met zijn ja op het fotorecht (6 december 2026). De integratie zet
 * "SmartWifi modem (DOCSIS 3.1)" als model als het modem zelf geen naam geeft; wat tussen
 * haakjes staat telt niet mee.
 */
export const MODEMS = {
  ziggo: {
    label: "Ziggo",
    fabrikant: "sagemcom",
    modellen: {
      smartwifi: {
        label: "SmartWifi-modem (Sagemcom)",
        pad: "modems/ziggo-smartwifi-modem.webp",
        codes: ["SmartWifi modem"],
      },
    },
  },
};

export const modemAfbeelding = (config, apparaat, lijst = MODEMS) => productAfbeelding(config, apparaat, lijst);

/** Het domein van de integratie, zoals in `hass.entities[id].platform`. */
export const MODEM_PLATFORM = "ziggo_modem";

/**
 * Elke sleutel van de integratie, met het einde van de entity_id in het Nederlands en het
 * Engels (uit `i18n.py` van 1.8.1, door Home Assistant tot een slug gemaakt).
 */
export const SLEUTELS = {
  internet_access: ["internettoegang", "internet_access"],
  internet_outage: ["internet_storing", "internet_outage"],
  cable_issue: ["kabelprobleem", "cable_issue"],
  upstream_timeouts: ["upstream_timeouts_aanwezig", "upstream_timeouts_present"],
  status: ["modem_status"],
  uptime: ["uptime"],
  signal_quality: ["signaalkwaliteit", "signal_quality"],
  ds_snr: ["downstream_snr"],
  ds_power: ["downstream_power"],
  us_power: ["upstream_power"],
  ds_locked: ["downstream_gelocked", "downstream_locked"],
  ds_channels: ["downstream_kanalen", "downstream_channels"],
  us_channels: ["upstream_kanalen", "upstream_channels"],
  ds_rate: ["download_profiel", "download_profile"],
  us_rate: ["upload_profiel", "upload_profile"],
  ds_uncorrected_ofdm: ["ds_errors_ofdm"],
  ds_uncorrected_scqam: ["ds_errors_sc_qam"],
  us_t3: ["upstream_t3_timeouts"],
  connection_interruptions: ["verbindingsonderbrekingen", "connection_interruptions"],
  failed_updates: ["mislukte_updates", "failed_updates"],
  api_status: ["api_status"],
  last_successful_update: ["laatste_succesvolle_update", "last_successful_update"],
  last_modem_restart: ["laatste_modemherstart", "last_modem_restart"],
  reboot: ["modem_herstarten", "restart_modem", "reboot_modem"],
};

/** De grenzen van de integratie als ze er niet bij staan (`const.py`). */
export const STANDAARD_GRENZEN = {
  downstream_power_min: -10,
  downstream_power_max: 10,
  downstream_snr_min: 34,
  upstream_power_max: 52,
};

const leeg = (s) => s == null || s === "" || s === "unknown" || s === "unavailable";

/** Een getal, of null. `Number(null)` is 0, en dat is geen meting. */
export function getal(ruw) {
  if (leeg(ruw)) return null;
  const n = Number(ruw);
  return Number.isFinite(n) ? n : null;
}

/**
 * De apparaten van de integratie, in de volgorde van `hass.entities`.
 *
 * @returns {string[]} device_id's
 */
export function modemApparaten(entities) {
  const uit = [];
  for (const e of Object.values(entities ?? {})) {
    if (e?.platform === MODEM_PLATFORM && e.device_id && !uit.includes(e.device_id)) uit.push(e.device_id);
  }
  return uit;
}

/**
 * Welke entiteit welke rol heeft, voor één apparaat.
 *
 * @param {object} entities `hass.entities`
 * @param {string} apparaat device_id
 * @param {Map<string, string>|null} uniek entity_id -> unique_id uit `config/entity_registry/list`
 * @returns {Record<string, string>} sleutel -> entity_id
 */
export function modemRollen(entities, apparaat, uniek) {
  const rollen = {};
  if (!apparaat) return rollen;
  const ids = Object.values(entities ?? {})
    .filter((e) => e?.platform === MODEM_PLATFORM && e.device_id === apparaat)
    .map((e) => e.entity_id);
  // Eerst op de unique_id: die eindigt op precies "_<sleutel>". `_status` is ook het einde
  // van `_api_status`, dus het stuk ervoor moet bij alle entiteiten van het apparaat gelijk
  // zijn (de config entry).
  if (uniek?.size) {
    const delen = ids.map((id) => [id, uniek.get(id)]).filter(([, u]) => u);
    for (const sleutel of Object.keys(SLEUTELS)) {
      const kandidaten = delen.filter(([, u]) => u.endsWith(`_${sleutel}`));
      const voorvoegsels = new Set(delen.map(([, u]) => u.slice(0, u.indexOf("_"))));
      const juist = kandidaten.find(([, u]) => voorvoegsels.has(u.slice(0, u.length - sleutel.length - 1)));
      if (juist) rollen[sleutel] = juist[0];
    }
  }
  // Wat dan nog ontbreekt: op het einde van de entity_id. Het langste einde eerst, zodat
  // `_status` niet `_api_status` pakt.
  const bezet = new Set(Object.values(rollen));
  const paren = Object.entries(SLEUTELS)
    .flatMap(([sleutel, eindes]) => eindes.map((einde) => [sleutel, einde]))
    .sort((a, b) => b[1].length - a[1].length);
  for (const [sleutel, einde] of paren) {
    if (rollen[sleutel]) continue;
    const id = ids.find((x) => !bezet.has(x) && x.split(".")[1]?.endsWith(`_${einde}`));
    if (id) {
      rollen[sleutel] = id;
      bezet.add(id);
    }
  }
  return rollen;
}

/** Goed, matig of slecht, zoals de integratie het telt (`evaluate_signal_quality`). */
export function kwaliteitUitScore(score) {
  if (score == null) return null;
  if (score >= 80) return { soort: "goed", woord: t("Goed"), tone: "good" };
  if (score >= 50) return { soort: "matig", woord: t("Matig"), tone: "warn" };
  return { soort: "slecht", woord: t("Slecht"), tone: "bad" };
}

/** Stabiel, licht wisselend of instabiel (`evaluate_line_stability`). */
export function lijnUit(score, t3PerUur, ofdmPerUur) {
  if (score == null) return null;
  if (score >= 80 && (t3PerUur ?? 0) === 0 && (ofdmPerUur ?? 0) < 100) return { soort: "stabiel", woord: t("Stabiel"), tone: "good" };
  if (score >= 50) return { soort: "wisselend", woord: t("Licht wisselend"), tone: "warn" };
  return { soort: "instabiel", woord: t("Instabiel"), tone: "bad" };
}

/**
 * De vermoedelijke oorzaak, in dezelfde volgorde als `classify_connection_issue`. Null als
 * er geen duidelijke is. "provider" is de internetstoring: het modem mag niet op het net.
 */
export function oorzaakUit(m, grenzen, storing) {
  if (storing) return "provider";
  if (m.totaal && m.gelocked != null && m.gelocked < m.totaal) return "kanaal";
  if (m.usPower != null && m.usPower > grenzen.upstream_power_max) return "coax";
  if ((m.t3PerUur ?? 0) > 10) return "coax";
  if (m.snr != null && m.snr < grenzen.downstream_snr_min) return "ruis";
  if ((m.ofdmPerUur ?? 0) > 5000) return "ruis";
  if (m.dsPower != null && (m.dsPower < grenzen.downstream_power_min || m.dsPower > grenzen.downstream_power_max)) return "coax";
  if ((m.scqamPerUur ?? 0) > 100) return "coax";
  return null;
}

export const OORZAKEN = {
  provider: nt("Mogelijk een storing bij de provider"),
  kanaal: nt("Mogelijk een probleem met een kanaal"),
  coax: nt("Mogelijk een probleem met de kabel"),
  ruis: nt("Mogelijk storing of ruis op de kabel"),
};

/** De redenen van het kabelprobleem (`reason_codes`, in elke taal dezelfde). */
export const KABELREDENEN = {
  downstream_channels_unlocked: nt("Niet alle downstreamkanalen zijn vergrendeld"),
  downstream_snr_low: nt("Downstream SNR is te laag"),
  downstream_power_out_of_range: nt("Downstream vermogen buiten bereik"),
  upstream_power_high: nt("Upstream vermogen is te hoog"),
  t4_timeouts_detected: nt("T4-timeouts gezien"),
  ofdm_error_rate_high: nt("Veel OFDM-fouten per uur"),
  t3_timeout_rate_high: nt("Veel T3-timeouts per uur"),
};

/** De kleur van de SNR: onder de grens slecht, tot 6 dB erboven let op. */
export function snrTone(snr, grenzen) {
  if (snr == null) return null;
  if (snr < grenzen.downstream_snr_min) return "bad";
  if (snr < grenzen.downstream_snr_min + 6) return "warn";
  return "good";
}

/** De kleur van het downstream vermogen: buiten het bereik slecht, vlak bij de rand let op. */
export function dsPowerTone(p, grenzen) {
  if (p == null) return null;
  const { downstream_power_min: min, downstream_power_max: max } = grenzen;
  if (p < min || p > max) return "bad";
  const marge = Math.min(2, (max - min) * 0.2);
  if (p < min + marge || p > max - marge) return "warn";
  return "good";
}

/** De kleur van het upstream vermogen: boven het maximum slecht, tot 4 eronder let op. */
export function usPowerTone(p, grenzen) {
  if (p == null) return null;
  if (p > grenzen.upstream_power_max) return "bad";
  if (p > grenzen.upstream_power_max - 4) return "warn";
  return "good";
}

const fmt = (n, decimalen = 0) =>
  n.toLocaleString(locale(), { minimumFractionDigits: decimalen, maximumFractionDigits: decimalen });

/** Eén decimaal, behalve bij een heel getal: "34", "0,5", "44,3". */
const fmtKort = (n) => fmt(n, Number.isInteger(n) ? 0 : 1);

/** Hoe lang het modem aan staat, uit uren: "5 dagen 21 uur", "3 uur 12 min", "8 min". */
export function duurTekst(uren) {
  if (uren == null || !(uren >= 0)) return null;
  const minuten = Math.floor(uren * 60);
  const d = Math.floor(minuten / 1440);
  const u = Math.floor((minuten % 1440) / 60);
  const m = minuten % 60;
  // "{n} uur" is in het Engels "{n} hours"; één uur heeft een eigen sleutel.
  const uur = (n) => (n === 1 ? tc("een", "{n} uur", { n }) : t("{n} uur", { n }));
  if (d > 0) return `${tn(d, "{n} dag", "{n} dagen")}${u ? ` ${uur(u)}` : ""}`;
  if (u > 0) return `${uur(u)}${m ? ` ${t("{n} min", { n: m })}` : ""}`;
  return t("{n} min", { n: m });
}

/** Een aantal met punten: "269.217". */
export const aantal = (n) => (n == null ? null : fmt(n));

/**
 * Alles wat de kaart toont, uit de toestanden.
 *
 * @param {object} states `hass.states`
 * @param {Record<string, string>} r de rollen uit `modemRollen`
 */
export function modemStand(states, r) {
  const st = (rol) => (r[rol] ? states?.[r[rol]] : undefined);
  const aan = (rol) => {
    const s = st(rol)?.state;
    return s === "on" ? true : s === "off" ? false : null;
  };
  const num = (rol) => getal(st(rol)?.state);

  const kw = st("signal_quality");
  const a = leeg(kw?.state) ? {} : kw?.attributes ?? {};
  const grenzen = { ...STANDAARD_GRENZEN };
  for (const [k, v] of Object.entries(a.signal_thresholds ?? {})) if (getal(v) != null && k in grenzen) grenzen[k] = getal(v);

  const score = getal(a.score);
  const m = {
    snr: num("ds_snr") ?? getal(a.downstream_snr_min),
    dsPower: num("ds_power") ?? getal(a.downstream_power_avg),
    usPower: num("us_power") ?? getal(a.upstream_power_avg),
    gelocked: num("ds_locked") ?? getal(a.downstream_locked),
    totaal: num("ds_channels") ?? getal(a.downstream_total),
    up: num("us_channels"),
    ofdmPerUur: getal(a.ofdm_uncorrected_errors_per_hour),
    scqamPerUur: getal(a.scqam_uncorrected_errors_per_hour),
    t3PerUur: getal(a.t3_timeouts_per_hour),
  };

  const internet = aan("internet_access");
  const storing = aan("internet_outage") === true;
  const kabel = st("cable_issue");
  const kabelprobleem = kabel?.state === "on";
  const kabelRedenen = kabelprobleem
    ? (kabel.attributes?.reason_codes ?? []).map((c) => (KABELREDENEN[c] ? t(KABELREDENEN[c]) : String(c)))
    : [];

  const kwaliteit = kwaliteitUitScore(score);
  const lijn = lijnUit(score, m.t3PerUur, m.ofdmPerUur);
  const oorzaak = score == null && !storing ? null : oorzaakUit(m, grenzen, storing);

  // De uitleg van de integratie zelf, alleen in de taal van de kaart.
  const nl = taal() !== "en";
  const reden = nl ? a.reden : a.reason;
  const advies = nl ? a.advies : a.advice;
  const toonUitleg = score != null && score < 80;

  const bereikbaar = [internet, score, num("ds_snr")].some((x) => x != null) || !leeg(st("status")?.state);

  // De kop: eerst of er internet is.
  let kop;
  let kopTone;
  if (!bereikbaar) {
    kop = t("Niet bereikbaar");
    kopTone = "neutral";
  } else if (storing) {
    kop = t("Internetstoring");
    kopTone = "bad";
  } else if (internet === false) {
    kop = t("Geen internet");
    kopTone = "bad";
  } else if (internet === true) {
    kop = kabelprobleem ? t("Internet werkt, kabel let op") : t("Internet werkt");
    kopTone = kabelprobleem ? "warn" : kwaliteit?.tone === "bad" ? "warn" : "good";
  } else {
    kop = kwaliteit ? t("Signaal {woord}", { woord: kwaliteit.woord.toLowerCase() }) : t("Modem");
    kopTone = kwaliteit?.tone ?? "neutral";
  }

  const docsis = st("status")?.attributes?.docsis_version;
  const dsRate = num("ds_rate");
  const usRate = num("us_rate");

  return {
    bereikbaar,
    kop,
    kopTone,
    internet,
    storing,
    online: duurTekst(getal(a.uptime_hours)),
    docsis: typeof docsis === "string" && /^[0-9.]+$/.test(docsis) ? docsis : null,
    score,
    kwaliteit,
    lijn,
    oorzaak,
    oorzaakTekst: oorzaak ? t(OORZAKEN[oorzaak]) : null,
    kabelprobleem,
    kabelRedenen,
    reden: toonUitleg && typeof reden === "string" && reden.trim() ? reden.trim() : null,
    advies: toonUitleg && typeof advies === "string" && advies.trim() ? advies.trim() : null,
    download: dsRate == null ? null : `${fmt(dsRate)} Mbit/s`,
    upload: usRate == null ? null : `${fmt(usRate)} Mbit/s`,
    snr: m.snr == null ? null : { waarde: `${fmtKort(m.snr)} dB`, tone: snrTone(m.snr, grenzen) },
    dsPower: m.dsPower == null ? null : { waarde: `${fmtKort(m.dsPower)} dBmV`, tone: dsPowerTone(m.dsPower, grenzen) },
    usPower: m.usPower == null ? null : { waarde: `${fmtKort(m.usPower)} dBmV`, tone: usPowerTone(m.usPower, grenzen) },
    kanalen:
      m.totaal == null
        ? null
        : {
            waarde: `${fmt(m.gelocked ?? 0)}/${fmt(m.totaal)}`,
            up: m.up,
            tone: m.gelocked != null && m.gelocked < m.totaal ? "bad" : "good",
          },
    grenzen,
    fouten: {
      ofdm: { totaal: num("ds_uncorrected_ofdm") ?? getal(a.ofdm_uncorrected_errors_total), perUur: m.ofdmPerUur },
      scqam: { totaal: num("ds_uncorrected_scqam") ?? getal(a.scqam_uncorrected_errors_total), perUur: m.scqamPerUur },
      t3: { totaal: num("us_t3") ?? getal(a.t3_timeouts_total), perUur: m.t3PerUur },
      onderbrekingen: num("connection_interruptions"),
      mislukt: num("failed_updates"),
    },
    laatsteUpdate: leeg(st("last_successful_update")?.state) ? null : st("last_successful_update").state,
    laatsteHerstart: leeg(st("last_modem_restart")?.state) ? null : st("last_modem_restart").state,
    api: leeg(st("api_status")?.state) ? null : st("api_status").state,
  };
}

/** De download van het abonnement in Mbit/s, of null: om de WAN-poort van de router naast te leggen. */
export const modemAbonnement = (states, r) => (r?.ds_rate ? getal(states?.[r.ds_rate]?.state) : null);
