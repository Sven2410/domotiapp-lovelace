/**
 * Alleen bedienen (sinds 0.159.0): een kaart zonder typen, zoeken, hernoemen en bewerken.
 *
 * De eigenaar, 12 december 2026, via de beheersessie, over de Nest Hub in de slaapkamer: "Lovelace moet voor elke kaart een
 * vinkje in de gui maken van dit is een nest dashboard of zo iets", "op de mediaplayer kaart moeten alle typvelden eruit",
 * "scene kaart potloodje moet weg", "het is puur een bediendashboard en niet een bedien- en bewerkdashboard". Op de Hub komt
 * het toetsenbord wel op, maar typen kan niet.
 *
 * Wat blijft: tikken, schuiven en kiezen uit een lijst. Wat weggaat: elk tekstveld, elk zoekveld, en wat alleen bewerkt
 * (potloden, "+ toevoegen", verwijderen).
 *
 * - `alleen_bedienen: true` (het vinkje in de editor): altijd.
 * - zonder vinkje: vanzelf op een Cast-scherm (`CrKey/` in de user agent), want typen kan daar toch niet;
 * - `alleen_bedienen: false` in de YAML: nooit, ook niet op Cast.
 *
 * Geen DOM: dit hoort in een gewone Node-test.
 */

import { isCastOntvanger } from "./cast-logica.js";
import { nt } from "./taal.js";

/** Staat deze kaart op alleen bedienen? */
export const alleenBedienen = (config, ua = globalThis.navigator?.userAgent) =>
  config?.alleen_bedienen === true || (config?.alleen_bedienen !== false && isCastOntvanger(ua));

/** Het veld in de editor, voor elke kaart die iets te typen of te bewerken heeft. */
export const BEDIENEN_VELD = { name: "alleen_bedienen", selector: { boolean: {} } };

export const BEDIENEN_LABEL = nt("Alleen bedienen (scherm zonder toetsenbord, zoals een Nest Hub)");
export const BEDIENEN_HELPER = nt(
  "Zonder typen, zoeken, hernoemen en bewerken: alleen tikken, schuiven en kiezen. Op een scherm met Home Assistant Cast staat dit vanzelf aan."
);
