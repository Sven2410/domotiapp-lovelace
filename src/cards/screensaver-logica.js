/**
 * De screensaver (sinds 0.158.0): wanneer hij komt, hoe donker, en wat erop staat. Zie `screensaver-card.js`.
 *
 * De eigenaar, 11 en 12 december 2026, via de beheersessie: "door lovelace een eigen screen saver laten maken", "lovelace moet
 * dan een grote klok tonen", en daarna "maak de screensaver met grote klok nu ook". Voor de Nest Hub in de slaapkamer
 * (1024 × 600, Home Assistant Cast), maar hij werkt op elk scherm.
 *
 * Geen DOM: dit hoort in een gewone Node-test.
 */

import { locale } from "../taal.js";

export const WACHT_STANDAARD = 60;
export const WACHT_MIN = 10;
export const WACHT_MAX = 3600;
export const HELDER_STANDAARD = 80;
export const NACHT_HELDER_STANDAARD = 35;
/**
 * De laagste helderheid (sinds 0.169.0 1%, was 5%). De eigenaar, 16 december 2026, over de Nest Hub in de slaapkamer: "ik
 * vind de helderheid te licht nog". De achtergrond is zwart; dit is hoe fel de klok erop staat.
 */
export const HELDER_MIN = 1;

const klem = (n, min, max, standaard) => {
  const x = Number(n);
  return Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : standaard;
};

/** Na hoeveel milliseconden zonder aanraking hij komt. */
export const wachtMs = (c) => klem(c?.wacht, WACHT_MIN, WACHT_MAX, WACHT_STANDAARD) * 1000;

/** "22:00" naar minuten na middernacht, of null. */
export function minuten(tekst) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(tekst ?? "").trim());
  if (!m) return null;
  const u = Number(m[1]);
  const mi = Number(m[2]);
  return u < 24 && mi < 60 ? u * 60 + mi : null;
}

/**
 * Is het nu nacht? Een entiteit gaat voor: aan (`on`, `true`) is nacht, of met `nacht_als: uit` juist uit (sinds 0.169.0).
 * Dat laatste is voor een lamp: de eigenaar wil de klok in het donker dimmer, en een lichtsensor in de kamer is er niet.
 * Met de lamp van de slaapkamer als `nacht_entiteit` is het nacht zodra die uit gaat, en dag zodra hij aan gaat. Anders het venster van `nacht_van` tot `nacht_tot`,
 * ook over middernacht heen ("22:00" tot "07:00"). Zonder allebei: nooit.
 *
 * @param {object} c de config
 * @param {Date} wand de tijd van Home Assistant als wandtijd (zie wandklok.js)
 * @param {string|undefined} entiteitStand de toestand van `nacht_entiteit`, als die er is
 */
export function isNacht(c, wand, entiteitStand) {
  if (c?.nacht_entiteit && entiteitStand != null && entiteitStand !== "unavailable" && entiteitStand !== "unknown") {
    const aan = entiteitStand === "on" || entiteitStand === "true";
    return c.nacht_als === "uit" ? !aan : aan;
  }
  const van = minuten(c?.nacht_van);
  const tot = minuten(c?.nacht_tot);
  if (van == null || tot == null || van === tot) return false;
  const nu = wand.getHours() * 60 + wand.getMinutes();
  return van < tot ? nu >= van && nu < tot : nu >= van || nu < tot;
}

/** De helderheid van wat er op het scherm staat, 0 tot 1. De achtergrond blijft zwart. */
export function helderheid(c, nacht) {
  return nacht
    ? klem(c?.nacht_helderheid, HELDER_MIN, 100, NACHT_HELDER_STANDAARD) / 100
    : klem(c?.helderheid, HELDER_MIN, 100, HELDER_STANDAARD) / 100;
}

/** De klok: "7:05", "23:59". Zonder voorloopnul op het uur; dat leest op afstand rustiger. */
export const klokTekst = (wand) => `${wand.getHours()}:${String(wand.getMinutes()).padStart(2, "0")}`;

/** De datum: "vrijdag 12 december". */
export const datumTekst = (wand) => wand.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });

/**
 * Een kleine verschuiving per minuut, tegen inbranden: een vaste rondgang van negen plekken, hooguit `stap` pixels opzij.
 * Elke minuut een andere plek; na negen minuten weer de eerste.
 */
export function verschuiving(minuutTeller, stap = 14) {
  const plekken = [
    [0, 0], [1, -1], [-1, 1], [1, 1], [-1, -1], [0, 1], [1, 0], [0, -1], [-1, 0],
  ];
  const [x, y] = plekken[((minuutTeller % plekken.length) + plekken.length) % plekken.length];
  return { x: x * stap, y: y * stap };
}

/** Milliseconden tot de volgende hele minuut, met een kleine marge. */
export const totVolgendeMinuut = (nuMs) => 60000 - (nuMs % 60000) + 50;
