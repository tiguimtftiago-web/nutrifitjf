"use client";

import { useEffect, useState } from "react";
import type { InstagramSnapshot } from "../api/admin/instagram/route";

type Data =
  | { status: "ready"; snapshot: InstagramSnapshot }
  | { status: "loading" | "no_snapshot" | "unavailable" | "unauthorized" };

const format = new Intl.NumberFormat("pt-BR");
const delta = new Intl.NumberFormat("pt-BR", { signDisplay: "exceptZero" });
function dateLabel(value: string) {
  return value.split("-").reverse().join("/");
}

export default function InstagramOverview({ token }: { token: string }) {
  const [data, setData] = useState<Data>({ status: "loading" });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = await fetch("/api/admin/instagram", {
          headers: { Authorization: "Bearer " + token },
          cache: "no-store",
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (result.status === 401 || result.status === 403) {
          setData({ status: "unauthorized" });
          return;
        }
        if (!result.ok) throw new Error();
        const payload = await result.json() as Data;
        if (!controller.signal.aborted) setData(payload);
      } catch {
        if (!controller.signal.aborted) setData({ status: "unavailable" });
      }
    }
    void load();
    return () => controller.abort();
  }, [token, revision]);

  const base = data.status === "ready" ? data.snapshot.rows[0] : null;
  const latest = data.status === "ready" ? data.snapshot.rows.at(-1) : null;
  return (
    <section className="rounded-3xl border border-white/10 bg-[#0d110b] p-4 sm:p-6" aria-label="Instagram NutriFit">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#d9e5a5]">Marketing · @nutrifit_jf</p>
          <h2 className="mt-1 text-xl font-black sm:text-2xl">Crescimento no Instagram</h2>
          <p className="mt-2 text-sm text-white/70">Leitura importada do Metricool, sem atualização automática.</p>
        </div>
        <button type="button" disabled={data.status === "loading"} onClick={() => {
          setData({ status: "loading" });
          setRevision((current) => current + 1);
        }} className="min-h-11 rounded-xl border border-white/20 px-4 text-sm font-bold text-[#d9e5a5] focus-visible:outline-2 focus-visible:outline-[#a7b86a] disabled:opacity-50">
          Recarregar leitura
        </button>
      </header>

      <div className="mt-5" aria-live="polite">
        {data.status === "loading" && <p>Carregando leitura…</p>}
        {data.status === "no_snapshot" && <p>Nenhuma leitura do Metricool foi configurada neste painel.</p>}
        {data.status === "unavailable" && <p>Não foi possível carregar a leitura. Tente novamente.</p>}
        {data.status === "unauthorized" && <p>Entre novamente no NutriFit 360 com uma conta administrativa.</p>}
        {data.status === "ready" && latest && base && <>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#a7b86a]/30 bg-[#a7b86a]/10 p-4">
              <dt className="text-sm text-white/80">Seguidores na última leitura</dt>
              <dd className="my-1 text-3xl font-black">{format.format(latest.followers)}</dd>
              <dd className="text-xs text-white/70"><time dateTime={latest.date}>{dateLabel(latest.date)}</time></dd>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/5 p-4">
              <dt className="text-sm text-white/80">Variação entre leituras</dt>
              <dd className="my-1 text-3xl font-black">{base.date === latest.date ? "—" : delta.format(latest.followers - base.followers)}</dd>
              <dd className="text-xs text-white/70">{base.date === latest.date
                ? "Aguardando outra leitura"
                : `${dateLabel(base.date)} a ${dateLabel(latest.date)}`}</dd>
            </div>
          </dl>
          <details className="mt-4 rounded-2xl border border-white/15 px-4">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 py-2 font-bold text-[#d9e5a5] focus-visible:outline-2 focus-visible:outline-[#a7b86a]">
              Ver leituras por dia <span aria-hidden="true">⌄</span>
            </summary>
            <table className="mb-4 w-full table-fixed text-left text-sm">
              <thead><tr><th scope="col" className="py-2">Data</th><th scope="col" className="py-2 text-right">Seguidores</th></tr></thead>
              <tbody>{[...data.snapshot.rows].reverse().map(({ date, followers }) =>
                <tr key={date} className="border-t border-white/10">
                  <td className="py-2"><time dateTime={date}>{dateLabel(date)}</time></td>
                  <td className="py-2 text-right">{format.format(followers)}</td>
                </tr>)}</tbody>
            </table>
            <p className="mb-4 text-xs text-white/70">Dias sem leitura não são mostrados e não equivalem a zero.</p>
          </details>
        </>}
      </div>
      <p className="mt-4 text-sm text-white/70">
        Conversas, pedidos pagos e público de Juiz de Fora ainda não são medidos nesta tela.
      </p>
    </section>
  );
}
