import { ArrowLeft, ArrowUpRight, Star } from "lucide-react";
import FiveView from "./view";

export const metadata = {
  title: "Combo Five Plus | NutriFit Juiz de Fora",
  description: "Duas marmitas, um suco, uma minibaguete e frutas da estação para uma rotina em movimento.",
  alternates: { canonical: "/combo-five-plus" }
};
const items = [
  ["Frango ao molho de mostarda", "Com purê de batata • Linha Fit, 350 g"],
  ["Carne de panela", "Arroz à primavera com milho, ervilha e cenoura"],
  ["Suco de 300 ml", "Escolha laranja ou abacaxi com hortelã"],
  ["Minibaguete de peito de peru", "Com cream cheese, tomate seco e alface"],
  ["Frutas da estação", "Uma porção de frutas frescas picadas"]
];
export default function FivePlus() {
  return <main className="min-h-screen bg-[#0c1009] text-white">
    <FiveView/>
    <div className="mx-auto max-w-5xl px-5 py-6">
      <a className="inline-flex min-h-12 items-center gap-3 font-bold" href="/#categorias"><ArrowLeft/> Voltar ao cardápio</a>
      <div className="mt-8 grid gap-8 md:mt-20 md:grid-cols-2">
        <header>
          <img width="76" height="76" src="/images/nutrifit-logo-icon.svg" alt="NutriFit"/>
          <p className="mt-6 flex items-center gap-2 font-bold text-[#c5df68]"><Star size={18}/> Lançamento</p>
          <h1 className="mt-3 text-5xl font-black tracking-tight sm:text-6xl">Combo <span className="block text-[#f47b0b]">Five Plus</span></h1>
          <p className="mt-5 max-w-xs text-xl">Alimentação para uma rotina em movimento.</p>
        </header>
        <div className="rounded-3xl bg-[#fafaf5] p-5 text-[#161c0d] sm:p-8">
          <h2 style={{color:"inherit"}} className="text-2xl font-black">O que vem no combo</h2>
          <ol>{items.map(([name,info],i)=><li key={name} className="flex gap-3 border-b border-black/10 py-4"><b className="text-[#56700d]">0{i+1}</b><div><h3 style={{color:"inherit"}} className="font-bold">{name}</h3><p className="text-sm text-[#475042]">{info}</p></div></li>)}</ol>
          <a className="mt-6 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[#f47b0b] p-3 text-center font-bold text-black" href="https://wa.me/5532998030038?text=Ol%C3%A1%21%20Quero%20consultar%20o%20pre%C3%A7o%20e%20a%20disponibilidade%20do%20Combo%20Five%20Plus.">Consultar no WhatsApp <ArrowUpRight/></a>
        </div>
      </div>
    </div>
  </main>
}
