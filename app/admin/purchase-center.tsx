"use client";

import {useState} from "react";
export type PurchaseAlertRow={item_id:string;name:string;category:string;unit:string;current_quantity:number;minimum_quantity:number;required_quantity:number;shortage_quantity:number;order_count:number;status:string;estimated_cost?:number|null;packages_to_buy?:number|null;purchase_pack_size?:number|null;order_codes?:string[];pending_confirmation?:boolean;supplier?:string|null};
export type PurchaseOrderReview={order_id:string;order_code:string;item_count:number;status:string;pending_confirmation:boolean;requires_review:boolean;review_reason:string|null;standard_meal_packaging:boolean};
const money=(v:number)=>v.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const quantity=(v:number,u:string)=>Number(v).toLocaleString("pt-BR",{maximumFractionDigits:3})+" "+u;
const group=(c:string)=>c==="Proteínas"?"Carnes e proteínas":c==="Hortaliças"||c==="Frutas"?"Hortifruti":c.toLowerCase()==="embalagem"?"Embalagens":"Mercearia e demais insumos";
function labelUnits(row:PurchaseAlertRow,v:number){
 const n=row.name.toLowerCase(), factor=n.includes("etiqueta para marmita")?12:n.includes("lacre para marmita")?16:n.includes("adesivo grande para caixa")||n.includes("lacre redondo para caixa")?6:0;
 return row.unit==="folha"&&factor>0?quantity(Math.round(v*factor),"un.")+" ("+quantity(v,row.unit)+")":quantity(v,row.unit);
}
export default function PurchaseCenter({alerts,reviews,available,onRefresh,onStock,onOrder}:{alerts:PurchaseAlertRow[];reviews:PurchaseOrderReview[];available:boolean;onRefresh:()=>void;onStock:()=>void;onOrder:(id:string)=>void}){
 const [tab,setTab]=useState<"faltas"|"reposicao">("faltas");
 const [copied,setCopied]=useState(false);
 const shortages=alerts.filter(a=>Number(a.shortage_quantity)>0);
 const low=alerts.filter(a=>Number(a.shortage_quantity)<=0);
 const incomplete=reviews.filter(o=>o.requires_review||!o.standard_meal_packaging);
 const unknown=shortages.filter(a=>a.estimated_cost==null).length;
 const estimate=shortages.reduce((s,a)=>s+(a.estimated_cost==null?0:Number(a.estimated_cost)),0);
 const data=tab==="faltas"?shortages:low;
 const groups=["Carnes e proteínas","Hortifruti","Mercearia e demais insumos","Embalagens"];
 const copyList=async()=>{
   const text=["NutriFit • Lista de compras (estimativa parcial)",...groups.flatMap(g=>data.filter(a=>group(a.category)===g).map(a=>g+" | "+a.name+": "+(tab==="faltas"?labelUnits(a,Number(a.shortage_quantity)):quantity(Number(a.current_quantity),a.unit))+(a.packages_to_buy&&a.purchase_pack_size?" | comprar "+quantity(Number(a.packages_to_buy)*Number(a.purchase_pack_size),a.unit):"")+(a.estimated_cost!=null&&tab==="faltas"?" | "+money(Number(a.estimated_cost)):""))),tab==="faltas"?"Subtotal estimado dos itens calculados: "+money(estimate):"",...incomplete.map(o=>o.order_code+": "+(o.review_reason||"Conferir embalagens")),"Conferir modelo do pote, receitas faltantes e preços; não é lançamento financeiro."].filter(Boolean).join("\n");
   try{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),2200)}catch{setCopied(false)}
 };
 return <div className="grid gap-4">
  <header className="rounded-3xl border border-[#6c722d]/50 bg-[#10130d] p-5 sm:p-6">
   <div className="flex items-center gap-2 text-[10px] font-black tracking-[.23em] uppercase text-[#a7b86a]"><img src="/images/nutrifit-logo-icon.svg" className="h-8 w-8" alt="NutriFit"/> Central de compras</div>
   <h2 className="mt-3 text-2xl font-black sm:text-3xl">O que precisamos <span className="text-[#FA5A0D]">comprar?</span></h2>
   <p className="mt-2 text-sm text-white/60">Pedidos em planejamento, faltas calculadas e reposição geral, sem repetir compras antigas.</p>
   {!available?<p role="alert" className="mt-4 rounded-xl bg-[#FA5A0D]/15 p-3 text-sm text-orange-200">Consulta indisponível ou parcial. Atualize os dados antes de comprar.</p>:<>
    <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
      <div className="rounded-2xl bg-red-500/10 p-3"><div className="text-xs text-red-200">Itens em falta</div><b className="text-2xl text-red-300">{shortages.length}</b></div>
      <div className="rounded-2xl bg-amber-500/10 p-3"><div className="text-xs text-amber-200">Fichas a conferir</div><b className="text-2xl text-amber-300">{incomplete.length}</b></div>
      <div className="col-span-2 rounded-2xl border border-[#6c722d]/40 bg-[#6c722d]/15 p-3 sm:col-span-1"><div className="text-xs text-[#d9e5a5]">Orçamento parcial estimado</div><b className="text-2xl text-[#d9e5a5]">{money(estimate)}</b><p className="text-[10px] text-white/50">{unknown>0?unknown+" item(ns) sem preço. ":""}Receitas e modelo de pote a validar.</p></div>
    </div>
    <p className="mt-3 text-xs text-white/45">Estimativa de compras, não despesa efetuada. Não inclui insumos sem ficha completa, potes sem modelo confirmado ou preços não cadastrados.</p>
   </>}
   <div className="mt-4 flex flex-wrap gap-2"><button onClick={onRefresh} className="min-h-11 rounded-xl bg-[#FA5A0D] px-4 text-sm font-black text-black">Atualizar dados</button><button onClick={onStock} className="min-h-11 rounded-xl border border-white/15 px-4 text-sm font-bold">Registrar compra / estoque</button></div>
  </header>
  {available&&<>
   {reviews.length>0&&<section className="rounded-2xl border border-white/10 p-4"><h3 className="font-black">Pedidos vinculados</h3><div className="mt-3 grid gap-2">{reviews.map(o=><button key={o.order_id} onClick={()=>onOrder(o.order_id)} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 p-3 text-left"><div><b>{o.order_code} · {o.item_count} itens</b><p className="mt-1 text-xs text-amber-200">{o.requires_review?o.review_reason:!o.standard_meal_packaging?"Conferir embalagens":"Ficha sem exceção cadastrada"}{o.pending_confirmation?" · Pedido a confirmar":""}</p></div><span className="text-xs font-bold text-[#a7b86a]">Abrir pedido →</span></button>)}</div></section>}
   <section className="rounded-2xl border border-white/10 p-4">
    <div className="grid grid-cols-2 gap-2"><button onClick={()=>setTab("faltas")} className={"min-h-11 rounded-xl p-2 text-sm font-black "+(tab==="faltas"?"bg-[#FA5A0D] text-black":"bg-white/5")}>Faltas • {shortages.length}</button><button onClick={()=>setTab("reposicao")} className={"min-h-11 rounded-xl p-2 text-sm font-black "+(tab==="reposicao"?"bg-[#6c722d] text-white":"bg-white/5")}>Reposição • {low.length}</button></div>
    <p className="mt-3 text-xs text-white/50">{tab==="faltas"?"Faltas calculadas dos pedidos atuais. Confirme antes de comprar.":"Itens no mínimo cadastrado. Reposição opcional, não demanda urgente de pedido."}</p>
    {data.length>0?<><div className="mt-3 flex justify-end"><button onClick={()=>void copyList()} className="min-h-10 rounded-lg border border-[#6c722d] px-3 text-xs font-bold text-[#d9e5a5]">{copied?"Lista copiada":"Copiar lista"}</button></div>
     {groups.map(g=>{const items=data.filter(a=>group(a.category)===g);return items.length>0&&<div key={g} className="mt-5"><h4 className="text-sm font-black uppercase tracking-wider text-[#a7b86a]">{g}</h4><div className="mt-2 grid gap-2 sm:grid-cols-2">{items.map(a=><article key={a.item_id} className="rounded-2xl border border-white/10 bg-[#11130e] p-4">
      <div className="flex justify-between gap-2"><b className="min-w-0 break-words leading-5">{a.name}</b><span className={"shrink-0 rounded-full px-2 py-1 text-[10px] font-bold "+(Number(a.shortage_quantity)>0?"bg-red-500/15 text-red-200":"bg-amber-500/15 text-amber-200")}>{Number(a.shortage_quantity)>0?"FALTA":"REPOR"}</span></div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs"><div><dt className="text-white/45">Saldo</dt><dd>{labelUnits(a,Number(a.current_quantity))}</dd></div><div><dt className="text-white/45">{tab==="faltas"?"Necessário":"Mínimo"}</dt><dd>{labelUnits(a,Number(tab==="faltas"?a.required_quantity:a.minimum_quantity))}</dd></div>{tab==="faltas"&&<><div><dt className="text-white/45">Faltante</dt><dd className="font-black text-orange-300">{labelUnits(a,Number(a.shortage_quantity))}</dd></div><div><dt className="text-white/45">Custo estimado</dt><dd className="font-black">{a.estimated_cost==null?"A conferir":money(Number(a.estimated_cost))}</dd></div></>}</dl>
      {tab==="faltas"&&a.packages_to_buy!=null&&a.purchase_pack_size!=null&&<p className="mt-2 text-xs text-white/60">Compra: {quantity(Number(a.packages_to_buy)*Number(a.purchase_pack_size),a.unit)}{Number(a.purchase_pack_size)>1?" (pacote fechado)":""}</p>}
      {!!a.order_codes?.length&&<p className="mt-2 text-[11px] text-white/45">{a.order_codes.join(" · ")}{a.pending_confirmation?" · a confirmar":""}</p>}
      {a.supplier&&<p className="mt-1 text-[11px] text-white/45">{a.supplier}</p>}
      </article>)}</div></div>})}</>:<p className="mt-5 rounded-xl bg-[#6c722d]/10 p-4 text-sm text-[#d9e5a5]">{tab==="faltas"?(incomplete.length?"Sem faltas calculáveis. Confira as fichas pendentes antes de comprar.":"Não há falta calculada para os pedidos atuais."):"Nenhuma recomendação de reposição."}</p>}
    </section>
  </>}
 </div>
}
