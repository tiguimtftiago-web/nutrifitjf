import test from "node:test";
import assert from "node:assert/strict";
import { activeComboPrices } from "../supabase/functions/_shared/combo-prices.ts";

const fit = { name: "FIT", quantity: 5, price: "117.00" };
test("reflete o preço consultado, inclusive após reajuste", () => {
  assert.equal(activeComboPrices([fit]).FIT[5], 117);
  assert.equal(activeComboPrices([{ ...fit, price: "118.50" }]).FIT[5], 118.5);
  assert.equal(activeComboPrices([fit]).FIT[7], undefined);
});
test("um preço ambíguo fica indisponível apenas na combinação afetada", () => {
  const plan = { name: "PLANO FIT", quantity: 30, price: "688.50" };
  const rows = [fit, { ...fit, price: 106.9 }, fit, plan];
  for (const ordered of [rows, rows.toReversed()]) {
    const prices = activeComboPrices(ordered);
    assert.equal(prices.FIT[5], undefined);
    assert.equal(prices["PLANO FIT"][30], 688.5);
  }
});
test("ausência de catálogo ou preço inválido não produz oferta", () => {
  assert.equal(activeComboPrices([]).FIT, undefined);
  for (const price of [null, "invalido", 0, -1, Infinity]) {
    assert.equal(activeComboPrices([{ ...fit, price }]).FIT[5], undefined);
  }
});
