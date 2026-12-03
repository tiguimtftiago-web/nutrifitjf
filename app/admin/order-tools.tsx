import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { ready } from "./metrics";
type Api = (path: string, init?: RequestInit) => Promise<unknown>;
type Product = {
  id: string;
  name: string;
  line: string;
  size_grams: number | null;
  price: number;
};
const reais = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function Modal({
  children,
  close,
  title,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="nf360-dialog"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {children}
    </dialog>
  );
}
export function Draft({
  api,
  close,
  submit,
}: {
  api: Api;
  close: () => void;
  submit: (
    payload: object,
  ) => Promise<{ ok: boolean; order_code?: string; total: number }>;
}) {
  const [catalog, set] = useState<Product[]>([]),
    [message, notify] = useState("Consultando catálogo…"),
    [items, update] = useState<Record<string, number>>({}),
    [done, finish] = useState(false),
    [busy, lock] = useState(false);
  const sending = useRef(false);
  useEffect(() => {
    let live = true;
    api(
      "catalog_products?select=id,name,line,size_grams,price&active=eq.true&category=eq.marmita&order=line,name",
    )
      .then((rows) => {
        if (live) {
          set(rows as Product[]);
          notify("");
        }
      })
      .catch(() => notify("Não foi possível consultar o catálogo."));
    return () => {
      live = false;
    };
  }, [api]);
  const rows = catalog.filter((p) => items[p.id] > 0);
  const preview = !["nutrifitjf.com.br", "www.nutrifitjf.com.br"].includes(
    location.hostname,
  );
  return (
    <Modal
      title="Novo pedido"
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        className="nf360-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (sending.current || preview || done || !rows.length) return;
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          if (
            !confirm(
              "Registrar este pedido avulso sem combo nem plano? O sistema aplicará o preço e o frete oficiais. Confira os dados antes de confirmar.",
            )
          )
            return;
          sending.current = true;
          lock(true);
          notify("Registrando…");
          try {
            const result = await submit({
              ...fields,
              city: "Juiz de Fora",
              state: "MG",
              acquisition_source: "admin",
              is_personalized: fields.custom === "on",
              items: rows.map((p) => ({
                name: p.name,
                line: p.line,
                weight: p.size_grams ? p.size_grams + " g" : "",
                quantity: items[p.id],
              })),
            });
            if (!result.ok) throw Error();
            notify(
              "Registrado " +
                (result.order_code || "") +
                " · " +
                reais(result.total),
            );
          } catch {
            notify(
              "Sem confirmação. Confira Pedidos antes de iniciar outro cadastro.",
            );
          } finally {
            finish(true);
            lock(false);
          }
        }}
      >
        <header>
          <h2>Novo pedido</h2>
          <button
            type="button"
            aria-label="Fechar"
            disabled={busy}
            onClick={close}
          >
            <X />
          </button>
        </header>
        {message && <p role="status">{message}</p>}
        {!done && (
          <>
            <p>Marmitas do catálogo · Entrega em Juiz de Fora</p>
            {preview && (
              <p>
                Prévia para revisão. O registro de pedidos reais está
                indisponível neste domínio.
              </p>
            )}
            <fieldset disabled={busy}>
              {Object.entries({
                customer_name: "Cliente",
                whatsapp: "WhatsApp com DDD",
                cep: "CEP",
                street: "Rua",
                address_number: "Número",
                address_complement: "Complemento",
                neighborhood: "Bairro",
                notes: "Observações",
              }).map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    name={key}
                    required={!["notes", "address_complement"].includes(key)}
                    inputMode={
                      ["cep", "whatsapp"].includes(key) ? "numeric" : "text"
                    }
                    pattern={
                      key === "cep"
                        ? "[0-9]{8}"
                        : key === "whatsapp"
                          ? "[0-9]{10,13}"
                          : undefined
                    }
                  />
                </label>
              ))}
            </fieldset>
            <label>
              Adicionar marmita
              <select
                value=""
                disabled={busy}
                onChange={(e) => {
                  const key = e.target.value;
                  if (key) update({ ...items, [key]: (items[key] || 0) + 1 });
                }}
              >
                <option value="">Escolha no catálogo</option>
                {catalog.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.line} · {p.name} · {p.size_grams} g ·{" "}
                    {reais(Number(p.price))}
                  </option>
                ))}
              </select>
            </label>
            {rows.map((p) => (
              <label key={p.id}>
                {p.name} · {p.size_grams} g
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  disabled={busy}
                  value={items[p.id]}
                  onChange={(e) =>
                    update({ ...items, [p.id]: Number(e.target.value) })
                  }
                />
                <button
                  disabled={busy}
                  type="button"
                  onClick={() => update({ ...items, [p.id]: 0 })}
                >
                  Remover
                </button>
              </label>
            ))}
            <label>
              <input type="checkbox" disabled={busy} name="custom" />{" "}
              Personalização fora do cardápio (+40%)
            </label>
            <p>
              {rows.reduce((n, p) => n + items[p.id], 0)} marmitas · Preços
              avulsos. Este formulário não aplica combos nem planos. O frete é
              calculado ao registrar.
            </p>
            <button
              className="nf360-primary"
              disabled={preview || busy || !rows.length}
            >
              Registrar pedido
            </button>
          </>
        )}
      </form>
    </Modal>
  );
}
type Revision = {
  display_name?: string;
  component_name_snapshot?: string;
  quantity_per_portion?: number;
  unit?: string;
  quantity?: number;
  status?: string;
  validation_status?: string;
  qty?: number;
};
type Change = {
  revision: number;
  changed_at: string;
  source: string;
  action: string;
  previous: Revision | null;
  current_row: Revision | null;
};
function describe(row: Revision | null) {
  return row
    ? [
        row.display_name || row.component_name_snapshot,
        row.quantity_per_portion ?? row.quantity ?? row.qty,
        row.unit,
        row.status || row.validation_status,
      ]
        .filter((v) => v != null)
        .join(" ")
    : "—";
}
type Summary = {
  id: string;
  order_code: string;
  status: string;
  item_count: number;
  street?: string;
  address_number?: string;
  address_complement?: string;
  neighborhood: string | null;
  city?: string;
  notes?: string;
  address_reference?: string;
};
export function OrderSummary({
  order,
  batches,
  api,
  delivered,
}: {
  order: Summary;
  batches: { order_id: string; quantity: number; status: string }[];
  api: Api;
  delivered: number;
}) {
  const [history, setHistory] = useState<Change[] | null>(null);
  const [payments, set] = useState<
    { status: string; amount: number; payment_method: string | null }[] | null
  >(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let live = true;
    api(
      "financial_transactions?select=status,amount,payment_method&order_id=eq." +
        order.id +
        "&type=eq.receita",
    )
      .then((rows) => {
        if (live) set(rows as NonNullable<typeof payments>);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [order.id, api]);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_ADMIN_RESERVATIONS !== "true") return;
    let live = true;
    api(
      "admin_order_changes?select=revision,changed_at,source,action,previous,current_row&order_id=eq." +
        order.id +
        "&order=revision.desc&limit=100",
    )
      .then((rows) => {
        if (live) setHistory(rows as Change[]);
      })
      .catch(() => {
        if (live) setHistory(null);
      });
    return () => {
      live = false;
    };
  }, [api, order.id, delivered]);
  const stage =
    order.status === "cancelado"
      ? -1
      : order.status === "entregue"
        ? 6
        : order.status === "saiu_entrega"
          ? 5
          : ready(order, batches)
            ? 3
            : order.status === "em_preparo" ||
                batches.some((b) => b.status === "em_producao")
              ? 2
              : batches.length ||
                  ["confirmado", "pago_recebido"].includes(order.status)
                ? 1
                : 0;
  return (
    <section className="nf360-panel">
      <ol className="nf360-path">
        {[
          "Pedido recebido",
          "Planejamento",
          "Produção",
          "Conferência",
          "Embalagem",
          "Expedição",
          "Entrega",
        ].map((s, i) => (
          <li aria-current={i === stage ? "step" : undefined} key={s}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      <p>
        {stage < 0
          ? "Pedido cancelado"
          : "Etapa sugerida pelos registros · " +
            delivered +
            " de " +
            order.item_count +
            " entregues · " +
            Math.max(0, order.item_count - delivered) +
            " restantes"}
      </p>
      {delivered > order.item_count && (
        <p role="alert">
          Quantidade entregue acima da contratada. Confira as remessas.
        </p>
      )}
      <p>
        {[
          order.street,
          order.address_number,
          order.address_complement,
          order.neighborhood,
          order.city,
          order.address_reference,
        ]
          .filter(Boolean)
          .join(" · ") || "Endereço pendente"}
      </p>
      {order.notes && <p>{order.notes}</p>}
      <details>
        <summary>Histórico de alterações</summary>
        {history === null
          ? "Histórico detalhado indisponível neste ambiente."
          : history.length === 0
            ? "Nenhuma revisão registrada."
            : history.map((r) => (
                <p key={r.revision}>
                  #{r.revision} ·{" "}
                  {new Date(r.changed_at).toLocaleString("pt-BR")} ·{" "}
                  {
                    (
                      {
                        customer_order_meal_lines: "Ficha",
                        customer_order_meal_components: "Ingrediente",
                        delivery_orders: "Entrega",
                        admin_box_reservations: "Reserva",
                      } as Record<string, string>
                    )[r.source]
                  }{" "}
                  · {describe(r.previous)} → {describe(r.current_row)}
                </p>
              ))}
      </details>
      <details>
        <summary>Pagamentos vinculados</summary>
        {failed
          ? "Consulta indisponível"
          : !payments
            ? "Consultando…"
            : payments.length
              ? payments.map((p, i) => (
                  <p key={i}>
                    {p.status} · {reais(Number(p.amount))} · {p.payment_method}
                  </p>
                ))
              : "Nenhum recebimento vinculado."}
      </details>
      {stage >= 0 && (
        <a
          href={
            "/admin/pedidos-personalizados?pedido=" +
            encodeURIComponent(order.id)
          }
        >
          Revisar composição e ficha
        </a>
      )}
    </section>
  );
}
