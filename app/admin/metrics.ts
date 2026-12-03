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
export function financeTotals(
  rows: { type: string; status: string; amount: number }[],
) {
  const sum = (type: string) =>
    rows
      .filter((r) => r.status === "pago" && r.type === type)
      .reduce((n, r) => n + Math.round(Number(r.amount) * 100), 0);
  const receipts = sum("receita"),
    expenses = sum("despesa"),
    other = sum("taxa") + Math.abs(sum("estorno"));
  return {
    received: receipts / 100,
    expenses: expenses / 100,
    other: other / 100,
    cashBalance: (receipts - expenses - other) / 100,
  };
}
