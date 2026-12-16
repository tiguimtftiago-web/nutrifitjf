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
