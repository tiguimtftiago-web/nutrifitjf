export const WEEK_DAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"] as const;

const WEEK_SUGGESTIONS = [
  "Frango com Purê de Batata Inglesa",
  "Carne Acebolada com Legumes",
  "Frango Empanado Assado com Arroz Integral",
  "Patinho com Abóbora",
  "Frango ao Molho de Mostarda com Batata",
];

type WeeklyProduct = {
  name: string;
  line: string;
  category?: string;
  weight: string;
  premiumSurcharge?: number;
  comingSoon?: boolean;
};

export function weeklyOptions<T extends WeeklyProduct>(products: readonly T[]): T[] {
  const eligible = products.filter((p) =>
    p.line === "FIT" && p.category === "marmita" && p.weight === "350 g" &&
    !p.comingSoon && (p.premiumSurcharge ?? 0) === 0
  );
  return [...new Map(eligible.map((product) => [product.name, product])).values()];
}

export function suggestedWeek(products: readonly WeeklyProduct[]): string[] | null {
  const available = weeklyOptions(products).map((p) => p.name);
  const chosen = [...WEEK_SUGGESTIONS.filter((dish) => available.includes(dish)),
    ...available.filter((dish) => !WEEK_SUGGESTIONS.includes(dish))].slice(0, WEEK_DAYS.length);
  return chosen.length === WEEK_DAYS.length ? chosen : null;
}

export function countWeek(week: readonly string[]): Record<string, number> {
  const counts = new Map<string, number>();
  for (const dish of week) counts.set(dish, (counts.get(dish) ?? 0) + 1);
  return Object.fromEntries(counts);
}

export function weekIsAvailable(week: readonly string[], products: readonly WeeklyProduct[]): boolean {
  const available = new Set(weeklyOptions(products).map((product) => product.name));
  return week.length === WEEK_DAYS.length && week.every((dish) => available.has(dish));
}
