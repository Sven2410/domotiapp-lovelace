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
 *   van Cast is geen beheerder). Zo kan een automatisering het dashboard terugzetten.
 *
 * Op elk ander scherm doet dit bestand niets.
 */

import { LAAG, isCastOntvanger, standBij } from "./cast-logica.js";
import { zoekDiep } from "./cards/tikproef-logica.js";

const ZOEK_MS = 2000;

/** Wat er verborgen is, voor de tikproef. */
export const castStand = { actief: false, verborgen: 0 };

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

function meld(e) {
  const stand = standBij(e.type, document.visibilityState);
  if (!stand) return;
  const verbinding = hassNu()?.connection;
  verbinding
    ?.sendMessagePromise({ type: "domotiapp_lovelace/cast", stand, pad: String(location.pathname).slice(0, 200) })
    .catch(() => {
      // Een integratie van vóór 0.154.0, of de verbinding is al weg: niets aan te doen.
    });
}

function start() {
  castStand.actief = true;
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
