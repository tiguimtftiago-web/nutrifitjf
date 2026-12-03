"use client";
import { useState, useEffect } from "react";
type Delivery = {
  id: string;
  order_id: string | null;
  customer_name: string | null;
  delivery_date: string | null;
  status: string;
  meal_quantity: number;
};
type Order = { id: string; order_code: string; status: string; items: unknown };
type Reservation = {
  delivery_id: string;
  item_id: string;
  qty: number;
  pot: string;
};
const enabled = process.env.NEXT_PUBLIC_ADMIN_RESERVATIONS === "true";
type Box = {
  id: string;
  name: string;
  current_quantity: number;
  average_cost: number;
};
type Cap = { item_id: string; pot: string; capacity: number };
type Log = {
  delivery_id: string;
  historical: boolean;
  packed_at: string | null;
  pot: string;
  boxes: { name: string; qty: number }[] | null;
};
type Props = {
  deliveries: Delivery[];
  orders: Order[];
  api: (path: string, init?: RequestInit) => Promise<any>;
  refresh: () => void;
};
const field =
  "min-h-11 w-full min-w-0 rounded-xl border border-white/20 bg-neutral-900 px-2 text-sm text-white";
const button =
  "rounded-xl bg-[#a7b86a] p-3 text-xs font-black text-black disabled:opacity-40";
export default function ShippingBoxes({
  deliveries,
  orders,
  api,
  refresh,
}: Props) {
  const [boxes, setBoxes] = useState<Box[]>([]),
    [caps, setCaps] = useState<Cap[]>([]),
    [logs, setLogs] = useState<Log[]>([]);
  const [id, select] = useState(""),
    [pot, setPot] = useState(""),
    [choice, choose] = useState(""),
    [size, setSize] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({}),
    [msg, message] = useState(""),
    [busy, lock] = useState(false),
    [ready, setReady] = useState(false);
  const [holds, setHolds] = useState<Reservation[] | null>(null);
  const [version, reload] = useState(0);
  useEffect(() => {
    let live = true;
    Promise.all([
      api(
        "inventory_items?select=id,name,current_quantity,average_cost&active=eq.true&name=like.Caixa%20de%20envio%20CX%20*&order=name",
      ),
      api("shipping_box_capacity?select=*"),
      api(
        "delivery_box_records?select=delivery_id,historical,packed_at,pot,boxes",
      ),
      enabled
        ? api(
            "admin_box_reservations?select=delivery_id,item_id,qty,pot&limit=1000",
          ).catch(() => null)
        : null,
    ])
      .then(([b, c, l, h]) => {
        if (live) {
          setHolds(h && h.length < 1000 ? h : null);
          setBoxes(
            b.filter((x: Box) => x.name.startsWith("Caixa de envio CX ")),
          );
          setCaps(c);
          setLogs(l);
          setReady(true);
        }
      })
      .catch((e) => {
        if (live) message(e.message);
      });
    return () => {
      live = false;
    };
  }, [api, version]);
  const log = (d: Delivery) => logs.find((x) => x.delivery_id === d.id);
  const list = deliveries
    .filter(
      (d) =>
        d.order_id &&
        d.meal_quantity > 0 &&
        (["pendente", "em_rota", "entregue"].includes(d.status) ||
          log(d)?.packed_at),
    )
    .sort(
      (a, b) =>
        Number(!!log(a)?.packed_at) - Number(!!log(b)?.packed_at) ||
        Number(!!log(a)?.historical) - Number(!!log(b)?.historical) ||
        (b.delivery_date || "").localeCompare(a.delivery_date || ""),
    );
  const d = list.find((x) => x.id === id) || list[0],
    record = d && log(d),
    old = !!record?.historical;
  const order = orders.find((o) => o.id === d?.order_id);
  const lines = Array.isArray(order?.items)
    ? Array.from(new Set(order.items.map((i) => i?.line).filter(Boolean))).join(
        ", ",
      )
    : "";
  const cap = (b: Box) =>
    Number(
      caps.find((c) => c.item_id === b.id && c.pot === pot.trim())?.capacity ||
        0,
    );
  const held = (b: Box, except?: string) =>
    holds
      ?.filter((r) => r.item_id === b.id && r.delivery_id !== except)
      .reduce((n, r) => n + r.qty, 0) ?? 0;
  const available = (b: Box) => Number(b.current_quantity) - held(b, d?.id);
  const mine = holds?.find((r) => r.delivery_id === d?.id);
  const selected = boxes.filter((b) => qty[b.id] > 0);
  const n = selected.reduce((s, b) => s + qty[b.id], 0);
  const fits = selected.reduce((s, b) => s + cap(b) * qty[b.id], 0);
  const unknown = selected.some((b) => !cap(b));
  const shortage = !old && selected.some((b) => qty[b.id] > available(b));
  const suggestions = boxes
    .filter((b) => cap(b) > 0 && d)
    .map((b) => ({ b, count: Math.ceil(d.meal_quantity / cap(b)) }))
    .filter((v) => v.count <= available(v.b))
    .sort((a, b) => a.count * a.b.average_cost - b.count * b.b.average_cost);
  const best = suggestions[0];
  async function reserve(item: string | null) {
    if (
      !d ||
      busy ||
      !holds ||
      !confirm(
        item
          ? "Reservar caixas para esta entrega sem baixar estoque? A reserva anterior será substituída."
          : "Liberar a reserva desta entrega?",
      )
    )
      return;
    lock(true);
    try {
      await api("rpc/admin_reserve_box", {
        method: "POST",
        body: JSON.stringify({
          p_delivery: d.id,
          p_order: d.order_id,
          p_item: item,
          p_pot: pot,
          p_meals: d.meal_quantity,
        }),
      });
      message(item ? "Reserva registrada sem baixa." : "Reserva liberada.");
      setReady(false);
      reload((v) => v + 1);
    } catch {
      message("Reserva não confirmada. Atualize antes de repetir.");
    } finally {
      lock(false);
    }
  }
  async function save(capacity: boolean) {
    if (!d || busy) return;
    const summary = selected.map((b) => qty[b.id] + " × " + b.name).join("\n");
    if (
      !window.confirm(
        capacity
          ? "Confirmar o teste físico de " +
              size +
              " unidades de " +
              pot +
              " em " +
              boxes.find((b) => b.id === choice)?.name +
              "?"
          : (old
              ? "Registrar histórico sem baixa"
              : "Dar baixa nas caixas usadas") +
              " — " +
              d.customer_name +
              " · " +
              d.meal_quantity +
              " marmitas\n" +
              summary,
      )
    )
      return;
    lock(true);
    message("");
    try {
      if (capacity)
        await api("shipping_box_capacity?on_conflict=item_id,pot", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({
            item_id: choice,
            pot: pot.trim(),
            capacity: Number(size),
          }),
        });
      else
        await api("rpc/confirm_shipping_boxes", {
          method: "POST",
          body: JSON.stringify({
            p_delivery: d.id,
            p_order: d.order_id,
            p_meals: d.meal_quantity,
            p_pot: pot.trim(),
            p_boxes: Object.fromEntries(selected.map((b) => [b.id, qty[b.id]])),
            p_history: old,
          }),
        });
      setReady(false);
      select(d.id);
      setQty({});
      setSize("");
      reload((v) => v + 1);
      message(
        capacity
          ? "Capacidade salva."
          : old
            ? "Histórico salvo sem baixa."
            : "Caixas vinculadas e baixadas.",
      );
      if (!capacity) refresh();
    } catch (e) {
      message(
        e instanceof Error
          ? e.message
          : "Confira o registro antes de tentar novamente.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <section className="my-4 rounded-2xl border border-white/15 bg-[#151713] p-4 text-sm text-white">
      <h3 className="font-black">Caixas por entrega</h3>
      {ready && (
        <div className="nf360-boxes">
          {boxes
            .filter((b) => /CX 0[34]\b/i.test(b.name))
            .map((b) => (
              <article key={b.id}>
                <b>{b.name}</b>
                <p>
                  Físico · {Number(b.current_quantity).toLocaleString("pt-BR")}{" "}
                  un.
                </p>
                {holds && (
                  <p>
                    Reservadas {held(b)} · Disponíveis{" "}
                    {Number(b.current_quantity) - held(b)}
                  </p>
                )}
                {Number(b.current_quantity) - held(b) <= 0 && (
                  <strong>Verificar reposição</strong>
                )}
                <p>
                  {caps
                    .filter((c) => c.item_id === b.id)
                    .map((c) => c.pot + " · " + c.capacity + " un.")
                    .join(" / ") || "Capacidade a validar por pote"}
                </p>
              </article>
            ))}
        </div>
      )}
      {enabled && !holds && ready && (
        <p role="alert">
          Reservas indisponíveis. Confira o saldo antes da expedição.
        </p>
      )}
      {msg && (
        <p role="status" className="my-2 text-orange-300">
          {msg}
        </p>
      )}
      {!ready ? (
        <button
          type="button"
          className={button}
          onClick={() => reload((v) => v + 1)}
        >
          Atualizar caixas
        </button>
      ) : !d ? (
        <p>Programe uma entrega com quantidade para vincular as caixas.</p>
      ) : (
        <>
          <p className="my-2 text-xs text-white/70">
            {
              list.filter((x) => !log(x)?.historical && !log(x)?.packed_at)
                .length
            }{" "}
            remessa(s) sem baixa ·{" "}
            {
              list.filter((x) => log(x)?.historical && !log(x)?.packed_at)
                .length
            }{" "}
            histórica(s) sem modelo
          </p>
          <select
            aria-label="Remessa"
            className={field}
            value={d.id}
            onChange={(e) => {
              select(e.target.value);
              setQty({});
              setPot("");
              message("");
              setSize("");
            }}
          >
            {list.map((x) => (
              <option key={x.id} value={x.id}>
                {log(x)?.packed_at
                  ? "✓ "
                  : log(x)?.historical
                    ? "Histórico · "
                    : "Pendente · "}
                {x.customer_name} · {x.meal_quantity} un ·{" "}
                {x.delivery_date?.split("-").reverse().join("/") || "sem data"}{" "}
                · {orders.find((o) => o.id === x.order_id)?.order_code}
              </option>
            ))}
          </select>
          <p className="my-2 font-bold">
            {order?.order_code} · {d.meal_quantity} marmitas · {lines}
          </p>
          {order?.status === "cancelado" && (
            <p className="text-orange-300">
              Pedido cancelado · confira o registro da entrega.
            </p>
          )}
          {old && (
            <p className="text-orange-300">
              Anterior à contagem física. Registro sem baixa.
            </p>
          )}
          {record?.packed_at ? (
            <p className="text-[#c2d983]">
              {record.pot} ·{" "}
              {record.boxes?.map((x) => x.qty + " × " + x.name).join(" / ")} ·{" "}
              {old ? "Histórico" : "Baixa confirmada"}
            </p>
          ) : (
            <>
              <label className="block my-3">
                Pote utilizado
                <input
                  className={field}
                  maxLength={80}
                  list={"pots-" + d.id}
                  value={pot}
                  placeholder="Ex. Fit 350 g · modelo do pote"
                  onChange={(e) => {
                    setPot(e.target.value);
                    setQty({});
                    setSize("");
                  }}
                />
              </label>
              <datalist id={"pots-" + d.id}>
                {Array.from(new Set(caps.map((c) => c.pot))).map((p) => (
                  <option value={p} key={p} />
                ))}
              </datalist>
              <details className="mb-3">
                <summary className="cursor-pointer text-[#c2d983]">
                  Cadastrar capacidade testada
                </summary>
                <p className="my-2 text-xs">
                  Use potes tampados e confirme que a caixa fecha sem pressionar
                  as tampas.
                </p>
                <select
                  className={field}
                  aria-label="Modelo testado"
                  value={choice}
                  onChange={(e) => {
                    choose(e.target.value);
                    setSize("");
                  }}
                >
                  <option value="">Selecione a caixa</option>
                  {boxes.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Marmitas por caixa"
                  min={1}
                  max={500}
                  className={field}
                  placeholder="Marmitas por caixa"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                />
                <button
                  type="button"
                  className={button}
                  disabled={
                    busy ||
                    !choice ||
                    !pot.trim() ||
                    !Number.isInteger(+size) ||
                    +size < 1 ||
                    +size > 500
                  }
                  onClick={() => void save(true)}
                >
                  Salvar capacidade
                </button>
              </details>
              {mine && (
                <p>
                  Reserva · {mine.qty} ×{" "}
                  {boxes.find((b) => b.id === mine.item_id)?.name} · {mine.pot}{" "}
                  <button
                    type="button"
                    className={button}
                    disabled={busy}
                    onClick={() => void reserve(null)}
                  >
                    Liberar reserva
                  </button>
                </p>
              )}
              {holds && best && !old && d.status !== "entregue" && (
                <button
                  type="button"
                  className={button}
                  disabled={busy}
                  onClick={() => void reserve(best.b.id)}
                >
                  Reservar {best.count} × {best.b.name}
                </button>
              )}
              {!old &&
                (best ? (
                  <button
                    type="button"
                    className={button}
                    onClick={() => setQty({ [best.b.id]: best.count })}
                  >
                    Usar sugestão · {best.count} × {best.b.name}
                  </button>
                ) : (
                  <p className="text-xs text-orange-300">
                    Sem modelo único com capacidade validada e saldo suficiente.
                    Confira a montagem manualmente.
                  </p>
                ))}
              <p className="my-2 text-xs">
                Informe quantas caixas de cada modelo foram usadas.
              </p>
              {boxes.map((b) => (
                <label
                  key={b.id}
                  className="flex items-center justify-between gap-2 border-t border-white/10 py-2"
                >
                  <span className="text-xs">
                    {b.name.replace("Caixa de envio ", "")}
                    <br />
                    <span className="text-white/60">
                      Saldo {Number(b.current_quantity)} ·{" "}
                      {cap(b) ? cap(b) + " por caixa" : "capacidade pendente"}
                    </span>
                  </span>
                  <input
                    aria-label={b.name}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={d.meal_quantity}
                    placeholder="0"
                    className="w-16 rounded-lg bg-black/40 p-2 text-white"
                    value={qty[b.id] || ""}
                    onChange={(e) =>
                      setQty({
                        ...qty,
                        [b.id]: Math.max(0, Math.floor(+e.target.value)),
                      })
                    }
                  />
                </label>
              ))}
              {n > 0 && (
                <p className="my-2">
                  {n} caixa(s) ·{" "}
                  {unknown
                    ? "Cadastre a capacidade testada antes da baixa"
                    : fits + " lugares para " + d.meal_quantity + " marmitas"}
                  {shortage ? " · Saldo insuficiente" : ""}
                </p>
              )}
              <button
                type="button"
                className={button}
                disabled={
                  busy ||
                  (enabled && !holds) ||
                  !pot.trim() ||
                  !n ||
                  shortage ||
                  n > d.meal_quantity ||
                  (!old && unknown) ||
                  (!unknown && fits < d.meal_quantity) ||
                  (!old && order?.status === "cancelado")
                }
                onClick={() => void save(false)}
              >
                {old
                  ? "Registrar sem baixa"
                  : "Confirmar embalagem e baixar estoque"}
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
