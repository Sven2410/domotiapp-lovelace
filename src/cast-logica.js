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
 * Hoe lang de pagina zichtbaar moet zijn geweest voordat verbergen de app stopt (sinds 0.157.0).
 *
 * 0.156.0 stopte na 10 seconden verborgen, met een timer. Op de Nest Hub liep die nooit af (12 december 2026, 00:15): de
 * Hub bevriest of smoort de timers van een verborgen pagina. Daarom stopt de bundel nu METEEN, in de handler van
 * `visibilitychange` of `freeze`, waar de code nog draait. Een pagina die verborgen begint of net zichtbaar werd, stopt
 * niet: anders zet een automatisering hem terug, begint hij verborgen, en stopt hij weer, zonder eind.
 */
export const ZICHTBAAR_MIN_MS = 5000;

/** Moet de app nu stoppen? Alleen als de pagina verborgen is en daarvoor minstens `ZICHTBAAR_MIN_MS` zichtbaar was. */
export function moetStoppen({ zichtbaarSinds, nu, zichtbaarheid }) {
  if (zichtbaarheid !== "hidden" || zichtbaarSinds == null) return false;
  return nu - zichtbaarSinds >= ZICHTBAAR_MIN_MS;
}

/** De stand bij een event van de pagina, of null als het er niet een is. */
export function standBij(soort, zichtbaarheid) {
  if (soort === "pagehide") return "weg";
  if (soort === "visibilitychange") return zichtbaarheid === "hidden" ? "verborgen" : "zichtbaar";
  return null;
}
