import {
  Plus,
  ClipboardList,
  Printer,
  ShoppingBasket,
  PackagePlus,
  Truck,
  ChevronRight,
} from "lucide-react";
const shortcuts = [
  ["novo", "Novo pedido", Plus],
  ["ficha", "Gerar ficha técnica", ClipboardList],
  ["imprimir", "Imprimir ficha", Printer],
  ["compra", "Registrar compra", ShoppingBasket],
  ["entrada", "Entrada de estoque", PackagePlus],
  ["entrega", "Registrar entrega", Truck],
] as const;
export function CommandCenter({
  outstanding,
  navigate,
  metrics,
  amounts,
  other,
}: {
  outstanding: number;
  navigate: (key: string) => void;
  metrics: [string, number | null, string][];
  amounts: [string, string][];
  other: number;
}) {
  return (
    <div className="nf360-center">
      <section aria-label="Ações rápidas" className="nf360-tools">
        {shortcuts.map(([key, label, Icon]) => (
          <button key={key} onClick={() => navigate(key)}>
            <Icon size={19} />
            {label}
          </button>
        ))}
      </section>
      <div className="nf360-split">
        <section className="nf360-panel">
          <h2>Operação de hoje</h2>
          <div className="nf360-stats">
            {metrics.map(([label, n, to]) => (
              <button key={label} onClick={() => navigate(to)}>
                <span>{label}</span>
                <b>{n ?? "—"}</b>
              </button>
            ))}
          </div>
          {outstanding > 0 && (
            <button
              className="nf360-backlog"
              onClick={() => navigate("pedidos")}
            >
              {outstanding} un. a entregar em pedidos abertos{" "}
              <ChevronRight size={16} />
            </button>
          )}
          <small>
            Pedidos recebidos e remessas previstas para hoje. Produção e
            pendências incluem dias anteriores.
          </small>
        </section>
        <section className="nf360-panel">
          <button
            className="nf360-heading"
            onClick={() => navigate("financeiro")}
          >
            Caixa · dez/2026 <ChevronRight size={18} />
          </button>
          <dl>
            {amounts.map(([label, v]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <small>
            Variação do caixa após pagamentos
            {other !== 0 ? ", taxas e estornos" : ""}. O lucro depende dos
            custos.
          </small>
        </section>
      </div>
    </div>
  );
}
