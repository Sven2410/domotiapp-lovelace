/**
 * Home Assistant Cast op een scherm met aanraking (sinds 0.154.0): tikken weer mogelijk, en melden als het dashboard weggaat.
 *
 * Op een Nest Hub legt de ontvanger van Cast een eigen laag `touch-controls` over de pagina. Een tik landt daarop en komt nooit
 * bij een kaart; scrollen gaat er wel doorheen. Zie `cast-logica.js` voor de meting. De beheersessie vroeg het in de module
 * zelf te doen, niet in een kaart: dan is elk dashboard op een Hub bedienbaar zodra de bundel er is.
 *
 * Wat dit doet, en alleen in een ontvanger van Cast (`CrKey/` in de user agent):
 * - elke `touch-controls` gaat op `display: none` en `pointer-events: none`, ook in open shadow roots. Meteen, bij elke
 *   wijziging in de body, en elke 2 seconden, want de laag kan in een shadow root komen waar geen waarnemer bij kan;
 * - gaat de pagina weg of verborgen (`visibilitychange`, `pagehide`), of komt hij terug, dan gaat dat als event
 *   `domotiapp_cast` naar Home Assistant, via het commando `domotiapp_lovelace/cast` dat iedere gebruiker mag (de gebruiker
 *   van Cast is geen beheerder). Zo kan een automatisering het dashboard terugzetten;
 * - sinds 0.156.0: blijft de pagina na wegvegen 10 seconden verborgen, dan stopt de bundel de app van Cast zelf (eerst
 *   `stand: gestopt`). Op de Hub leefde de app anders verborgen door, en kwam een nieuwe show niet naar voren. Zie
 *   `moetStoppen` in cast-logica.js voor waarom alleen na eerst zichtbaar.
 *
 * Op elk ander scherm doet dit bestand niets.
 */

import { LAAG, STOP_NA_MS, isCastOntvanger, moetStoppen, standBij } from "./cast-logica.js";
import { zoekDiep } from "./cards/tikproef-logica.js";

const ZOEK_MS = 2000;

/** Wat er verborgen is, voor de tikproef. */
export const castStand = { actief: false, verborgen: 0, gestopt: false };

function verberg() {
  for (const laag of zoekDiep(document.documentElement, LAAG)) {
    if (laag.dataset?.domotiappVerborgen) continue;
    laag.style.setProperty("display", "none", "important");
    laag.style.setProperty("pointer-events", "none", "important");
    if (laag.dataset) laag.dataset.domotiappVerborgen = "1";
    castStand.verborgen += 1;
  }
}

/** De `hass` van de ontvanger (`hc-main`), of die van de gewone frontend. */
const hassNu = () => document.querySelector("hc-main")?.hass ?? document.querySelector("home-assistant")?.hass;

function stuur(stand) {
  return (
    hassNu()
      ?.connection?.sendMessagePromise({ type: "domotiapp_lovelace/cast", stand, pad: String(location.pathname).slice(0, 200) })
      .catch(() => {
        // Een integratie van vóór 0.154.0 (of 0.156.0 voor gestopt), of de verbinding is al weg: niets aan te doen.
      }) ?? Promise.resolve()
  );
}

let wasZichtbaar = false;
let verborgenSinds = null;
let stopTimer = null;

/** De app van Cast stoppen: de ontvanger van Home Assistant draait op het framework van Cast; anders het venster dicht. */
function stopApp() {
  const ctx = window.cast?.framework?.CastReceiverContext?.getInstance?.();
  if (typeof ctx?.stop === "function") ctx.stop();
  else window.close();
}

function kijkZichtbaarheid() {
  if (document.visibilityState === "visible") {
    wasZichtbaar = true;
    verborgenSinds = null;
    clearTimeout(stopTimer);
    return;
  }
  if (verborgenSinds == null) verborgenSinds = Date.now();
  clearTimeout(stopTimer);
  if (!wasZichtbaar) return;
  stopTimer = setTimeout(() => {
    if (!moetStoppen({ wasZichtbaar, verborgenSinds, nu: Date.now(), zichtbaarheid: document.visibilityState })) return;
    castStand.gestopt = true;
    // Eerst melden, dan stoppen; wacht er hooguit een tel op.
    Promise.race([stuur("gestopt"), new Promise((r) => setTimeout(r, 1000))]).then(stopApp);
  }, STOP_NA_MS + 50);
}

function meld(e) {
  if (e.type === "visibilitychange") kijkZichtbaarheid();
  const stand = standBij(e.type, document.visibilityState);
  if (stand) stuur(stand);
}

function start() {
  castStand.actief = true;
  wasZichtbaar = document.visibilityState === "visible";
  verberg();
  const kijk = () => {
    if (!document.body) return;
    new MutationObserver(verberg).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) kijk();
  else document.addEventListener("DOMContentLoaded", kijk, { once: true });
  setInterval(verberg, ZOEK_MS);
  document.addEventListener("visibilitychange", meld, true);
  window.addEventListener("pagehide", meld, true);
}

if (typeof navigator !== "undefined" && typeof document !== "undefined" && isCastOntvanger(navigator.userAgent)) start();
