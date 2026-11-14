import assert from "node:assert/strict";
import test from "node:test";
import { centsToDecimal, formatUnitPrice } from "../src/lib/money";

test("centsToDecimal formatta importi interi positivi, negativi e zero", () => {
  assert.equal(centsToDecimal(0), "0.00");
  assert.equal(centsToDecimal(520), "5.20");
  assert.equal(centsToDecimal(-1205), "-12.05");
});

test("centsToDecimal arrotonda sub-centesimi senza corrompere la stringa decimale", () => {
  assert.equal(centsToDecimal(520.2), "5.20");
  assert.equal(centsToDecimal(505.2), "5.05");
  assert.equal(centsToDecimal(520.6), "5.21");
  assert.equal(centsToDecimal(-505.6), "-5.06");
});

test("centsToDecimal rifiuta valori non finiti", () => {
  assert.throws(() => centsToDecimal(Number.NaN), RangeError);
  assert.throws(() => centsToDecimal(Number.POSITIVE_INFINITY), RangeError);
});

test("formatUnitPrice espone il prezzo millesimale senza arrotondare i decimi di centesimo", () => {
  assert.equal(formatUnitPrice(520.2), "5,202\u00a0€");
});
