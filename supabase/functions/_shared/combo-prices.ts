type ComboRow = { name: string; quantity: number; price: string | number | null };

export function activeComboPrices(rows: ComboRow[]) {
  const prices: Record<string, Record<number, number>> = Object.create(null);
  const seen = new Set<string>();
  for (const { name, quantity, price } of rows) {
    if (!name || name !== name.trim().toUpperCase() || !Number.isInteger(quantity) || quantity <= 0) continue;
    const key = JSON.stringify([name, quantity]);
    const line = prices[name] ??= Object.create(null);
    if (seen.has(key)) {
      delete line[quantity];
      continue;
    }
    seen.add(key);
    const amount = Number(price);
    if (Number.isFinite(amount) && amount > 0) line[quantity] = amount;
  }
  return prices;
}
