/**
 * Waar een kaart in de pagina van Home Assistant hangt: omhoog door de boom, dwars door shadow roots.
 *
 * Eerst stond dit in de navigatiebalk; sinds 0.153.0 deelt de screensaver het, want die haalt zich op dezelfde manier uit
 * het raster.
 */

import { isBewerkTag } from "./cards/navbar-logica.js";


/** Eén stap omhoog, dwars door shadow roots heen. */
export const omhoog = (knoop) =>
  knoop.parentElement ?? (knoop.parentNode && knoop.parentNode.host) ?? null;

/**
 * Elke voorouder, van hier tot aan het document.
 *
 * Een eigen deep-query dóór shadow roots heen is hier expres vermeden -- die
 * heeft in dit project al twee keer ten onrechte "niets gevonden" opgeleverd
 * (zie CLAUDE.md, valkuil 10). Omhoog lopen is een andere beweging: er is maar
 * één weg, en elke stap is te controleren.
 */
export function* voorouders(start) {
  let knoop = omhoog(start);
  let stappen = 0;
  while (knoop && stappen++ < 40) {
    yield knoop;
    knoop = omhoog(knoop);
  }
}

/**
 * Staat deze kaart in een editor of in een voorbeeld?
 *
 * Op de tagnaam en niet op een eigenschap: Home Assistant hernoemt zijn
 * wrappers vaker dan het van vorm verandert, en elke wrapper die met bewerken
 * of voorbeeld te maken heeft heeft dat woord in zijn naam staan --
 * `hui-card-preview`, `hui-dialog-edit-card`, `hui-card-edit-mode`.
 */
export function inBewerker(el) {
  for (const v of voorouders(el)) {
    if (isBewerkTag(v.tagName ?? "")) return true;
  }
  return false;
}

/** Het vak dat Home Assistant aan deze kaart gaf, of null. */
export function vakVan(el) {
  for (const v of voorouders(el)) {
    if (v.tagName?.toLowerCase?.() === "hui-card") return v;
  }
  return null;
}

/**
 * De sectie waar deze kaart in staat, of null.
 *
 * `hui-section` draagt zijn eigen config, en daar staat in hoeveel kaarten
 * erin horen. Dat is het antwoord dat we nodig hebben en het is er zonder te
 * tellen: een eigen deep-query door shadow roots om kaarten te tellen heeft in
 * dit project al twee keer ten onrechte "nul" opgeleverd (valkuil 14).
 */
export function sectieVan(el) {
  for (const v of voorouders(el)) {
    if (v.tagName?.toLowerCase?.() === "hui-section") return v;
  }
  return null;
}

/**
 * Het VAK van een sectie in het raster van de view.
 *
 * Home Assistant zet de sectie in een `div.section`, en dat is het element dat
 * een kolom (of op een telefoon: een rij) van het raster inneemt. `hui-section`
 * zelf is daar een kind van en zegt niets over de plaatsing.
 */
export function sectieVakVan(sectie) {
  for (const v of voorouders(sectie)) {
    if (v.classList?.contains?.("section")) return v;
  }
  return null;
}

/** De view waar deze kaart in staat, zodat er onderaan ruimte bij kan. */
export function viewVan(el) {
  for (const v of voorouders(el)) {
    const tag = v.tagName?.toLowerCase?.() ?? "";
    if (tag === "hui-view" || tag.endsWith("-view")) return v;
  }
  return null;
}
