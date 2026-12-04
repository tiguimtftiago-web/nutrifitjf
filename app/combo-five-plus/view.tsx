"use client";
import { useEffect, useState } from "react";
import { commerce } from "../storeEvents";
const SUPABASE_URL = "https://xdllpyqrbofszvallzxf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_txHW3n6PyIFEw7P4uLzETA_A4wSJHSJ";
export default function FiveView() {
  const [flavor,setFlavor]=useState("laranja");
  const [prices,setPrices]=useState<Record<string,number>>({});
  const [loading,setLoading]=useState(true);
  useEffect(() => {
    commerce("view_item", [{ name: "Combo Five Plus", line: "Combos" }]);
    let active=true;
    fetch(SUPABASE_URL+"/rest/v1/catalog_products?select=name,price&active=eq.true&line=eq.Five%20Plus",{headers:{apikey:SUPABASE_PUBLISHABLE_KEY},cache:"no-store"}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(rows=>{if(!active)return;const next:Record<string,number>={};for(const row of rows){const price=Number(row.price);if(!Number.isFinite(price)||price<=0)continue;if(row.name==="Combo Five Plus — Laranja")next.laranja=price;if(row.name==="Combo Five Plus — Abacaxi com Hortelã")next.abacaxi=price;}setPrices(next)}).catch(()=>{}).finally(()=>{if(active)setLoading(false)});
    return ()=>{active=false};
  }, []);
  const price=prices[flavor];
  return <div className="mt-6 space-y-4">
    <label className="block font-bold">Escolha seu suco<select value={flavor} onChange={e=>setFlavor(e.target.value)} className="mt-2 block w-full rounded-xl border border-black/20 bg-(--shop-base) text-white p-3 text-base"><option value="laranja">Laranja</option><option value="abacaxi">Abacaxi com hortelã</option></select></label>
    <p className="text-3xl font-black">{price ? price.toLocaleString("pt-BR",{style:"currency",currency:"BRL"}) : loading ? "Carregando…" : "Indisponível"}</p>
    <p className="text-sm">Frete calculado pelo CEP, conforme a tabela oficial NutriFit.</p>
    <button disabled={!price} onClick={()=>window.location.assign("/?five="+flavor)} className="w-full min-h-14 rounded-2xl bg-(--shop-orange) p-3 font-black text-black disabled:opacity-50">Comprar agora</button>
  </div>;
}
