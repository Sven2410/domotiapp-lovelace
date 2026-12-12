/**
 * Alleen bedienen: het vinkje, en vanzelf op een Cast-scherm.
 *
 * NIEUW GEDRAG (0.159.0): bedienen.js bestond niet vóór deze ronde.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { BEDIENEN_VELD, alleenBedienen } from "../../src/bedienen.js";

const HUB = "Mozilla/5.0 (Fuchsia) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36 CrKey/1.56.500000";
const TELEFOON = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";

describe("alleen bedienen", () => {
  it("het vinkje: altijd", () => {
    assert.equal(alleenBedienen({ alleen_bedienen: true }, TELEFOON), true);
    assert.equal(alleenBedienen({ alleen_bedienen: true }, HUB), true);
  });
  it("zonder vinkje: alleen op een Cast-scherm", () => {
    assert.equal(alleenBedienen({}, HUB), true);
    assert.equal(alleenBedienen({}, TELEFOON), false);
    assert.equal(alleenBedienen(undefined, HUB), true);
  });
  it("false in de YAML: nooit, ook niet op Cast", () => {
    assert.equal(alleenBedienen({ alleen_bedienen: false }, HUB), false);
  });
  it("het veld in de editor", () => {
    assert.deepEqual(BEDIENEN_VELD, { name: "alleen_bedienen", selector: { boolean: {} } });
  });
});
