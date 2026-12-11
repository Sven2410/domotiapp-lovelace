/**
 * Home Assistant Cast op een scherm met aanraking, zoals een Nest Hub: de rekenkant (sinds 0.154.0). Zie `cast.js`.
 *
 * Gemeten op de Nest Hub (2e generatie) van de eigenaar met de tikproef (0.153.1), 11 december 2026:
 * - het start-event zei: `touch_controls: 1`, 1024 × 600, dpr 1, `cast: true`, en een user agent met `CrKey/1.56`;
 * - bij elke tik kwam de hele reeks binnen (pointerdown tot click), allemaal `echt`, maar allemaal met als doel
 *   `div.touch-layer < touch-controls`. De ontvanger van Cast legt die laag over de pagina, en een tik komt dus nooit bij
 *   een kaart, ook niet bij een kaart van Home Assistant zelf;
 * - een veeg gaat wel door: scrollen werkte al;
 * - bij het sluiten van de sessie kwamen `blur`, `visibilitychange` (hidden) en `pagehide`, allemaal echt.
 *
 * Geen DOM: dit hoort in een gewone Node-test.
 */

/** Draait deze pagina in een ontvanger van Cast? Alle Cast-toestellen zetten `CrKey/` in hun user agent. */
export const isCastOntvanger = (ua) => /\bCrKey\//.test(String(ua ?? ""));

/** De laag van de ontvanger die de tikken opvangt. */
export const LAAG = "touch-controls";

/** Wat de pagina doet, als `stand` in het event `domotiapp_cast`. */
export const STANDEN = ["zichtbaar", "verborgen", "weg", "gestopt", "start"];

/**
 * Na hoeveel milliseconden aan een stuk verborgen de bundel de app van Cast zelf stopt (sinds 0.156.0).
 *
 * Op de Nest Hub leeft de app na wegvegen anders verborgen door, en een `cast.show_lovelace_view` toont het dashboard dan in
 * die verborgen pagina. Gemeten op 12 december 2026, 00:22 en 00:25: verborgen, tien seconden later `gestopt`, en de
 * automatisering zette het dashboard zichtbaar terug. Tien seconden laat een korte onderbreking ("Hey Google") met rust.
 */
export const STOP_NA_MS = 10000;

/**
 * Hoe lang de pagina zichtbaar moet zijn geweest voordat verbergen tot stoppen leidt (sinds 0.157.0).
 *
 * Een pagina die verborgen begint of net zichtbaar werd, stopt niet: anders zet een automatisering hem terug, begint hij
 * verborgen, en stopt hij weer, zonder eind.
 */
export const ZICHTBAAR_MIN_MS = 5000;

/** Mag verbergen nu tot stoppen leiden? Alleen als de pagina daarvoor minstens `ZICHTBAAR_MIN_MS` zichtbaar was. */
export const magStoppen = ({ zichtbaarSinds, nu }) => zichtbaarSinds != null && nu - zichtbaarSinds >= ZICHTBAAR_MIN_MS;

/**
 * Wat te doen bij verbergen en bevriezen (sinds 0.157.0).
 *
 * - `timer`: na `STOP_NA_MS` stoppen als de pagina dan nog verborgen is (zoals 0.156.0);
 * - `meteen`: bij `freeze`, als verbergen mocht stoppen. Bevriest de Hub de pagina voordat de timer afloopt, dan loopt hij
 *   nooit af. Gezien op 12 december om 00:15, bij een pagina die vlak na een herstart van Home Assistant begon: na 80
 *   seconden nog geen `gestopt`. `freeze` komt nog vóór het bevriezen, en dan draait de code nog;
 * - `niets`.
 */
export function bijVerbergen({ soort, mag }) {
  if (!mag) return "niets";
  if (soort === "freeze") return "meteen";
  if (soort === "visibilitychange") return "timer";
  return "niets";
}

/** De stand bij een event van de pagina, of null als het er niet een is. */
export function standBij(soort, zichtbaarheid) {
  if (soort === "pagehide") return "weg";
  if (soort === "visibilitychange") return zichtbaarheid === "hidden" ? "verborgen" : "zichtbaar";
  return null;
}
