/**
 * `bevestig_uit` op de entiteitenkaart: alleen een vraag bij UITZETTEN.
 * NIEUW GEDRAG (sinds 0.166.0; `src/bevestig-uit.js` bestond niet).
 *
 * De eigenaar wilde voor de regel die de pushmeldingen van de camera's
 * schakelt een vraag zoals bij een garagedeur, maar alleen bij uit.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { metUitVraag, uitVraag } from "../../src/bevestig-uit.js";

const item = { entity: "input_boolean.oprit_meldingen", bevestig_uit: true };
const toggle = { action: "toggle" };

test("zonder bevestig_uit geen vraag", () => {
  assert.equal(uitVraag({ entity: "switch.x" }, "X"), null);
  assert.equal(metUitVraag({ entity: "switch.x" }, toggle, true, "X"), toggle);
});

test("true geeft een vraag met de naam erin", () => {
  const v = uitVraag(item, "Oprit meldingen");
  assert.match(v.title, /Oprit meldingen/);
  assert.match(v.text, /Oprit meldingen/);
  assert.equal(v.confirmText, "Uitzetten");
  assert.equal("dismissText" in v, false);
});

test("een eigen tekst gaat voor, een lege valt terug op de standaard", () => {
  const v = uitVraag(
    { ...item, bevestig_uit: { title: "Meldingen uit?", text: "", dismissText: "Laat aan" } },
    "Oprit meldingen"
  );
  assert.equal(v.title, "Meldingen uit?");
  assert.match(v.text, /Oprit meldingen/);
  assert.equal(v.dismissText, "Laat aan");
});

test("een toggle die UITzet krijgt de vraag mee", () => {
  const a = metUitVraag(item, toggle, true, "Oprit meldingen");
  assert.equal(a.action, "toggle");
  assert.match(a.confirmation.title, /Oprit meldingen/);
  assert.equal(toggle.confirmation, undefined, "de config zelf blijft onaangeroerd");
});

test("aanzetten gaat meteen", () => {
  assert.equal(metUitVraag(item, toggle, false, "Oprit meldingen"), toggle);
});

test("alleen een toggle op de eigen entiteit", () => {
  for (const a of [
    { action: "more-info" },
    { action: "navigate", navigation_path: "#x" },
    { action: "toggle", entity: "light.ander" },
    undefined,
  ]) {
    assert.equal(metUitVraag(item, a, true, "X"), a);
  }
  const zelfde = { action: "toggle", entity: item.entity };
  assert.ok(metUitVraag(item, zelfde, true, "X").confirmation);
});

test("een eigen confirmation op de actie gaat voor", () => {
  const eigen = { action: "toggle", confirmation: { text: "Echt?" } };
  assert.equal(metUitVraag(item, eigen, true, "X"), eigen);
});

// REGRESSIEWACHT (valkuil 23): wat de editor wegschrijft, moet hij ook weer
// inlezen. `naarRijen` en `uitgekleed` geven onbekende sleutels van een regel
// door, dus ook `bevestig_uit`, als vinkje en als eigen vraag.
test("de editor houdt bevestig_uit vast", async () => {
  const { naarRijen, uitgekleed } = await import("../../src/editor/entities-rijen.js");
  const cfg = { rows: [{ columns: 1, entities: [
    { entity: "input_boolean.x", toggle: true, bevestig_uit: true },
    { entity: "input_boolean.y", bevestig_uit: { title: "Meldingen uit?" } },
  ] }] };
  const items = uitgekleed(naarRijen(cfg)).flatMap((r) => r.items);
  assert.equal(items[0].bevestig_uit, true);
  assert.deepEqual(items[1].bevestig_uit, { title: "Meldingen uit?" });
});
