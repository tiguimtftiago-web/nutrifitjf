import { ANALYTICS_CONSENT_KEY } from "./components/analytics-consent-keys";

export const preview = process.env.NEXT_PUBLIC_VERCEL_ENV !== "production";

type Entry = { name: string; line: string; price?: number; quantity?: number };
export function commerce(event: "view_item" | "add_to_cart" | "begin_checkout" | "purchase", products: Entry[], value?: number, code?: string) {
  try {
    if (localStorage.getItem(ANALYTICS_CONSENT_KEY) !== "accepted") return;
    const items = products.map(({ name, line, price, quantity }) => ({
      item_name: name, item_category: line, price, quantity: quantity ?? 1
    }));
    const data = { currency: "BRL", items, value, transaction_id: code };
    if (preview) {
      window.dispatchEvent(new CustomEvent("nutrifit:preview", { detail: { event, ...data } }));
      return;
    }
    const w = window as Window & { dataLayer?: unknown[] };
    // Preserve the gtag queue format while the consented script loads.
    function enqueue(...args: unknown[]) {
      if (args.length) (w.dataLayer ??= []).push(arguments);
    }
    enqueue("event", event, data);
  } catch { /* Storage restrictions must never interrupt checkout. */ }
}
