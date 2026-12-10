"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MessageCircle, Send, X, ArrowRight, MapPin, ShoppingBag } from "lucide-react";

type Msg = { role: "assistant" | "user"; text: string };

const wa = (text: string) =>
  `https://wa.me/5532998030038?text=${encodeURIComponent(text)}`;

export default function AssistenteNutrifitPage() {
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      text: "Olá! Sou o atendimento automático da NutriFit. Posso indicar o cardápio, os combos e o canal da equipe.",
    },
  ]);
  const [input, setInput] = useState("");
  const reply = (text: string) => setMessages((m) => [...m, { role: "user", text }]);

  const send = () => {
    const value = input.trim();
    if (!value) return;
    reply(value);
    setInput("");
    const normalized = value.toLowerCase();
    let answer = "Posso ajudar com marmitas, combos, preços, entrega em Juiz de Fora ou encaminhar você para o WhatsApp. Use os atalhos abaixo.";
    if (normalized.includes("combo") || (normalized.includes("10") && normalized.includes("marmita"))) {
      answer = "Toque em “Montar meu combo” para ver os tamanhos e os preços atuais na loja.";
    } else if (normalized.includes("entrega") || normalized.includes("juiz")) {
      answer = "A Nutrifit atende Juiz de Fora. Posso te orientar sobre a entrega ou encaminhar você para o WhatsApp para confirmar o endereço.";
    } else if (normalized.includes("preço") || normalized.includes("preco")) {
      answer = "Os preços atualizados ficam no cardápio oficial. Toque em “Ver marmitas” ou “Montar meu combo”.";
    } else if (normalized.includes("frango")) {
      answer = "Toque em “Ver marmitas” para conferir as opções de frango disponíveis.";
    }
    setTimeout(() => setMessages((m) => [...m, { role: "assistant", text: answer }]), 120);
  };

  return (
    <main className="nf-store min-h-[100dvh] bg-(--shop-base) text-white">
      <div className="mx-auto grid min-h-[100dvh] max-w-6xl lg:grid-cols-[1fr_440px]">
        <section className="hidden flex-col justify-center px-8 py-12 lg:flex xl:px-16">
          <div className="text-xs font-black uppercase tracking-[.24em] text-(--shop-apricot)">NutriFit • Ajuda rápida</div>
          <h1 className="mt-4 max-w-xl text-6xl font-black leading-[.95]">Seu atendimento Nutrifit, dentro do site.</h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-white/50">
            Consulte as opções e os valores na loja ou fale com a equipe pelo WhatsApp.
          </p>
          <div className="mt-8 grid max-w-xl gap-3 sm:grid-cols-2">
            {[
              ["🍱", "Cardápio", "Apresenta as opções certas."],
              ["📦", "Combo", "Ajuda a montar o pedido."],
              ["📍", "Entrega", "Orienta sobre Juiz de Fora."],
              ["💬", "WhatsApp", "Entrega o cliente para a equipe."],
            ].map(([icon, title, text]) => (
              <div key={title} className="rounded-3xl border border-white/10 bg-white/[.025] p-5">
                <div className="text-2xl">{icon}</div>
                <div className="mt-3 font-black">{title}</div>
                <div className="mt-1 text-sm leading-6 text-white/40">{text}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex min-h-[100dvh] items-center justify-center p-2 sm:p-6">
          <div className="flex h-[min(850px,calc(100dvh-16px))] w-full max-w-md flex-col overflow-hidden rounded-[30px] border border-white/10 bg-(--shop-panel) sm:rounded-[34px] shadow-2xl">
            <header className="flex items-center gap-3 border-b border-white/10 bg-black/40 px-5 py-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border border-(--shop-orange)/55 bg-black">
                <img src="/images/nf-loja.svg" alt="Logo Nutrifit" className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-black">Assistente Nutrifit</div>
                <div className="flex items-center gap-1.5 text-xs text-(--shop-leaf)"><span className="h-1.5 w-1.5 rounded-full bg-(--shop-leaf)" /> Atendimento automático</div>
              </div>
              <button type="button" onClick={() => router.replace("/")} aria-label="Fechar atendimento e voltar ao site" title="Fechar atendimento" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a7b86a]"><X size={21} /></button>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[88%] rounded-3xl px-4 py-3 text-sm leading-6 ${m.role === "user" ? "rounded-br-md bg-(--shop-leaf) text-black" : "rounded-bl-md bg-white/[.06] text-white/80"}`}>
                    {m.text}
                  </div>
                </div>
              ))}

              <div className="grid gap-2 pt-2">
                <Link href="/#cardapio" className="flex min-h-11 items-center justify-between rounded-2xl border border-white/10 bg-white/[.025] px-4 py-3 text-sm font-bold hover:border-(--shop-olive)/50">
                  🍱 Ver marmitas <ArrowRight aria-hidden="true" size={16} />
                </Link>
                <Link href="/#combos" className="flex min-h-11 items-center justify-between rounded-2xl border border-white/10 bg-white/[.025] px-4 py-3 text-sm font-bold hover:border-(--shop-olive)/50">
                  📦 Montar meu combo <ArrowRight aria-hidden="true" size={16} />
                </Link>
                <Link href="/#entrega" className="flex min-h-11 items-center gap-2 rounded-2xl border border-white/10 bg-white/[.025] px-4 py-3 text-sm font-bold hover:border-(--shop-olive)/50">
                  <MapPin aria-hidden="true" size={16} /> Entrega em Juiz de Fora
                </Link>
                <a href={wa("Olá, NutriFit! Preciso de ajuda com o cardápio.")} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 rounded-2xl bg-(--shop-leaf) px-4 py-3 text-sm font-bold text-black">
                  <MessageCircle aria-hidden="true" size={16} /> Falar com a equipe no WhatsApp
                </a>
              </div>
            </div>

            <div className="border-t border-white/10 bg-black/30 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] p-1.5">
                <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} aria-label="Mensagem para o Assistente Nutrifit" placeholder="Digite sua mensagem..." className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-white/30" />
                <button onClick={send} aria-label="Enviar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-(--shop-orange) text-black"><Send size={17} /></button>
              </div>
              <div className="mt-2 flex items-center justify-center gap-4 text-[10px] text-white/25"><ShoppingBag size={12} /> Atendimento Nutrifit • Juiz de Fora</div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
