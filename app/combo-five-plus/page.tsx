import { ArrowLeft, Star } from "lucide-react";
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
  return <main className="nf-store min-h-screen bg-(--shop-panel) text-white">
    <div className="mx-auto max-w-5xl px-5 py-6">
      <a className="inline-flex min-h-12 items-center gap-3 font-bold" href="/#categorias"><ArrowLeft/> Voltar ao cardápio</a>
      <div className="mt-8 grid gap-8 md:mt-20 md:grid-cols-2">
        <header>
          <img width="76" height="76" src="/images/nf-loja.svg" alt="NutriFit"/>
          <p className="mt-6 flex items-center gap-2 font-bold text-(--shop-leaf)"><Star size={18}/> Lançamento</p>
          <h1 className="mt-3 text-5xl font-black tracking-tight sm:text-6xl">Combo <span className="block text-(--shop-apricot)">Five Plus</span></h1>
          <p className="mt-5 max-w-xs text-xl">Alimentação para uma rotina em movimento.</p>
        </header>
        <div className="nf-pack rounded-3xl p-5 sm:p-8">
          <h2 style={{color:"inherit"}} className="text-2xl font-black">O que vem no combo</h2>
          <ol>{items.map(([name,info],i)=><li key={name} className="flex gap-3 border-b border-white/15 py-4"><b className="text-(--shop-leaf)">0{i+1}</b><div><h3 style={{color:"inherit"}} className="font-bold">{name}</h3><p className="text-sm text-(--shop-leaf)">{info}</p></div></li>)}</ol>
          <FiveView/>
        </div>
      </div>
    </div>
  </main>
}
