import test from "node:test";
import assert from "node:assert/strict";
import { countWeek, suggestedWeek, weekIsAvailable, weeklyOptions } from "../app/weekly-combo.ts";

const row = (name, extra = {}) => ({ name, line: "FIT", weight: "350 g", category: "marmita", ...extra });
const proof = ["Frango com Purê de Batata Inglesa","Carne Acebolada com Legumes","Frango Empanado Assado com Arroz Integral","Patinho com Abóbora","Frango ao Molho de Mostarda com Batata"];
const catalog = proof.map((dish) => row(dish));
test("preenche de segunda a sexta com cinco itens do catálogo oficial", () => {
  assert.deepEqual(suggestedWeek([...catalog].reverse()), proof);
  assert.equal(weekIsAvailable(proof, catalog), true);
});
test("exclui premium, lançamento e qualquer item fora do Fit de 350 g", () => {
  assert.deepEqual(weeklyOptions([row("premium",{premiumSurcharge:8}),row("inválido",{premiumSurcharge:NaN}),row("lançamento",{comingSoon:true}),row("450",{weight:"450 g"}),row("não Fit",{line:"PERFORMANCE"})]), []);
});
test("só substitui por opção elegível ou conserva o montador normal", () => {
  assert.equal(suggestedWeek(catalog.slice(1)), null);
  const altered = [...catalog.slice(1), row("Outro prato")];
  assert.equal(suggestedWeek(altered).at(-1), "Outro prato");
  assert.equal(weekIsAvailable(proof, altered), false);
});
test("troca individual conserva cinco porções, mesmo se repetir prato", () => {
  const swapped = [proof[3], ...proof.slice(1)];
  const counts = countWeek(swapped);
  assert.equal(counts[proof[3]], 2);
  assert.equal(counts[proof[0]], undefined);
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), 5);
});

test("os quatro blocos abrem completos e mantêm a quantidade em trocas", () => {
  for (const count of [5, 10, 14, 20]) {
    const selection = suggestedWeek(catalog, count);
    assert.equal(selection.length, count);
    assert.equal(new Set(selection).size, 5);
    assert.equal(weekIsAvailable(selection, catalog, count), true);
    const revised = [...selection];
    revised[count - 1] = proof[0];
    assert.equal(Object.values(countWeek(revised)).reduce((x, y) => x + y, 0), count);
    assert.equal(weekIsAvailable(revised, catalog.filter((dish) => dish.name !== proof[0]), count), false);
    assert.equal(weekIsAvailable(revised.slice(1), catalog, count), false);
  }
  assert.equal(suggestedWeek(catalog, 7), null);
});

test("nos combos maiores, usa a variedade disponível antes de repetir", () => {
  const extended = [...catalog, row("Outro A"), row("Outro B")];
  const week = suggestedWeek(extended, 14);
  assert.equal(new Set(week.slice(0, 7)).size, 7);
  assert.deepEqual(week.slice(0, 7), week.slice(7));
});
