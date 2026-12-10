export const start = Date.parse("2026-12-01T00:00:00-03:00");
export const end = Date.parse("2027-01-01T00:00:00-03:00");
export function december(value: string, now = Date.now()) {
  const t = Date.parse(value);
  return t >= start && t < end && t <= now;
}
const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
});
export function businessDay(value: string | Date) {
  return typeof value === "string" && value.length === 10
    ? value
    : calendar.format(new Date(value));
}
type Batch = { order_id: string | null; status: string; quantity: number };
export function ready(
  order: { id: string; status: string; item_count: number },
  all: Batch[],
) {
  const batches = all.filter(
    (b) =>
      b.order_id === order.id && !["cancelada", "cancelado"].includes(b.status),
  );
  return (
    ["confirmado", "pago_recebido", "em_preparo"].includes(order.status) &&
    batches.length > 0 &&
    batches.every((b) => b.status === "concluida") &&
    batches.reduce((n, b) => n + Number(b.quantity), 0) ===
      Number(order.item_count)
  );
}
type CashRow = { type: string; status: string; amount: number; category?: string | null; notes?: string | null };
const cashText = (s?: string | null) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function cashKind(row: CashRow) {
  const category = cashText(row.category);
  if (row.type === "receita" && category === "reposicao de caixa") return "reposicao";
  if (row.type === "despesa" && category === "reembolso ao socio") return "reembolso";
  if (row.type === "despesa" && category === "retirada temporaria nao operacional") return "retirada";
  if (row.type === "despesa" && (category === "despesa com dinheiro pessoal" ||
      /\bsem saida do caixa\b/.test(cashText(row.notes)))) return "pessoal";
  return "operacao";
}

export function cashObligations(rows: CashRow[]) {
  const cents = { pessoal: 0, retirada: 0, reposicao: 0, reembolso: 0, operacao: 0 };
  for (const row of rows) {
    const amount = Math.round(Number(row.amount) * 100);
    if (row.status === "pago" && Number.isFinite(amount) && amount > 0) cents[cashKind(row)] += amount;
  }
  return { reimburse: Math.max(0, cents.pessoal - cents.reembolso) / 100,
    replenish: Math.max(0, cents.retirada - cents.reposicao) / 100 };
}

export function financeTotals(
  rows: CashRow[],
) {
  const sum = (type: string) =>
    rows
      .filter((r) => r.status === "pago" && r.type === type)
      .reduce((n, r) => n + Math.round(Number(r.amount) * 100), 0);
  const receipts = sum("receita"),
    expenses = sum("despesa"),
    other = sum("taxa") + Math.abs(sum("estorno"));
  const personalPaid = rows.filter(r => r.status === "pago" && cashKind(r) === "pessoal")
    .reduce((n, r) => n + Math.round(Number(r.amount) * 100), 0);
  return {
    received: receipts / 100,
    expenses: expenses / 100,
    other: other / 100,
    cashBalance: (receipts - expenses + personalPaid - other) / 100,
  };
}
