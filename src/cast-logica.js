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
export const STANDEN = ["zichtbaar", "verborgen", "weg", "gestopt"];

/**
 * Na hoeveel milliseconden aan een stuk verborgen de bundel de app van Cast zelf stopt (sinds 0.156.0).
 *
 * Gemeten door de beheersessie op de Nest Hub, 11 december 2026, 23:57: na wegvegen leeft de app verborgen door. Een
 * `cast.show_lovelace_view` (ook na `cast_herstel`) toont het dashboard dan in die verborgen pagina, en die komt niet meer
 * naar voren. Stopt de app zelf, dan is hij echt weg, en start de volgende show hem vers op de voorgrond.
 */
export const STOP_NA_MS = 10000;

/**
 * Moet de app nu stoppen? Alleen als de pagina EERST zichtbaar was en sinds `verborgenSinds` verborgen is. Een pagina die
 * verborgen begint (op de Hub gezien om 23:49 en 23:51) stopt niet: anders zet een automatisering hem terug, begint hij weer
 * verborgen, en stopt hij weer, zonder eind.
 */
export function moetStoppen({ wasZichtbaar, verborgenSinds, nu, zichtbaarheid }) {
  if (!wasZichtbaar || zichtbaarheid !== "hidden" || verborgenSinds == null) return false;
  return nu - verborgenSinds >= STOP_NA_MS;
}

/** De stand bij een event van de pagina, of null als het er niet een is. */
export function standBij(soort, zichtbaarheid) {
  if (soort === "pagehide") return "weg";
  if (soort === "visibilitychange") return zichtbaarheid === "hidden" ? "verborgen" : "zichtbaar";
  return null;
}
