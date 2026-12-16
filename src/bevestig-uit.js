/**
 * Een vraag alleen bij UITZETTEN: `bevestig_uit` op een regel van de
 * entiteitenkaart (sinds 0.166.0).
 *
 * De eigenaar, 16 december 2026, over de regel die de pushmeldingen van de
 * camera's aan en uit zet: "net als een garagedeur ofzo van lovelace van weet
 * je zeker dat je meldingen wilt uitschakelen?". Twee huisgenoten zetten ze in
 * twee dagen per ongeluk uit, de een met het schuifje en de ander met een tik.
 *
 * `confirmation` van Home Assistant zelf vraagt bij aan EN bij uit, en hij
 * zit op een actie: het schuifje heeft geen actie en vroeg dus nooit iets.
 * Daarom een sleutel op de REGEL, die het schuifje en elke tik met de actie
 * `toggle` op dezelfde entiteit ophoudt, maar alleen als die aan staat.
 * Aanzetten gaat meteen.
 *
 * De vorm: `bevestig_uit: true` (een vraag met de naam erin), of een object
 * met `title`, `text`, `confirmText` en `dismissText`, zoals de vraag van
 * `vraag.js` ze kent. Wat leeg blijft, krijgt de standaard.
 */

import { t } from "./taal.js";

/**
 * De vraag voor deze regel, of null als er niets gevraagd hoeft te worden.
 *
 * @param {object} item de regel uit de config
 * @param {string} naam de naam zoals hij op de kaart staat
 * @returns {{title: string, text: string, confirmText: string, dismissText?: string}|null}
 */
export function uitVraag(item, naam) {
  const b = item?.bevestig_uit;
  if (!b) return null;
  const eigen = typeof b === "object" ? b : {};
  const tekst = (v) => (typeof v === "string" && v.trim() ? v : undefined);
  return {
    title: tekst(eigen.title) ?? t("{naam} uitzetten?", { naam }),
    text: tekst(eigen.text) ?? t("Weet je zeker dat je {naam} wilt uitzetten?", { naam }),
    confirmText: tekst(eigen.confirmText) ?? t("Uitzetten"),
    ...(tekst(eigen.dismissText) ? { dismissText: eigen.dismissText } : {}),
  };
}

/**
 * De actie zoals hij moet draaien. Is het een `toggle` op de entiteit van
 * deze regel, staat die aan en heeft de regel `bevestig_uit`, dan krijgt hij
 * de vraag als `confirmation` mee. Een eigen `confirmation` op de actie gaat
 * voor: dan heeft iemand al bewust iets ingesteld.
 *
 * @param {object} item
 * @param {object|undefined} actie
 * @param {boolean} aan staat de entiteit van de regel nu aan
 * @param {string} naam
 */
export function metUitVraag(item, actie, aan, naam) {
  if (!actie || actie.action !== "toggle" || actie.confirmation || !aan) return actie;
  const doel = actie.entity || item?.entity;
  if (!doel || doel !== item?.entity) return actie;
  const vraag = uitVraag(item, naam);
  return vraag ? { ...actie, confirmation: vraag } : actie;
}
