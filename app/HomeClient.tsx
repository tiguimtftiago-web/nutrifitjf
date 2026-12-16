"use client";


import { commerce, preview } from "./storeEvents";
import { countWeek, GUIDED_COMBO_SIZES, suggestedWeek, WEEK_DAYS, weekIsAvailable, weeklyOptions } from "./weekly-combo";
import { Pause, Play, ChevronLeft, ChevronRight, House, LayoutGrid, Sandwich, CupSoda, Boxes, Star, Package, CookingPot } from "lucide-react";
import { activeComboPrices } from "../supabase/functions/_shared/combo-prices";
import { ANALYTICS_CONSENT_KEY, ANALYTICS_CONSENT_EVENT } from "./components/analytics-consent-keys";
import Image from "next/image";
import CustomerReviews from "./components/customer-reviews";
import { useEffect, useRef, useState } from "react";
import { track } from "@vercel/analytics";
import { ArrowRight, Check, MessageCircle, Salad, ChartPie, ShoppingBag, MapPin, Truck, Building2, HelpCircle, Plus, Minus, RotateCcw, Loader2, Search, UserRound, ShoppingCart, ChevronDown, ChevronUp, X, Apple, Dumbbell, ClipboardCheck, ChefHat, Leaf, HeartPulse, FlaskConical, Menu, Share2 } from "lucide-react";

const categories = [
  ["Todos","#destaques",LayoutGrid,""], ["Fit","#cardapio",Leaf,"350 g"],
  ["Performance","#performance",Dumbbell,"450 g"], ["Tradicional","#tradicional",CookingPot,"500 g"],
  ["Saladas","#saladas",Salad,"350 g"], ["Sucos","#sucos",CupSoda,""],
  ["Sanduíches","#sanduiches",Sandwich,""], ["Snack Box","#snack-box",Package,""],
  ["Combos","#combos",Boxes,""], ["Combo Five Plus","/combo-five-plus",Star,""]
] as const;

function reveal(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  if (id === "snack-box") {
    target.querySelector("dialog")?.showModal();
    return;
  }
  if (target instanceof HTMLDetailsElement) target.open = true;
  target.dispatchEvent(new Event("nf:open"));
  requestAnimationFrame(() => {
    target.tabIndex = -1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:"start"});
  });
}

function useStorefront() {
  useEffect(() => {
    const open = () => reveal(location.hash.slice(1));
    if(location.hash) open();
    window.addEventListener("hashchange",open);
    const seen = new Set<string>();
    const observer = new IntersectionObserver(entries => {
      for(const entry of entries) {
        const { item, line } = (entry.target as HTMLElement).dataset;
        if(entry.intersectionRatio < .45 || !item || !line || seen.has(line+item) || !hasAnalyticsConsent()) continue;
        seen.add(line+item);
        commerce("view_item", [{name:item,line}]);
      }
    }, {threshold:.45});
    const watch = (root: Element) => {
      if(root.matches("[data-item]")) observer.observe(root);
      root.querySelectorAll("[data-item]").forEach(el=>observer.observe(el));
    };
    const scan = () => { observer.disconnect(); watch(document.body); };
    scan();
    const changes = new MutationObserver(records => records.forEach(record => {
      if(record.type==="attributes") {observer.unobserve(record.target as Element); watch(record.target as Element);}
      record.addedNodes.forEach(node=>{if(node instanceof Element) watch(node)});
      record.removedNodes.forEach(node=>{if(node instanceof Element) {
        observer.unobserve(node);
        node.querySelectorAll("[data-item]").forEach(el=>observer.unobserve(el));
      }});
    }));
    changes.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-item"]});
    window.addEventListener(ANALYTICS_CONSENT_EVENT,scan);
    return () => {
      changes.disconnect(); observer.disconnect();
      window.removeEventListener("hashchange",open);
      window.removeEventListener(ANALYTICS_CONSENT_EVENT,scan);
    };
  },[]);
}

const whatsapp =
  "https://wa.me/5532998030038?text=Ol%C3%A1%20Nutrifit!%20Quero%20fazer%20um%20pedido.";

const whatsappOrder = (text: string) =>
  `https://wa.me/5532998030038?text=${encodeURIComponent(text)}`;

// Preencha com a chave Pix oficial da Nutrifit quando estiver definida.
const PIX_KEY = "64.776.469/0001-08";

const instagram = "https://www.instagram.com/nutrifit_jf/";
const pinterest = "https://pin.it/m42w2X7UX";
const SUPABASE_URL = "https://xdllpyqrbofszvallzxf.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_txHW3n6PyIFEw7P4uLzETA_A4wSJHSJ";



const hasAnalyticsConsent = () => {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ANALYTICS_CONSENT_KEY) === "accepted";
  } catch {
    return false;
  }
};

const getConsentedAcquisitionValue = (key: string) => {
  if (!hasAnalyticsConsent()) return null;
  try {
    return window.localStorage.getItem(key) || null;
  } catch {
    return null;
  }
};

const trackClick = (event: string, source: string) => {
  if (preview || !hasAnalyticsConsent()) return;
  track(event);
  if (typeof window !== "undefined" && event !== "site_visit") {
    void fetch(SUPABASE_URL + "/rest/v1/acquisition_events", {
      method: "POST",
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
      keepalive: true,
      body: JSON.stringify({
        event,
        source,
        page: window.location.pathname,
        metadata: {
          campaign: getConsentedAcquisitionValue("nutrifit_acquisition_campaign"),
          medium: getConsentedAcquisitionValue("nutrifit_acquisition_medium"),
          content: getConsentedAcquisitionValue("nutrifit_acquisition_content"),
        },
      }),
    }).catch(() => {});
  }
};

const getAcquisitionData = () => {
  if (typeof window === "undefined") return { source: "direct", campaign: "", medium: "", content: "" };
  const params = new URLSearchParams(window.location.search);
  const explicitSource = params.get("utm_source") || params.get("source") || "";
  const referrer = document.referrer.toLowerCase();
  const source = (explicitSource || (
    referrer.includes("instagram.com") ? "instagram" :
    referrer.includes("facebook.com") || referrer.includes("fb.com") ? "facebook" :
    referrer.includes("tiktok.com") ? "tiktok" :
    referrer.includes("google.") ? "google" : "direct"
  )).toLowerCase();
  return {
    source,
    campaign: (params.get("utm_campaign") || "").trim(),
    medium: (params.get("utm_medium") || "").trim(),
    content: (params.get("utm_content") || "").trim(),
  };
};
const getAcquisitionSource = () => getAcquisitionData().source;

type Product = { id?: string;
  name: string;
  line: string;
  weight: string;
  price: string;
  description: string;
  image: string;
  crop?: string;
  comingSoon?: boolean;
  category?: string;
  premiumSurcharge?: number;
};

const FIT_SPRITE = "/images/nutrifit-fit-350-sprite.jpg";

const functionalJuices = [
  ["Energy","/images/page-36.jpg"],
  ["Green","/images/page-37.jpg"],
  ["Pink","/images/page-38.jpg"],
  ["Sun","/images/page-39.jpg"],
  ["Purple","/images/page-40.jpg"],
  ["Glow","/images/page-41.jpg"],
];
const naturalJuices = [
  ["Suco de Laranja","/images/page-42.jpg"],
  ["Laranja com Acerola","/images/page-43.jpg"],
  ["Abacaxi com Hortelã","/images/page-44.jpg"],
];

const juiceFlavors: Array<{ name: string; image: string; description: string; ingredients: string[]; highlights: string[]; line: string }> = [
  { name: "Suco de Laranja", image: "/images/page-42.jpg", description: "Clássico cítrico, com sabor fresco de laranja natural.", ingredients: ["Laranja natural"], highlights: ["Sabor cítrico", "Feito com fruta", "Refrescante"], line: "SUCOS" },
  { name: "Green", image: "/images/page-37.jpg", description: "Maçã, pepino, limão, gengibre e hortelã em uma combinação cítrica e herbal.", ingredients: ["Maçã", "Pepino", "Limão", "Gengibre", "Hortelã", "Água"], highlights: ["Notas cítricas", "Toque de hortelã", "Perfil refrescante"], line: "SUCOS" },
  { name: "Abacaxi com Hortelã", image: "/images/page-44.jpg", description: "Abacaxi com um toque herbal e refrescante de hortelã.", ingredients: ["Abacaxi", "Hortelã", "Água"], highlights: ["Sabor tropical", "Toque herbal", "Refrescante"], line: "SUCOS" },
  { name: "Energy", image: "/images/page-36.jpg", description: "Beterraba, laranja, maçã e limão em um perfil frutado e cítrico.", ingredients: ["Beterraba", "Laranja", "Maçã", "Limão"], highlights: ["Frutado e cítrico", "Mistura de frutas", "Cor intensa"], line: "SUCOS" },
  { name: "Purple", image: "/images/page-40.jpg", description: "Uva, morango, maçã e limão em uma combinação frutada e vibrante.", ingredients: ["Uva", "Morango", "Maçã", "Limão"], highlights: ["Sabor marcante", "Notas frutadas", "Cor intensa"], line: "SUCOS" },
  { name: "Glow", image: "/images/page-41.jpg", description: "Laranja, limão, gengibre e cúrcuma em um perfil cítrico e aromático.", ingredients: ["Laranja", "Limão", "Gengibre", "Cúrcuma"], highlights: ["Cítrico e aromático", "Gengibre e cúrcuma", "Sabor vibrante"], line: "SUCOS" },
  { name: "Pink", image: "/images/page-38.jpg", description: "Morango, beterraba, laranja e limão em uma combinação frutada e cítrica.", ingredients: ["Morango", "Beterraba", "Laranja", "Limão"], highlights: ["Sabor frutado", "Toque cítrico", "Cor rosada intensa"], line: "SUCOS" },
  { name: "Sun", image: "/images/page-39.jpg", description: "Abacaxi, maracujá, laranja e gengibre em uma mistura tropical e aromática.", ingredients: ["Abacaxi", "Maracujá", "Laranja", "Gengibre"], highlights: ["Tropical e aromático", "Acidez agradável", "Gengibre suave"], line: "SUCOS" },
  { name: "Laranja com Acerola", image: "/images/page-43.jpg", description: "Duas frutas cítricas em uma combinação de sabor intenso e fresco.", ingredients: ["Laranja", "Acerola", "Água"], highlights: ["Sabor cítrico", "Duas frutas", "Refrescante"], line: "SUCOS" },
];

const juiceIngredientNotes: Record<string, string> = {
  "Laranja": "Fornece carboidratos e pode contribuir com vitamina C; o teor depende da fruta e do preparo.",
  "Laranja natural": "Fornece carboidratos e pode contribuir com vitamina C; o teor depende da fruta e do preparo.",
  "Acerola": "Fruta conhecida pelo teor de vitamina C; a quantidade final depende da matéria-prima e da receita.",
  "Limão": "Acrescenta acidez e pode contribuir com vitamina C.",
  "Maçã": "Fornece carboidratos; parte das fibras é mantida quando a polpa não é descartada.",
  "Pepino": "Tem alto teor de água e contribui para o perfil leve e refrescante.",
  "Gengibre": "Acrescenta aroma e sabor característico; sua presença não comprova efeito terapêutico.",
  "Cúrcuma": "Acrescenta cor e compostos vegetais; não deve ser apresentada como tratamento.",
  "Hortelã": "Acrescenta aroma herbal e frescor.",
  "Água": "Ajusta a diluição e o volume final da bebida.",
  "Abacaxi": "Fornece carboidratos e pode contribuir com vitamina C.",
  "Beterraba": "Contribui com carboidratos, folato e pigmentos naturais.",
  "Uva": "Fornece carboidratos e compostos vegetais naturais.",
  "Morango": "Pode contribuir com vitamina C e outros compostos vegetais.",
  "Cenoura": "Contém carotenoides, incluindo beta-caroteno.",
  "Maracujá": "Acrescenta aroma e acidez; a contribuição de fibras depende do processamento."
};

type JuiceRecipeLine = { ingredient: string; quantity: string };
type JuiceNutritionEstimate = { kcal: number; carbs: number; protein: number; fat: number; fiber: number };
type JuiceRecipeInfo = { recipe: JuiceRecipeLine[]; waterNote: string; estimate500: JuiceNutritionEstimate; highlights: string[]; profile: string };

const juiceRecipeData: Record<string, JuiceRecipeInfo> = {
  "Suco de Laranja": {
    recipe: [{ ingredient: "Suco de laranja natural", quantity: "500 ml" }],
    waterNote: "Sem adição de açúcar na formulação-base.",
    estimate500: { kcal: 185, carbs: 42.5, protein: 3.5, fat: 0.5, fiber: 1.0 },
    highlights: ["Carboidratos naturalmente presentes", "Pode contribuir com vitamina C"],
    profile: "Bebida cítrica feita com suco de laranja natural."
  },
  "Green": {
    recipe: [{ ingredient: "Maçã com casca, sem sementes", quantity: "150 g" }, { ingredient: "Pepino com casca", quantity: "100 g" }, { ingredient: "Suco de limão Tahiti", quantity: "20 ml" }, { ingredient: "Gengibre fresco", quantity: "2 g" }, { ingredient: "Hortelã", quantity: "4 g" }, { ingredient: "Água filtrada", quantity: "aprox. 300 ml; completar até 500 ml" }],
    waterNote: "Estimativa calculada considerando a polpa mantida, sem coar e sem açúcar adicionado.",
    estimate500: { kcal: 102, carbs: 27.1, protein: 1.4, fat: 0.2, fiber: 3.3 },
    highlights: ["Perfil leve e refrescante", "Carboidratos provenientes principalmente da maçã"],
    profile: "Maçã como base, com limão, pepino, hortelã e gengibre em segundo plano."
  },
  "Abacaxi com Hortelã": {
    recipe: [{ ingredient: "Abacaxi", quantity: "250 g" }, { ingredient: "Hortelã", quantity: "5 g" }, { ingredient: "Água filtrada", quantity: "aprox. 245 ml; completar até 500 ml" }],
    waterNote: "Estimativa calculada considerando a polpa mantida, sem coar e sem açúcar adicionado.",
    estimate500: { kcal: 125, carbs: 29.4, protein: 1.9, fat: 0.3, fiber: 2.8 },
    highlights: ["Perfil tropical", "Carboidratos naturalmente presentes no abacaxi"],
    profile: "Abacaxi com um toque herbal de hortelã."
  },
  "Energy": {
    recipe: [{ ingredient: "Laranja descascada, sem sementes", quantity: "220 g" }, { ingredient: "Maçã com casca, sem sementes", quantity: "120 g" }, { ingredient: "Beterraba crua", quantity: "45 g" }, { ingredient: "Suco de limão Tahiti", quantity: "15 ml" }, { ingredient: "Água filtrada", quantity: "aprox. 260 ml; completar até 500 ml" }],
    waterNote: "Estimativa calculada considerando a polpa mantida, sem coar e sem açúcar adicionado.",
    estimate500: { kcal: 173, carbs: 43.8, protein: 3.3, fat: 0.3, fiber: 4.9 },
    highlights: ["Combinação frutada e cítrica", "Beterraba contribui com folato"],
    profile: "Laranja e maçã dão base frutada; a beterraba fica moderada."
  },
  "Purple": {
    recipe: [{ ingredient: "Uva sem sementes", quantity: "160 g" }, { ingredient: "Morango", quantity: "90 g" }, { ingredient: "Maçã com casca, sem sementes", quantity: "120 g" }, { ingredient: "Suco de limão Tahiti", quantity: "15 ml" }, { ingredient: "Água filtrada", quantity: "aprox. 230 ml; completar até 500 ml" }],
    waterNote: "Estimativa calculada considerando a polpa mantida, sem coar e sem açúcar adicionado.",
    estimate500: { kcal: 182, carbs: 47.2, protein: 2.3, fat: 0.6, fiber: 4.6 },
    highlights: ["Perfil frutado", "Carboidratos provenientes principalmente das frutas"],
    profile: "Uva e maçã dão corpo e doçura natural; o limão realça o sabor."
  },
  "Glow": {
    recipe: [{ ingredient: "Laranja descascada, sem sementes", quantity: "300 g" }, { ingredient: "Suco de limão Tahiti", quantity: "15 ml" }, { ingredient: "Gengibre fresco", quantity: "2 g" }, { ingredient: "Cúrcuma fresca", quantity: "3 g" }, { ingredient: "Água filtrada", quantity: "aprox. 230 ml; completar até 500 ml" }],
    waterNote: "Estimativa calculada considerando a polpa mantida, sem coar e sem açúcar adicionado.",
    estimate500: { kcal: 118, carbs: 28.5, protein: 2.8, fat: 0.4, fiber: 2.5 },
    highlights: ["Perfil cítrico e aromático", "Gengibre e cúrcuma usados como ingredientes de sabor"],
    profile: "Laranja com limão, gengibre e cúrcuma em segundo plano."
  },
  "Pink": {
    recipe: [{ ingredient: "Morango", quantity: "120 g" }, { ingredient: "Laranja descascada, sem sementes", quantity: "220 g" }, { ingredient: "Beterraba crua", quantity: "35 g" }, { ingredient: "Suco de limão Tahiti", quantity: "15 ml" }, { ingredient: "Água filtrada", quantity: "aprox. 250 ml; completar até 500 ml" }],
    waterNote: "Estimativa calculada considerando a polpa mantida, sem coar e sem açúcar adicionado.",
    estimate500: { kcal: 137, carbs: 32.7, protein: 3.8, fat: 0.6, fiber: 5.0 },
    highlights: ["Morango e laranja em destaque", "Beterraba contribui com pigmentos naturais"],
    profile: "Frutado e cítrico, com a beterraba em quantidade moderada."
  },
  "Sun": {
    recipe: [{ ingredient: "Abacaxi", quantity: "170 g" }, { ingredient: "Laranja descascada, sem sementes", quantity: "160 g" }, { ingredient: "Polpa de maracujá", quantity: "35 g" }, { ingredient: "Gengibre fresco", quantity: "2 g" }, { ingredient: "Água filtrada", quantity: "aprox. 220 ml; completar até 500 ml" }],
    waterNote: "Estimativa calculada considerando a polpa mantida, sem coar e sem açúcar adicionado.",
    estimate500: { kcal: 168, carbs: 38.6, protein: 3.3, fat: 1.1, fiber: 3.4 },
    highlights: ["Perfil tropical e aromático", "Acidez proveniente das frutas"],
    profile: "Abacaxi e laranja sustentam o sabor; maracujá e gengibre dão aroma."
  },
  "Laranja com Acerola": {
    recipe: [{ ingredient: "Suco de laranja natural", quantity: "350 ml" }, { ingredient: "Acerola", quantity: "120 g" }, { ingredient: "Água filtrada", quantity: "aprox. 50 ml; ajustar ao volume final" }],
    waterNote: "Estimativa calculada a partir da formulação-base; validar volume final e se a polpa é coada.",
    estimate500: { kcal: 169, carbs: 39.4, protein: 3.5, fat: 0.6, fiber: 2.5 },
    highlights: ["Combinação de frutas cítricas", "A acerola é conhecida pelo teor de vitamina C"],
    profile: "Laranja e acerola com sabor cítrico intenso."
  }
};

function JuiceNutritionDetails({ flavor, compact = false }: {
  flavor: { name: string; ingredients: string[]; description: string; highlights: string[] };
  compact?: boolean;
}) {
  const data = juiceRecipeData[flavor.name];
  const nutrients = [
    { label: "Energia", unit: "kcal", value: data?.estimate500.kcal ?? 0 },
    { label: "Carboidratos", unit: "g", value: data?.estimate500.carbs ?? 0 },
    { label: "Proteínas", unit: "g", value: data?.estimate500.protein ?? 0 },
    { label: "Gorduras totais", unit: "g", value: data?.estimate500.fat ?? 0 },
    { label: "Fibras alimentares", unit: "g", value: data?.estimate500.fiber ?? 0 }
  ];
  const fmt = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <details className={`group rounded-xl border border-(--shop-olive)/25 bg-black/30 ${compact ? "mt-2" : "mt-3"}`}>
      <summary className={`flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[.04] ${compact ? "text-[10px]" : "text-xs"}`}>
        <span className="min-w-0">
          <span className="block font-black text-white">Ingredientes e perfil nutricional</span>
          <span className="mt-0.5 block text-[10px] font-medium text-(--shop-leaf)">Receita-base de {flavor.name}</span>
        </span>
        <span className="shrink-0 text-lg font-bold text-(--shop-apricot) transition group-open:rotate-180">⌄</span>
      </summary>
      <div className="max-h-[46vh] touch-pan-y space-y-3 overflow-y-auto overscroll-contain border-t border-white/10 px-3 py-3 [scrollbar-color:#86a51d_#111] [scrollbar-width:thin]">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.14em] text-(--shop-apricot)">Estimativa nutricional preliminar</p>
          <p className="mt-1 text-[10px] leading-4 text-white/65">Valores estimados a partir de composição média dos ingredientes da receita-base, por rendimento de 500 ml, sem açúcar adicionado e assumindo que a polpa não é coada. Não são laudo laboratorial nem tabela nutricional legal validada.</p>
          <div className="mt-2 overflow-hidden rounded-lg border border-white/10">
            <div className="grid grid-cols-[1fr_auto_auto] gap-2 bg-white/[.07] px-2.5 py-2 text-[9px] font-black uppercase text-white/75"><span>Nutriente</span><span className="text-right">300 ml</span><span className="text-right">500 ml</span></div>
            {nutrients.map((nutrient,index)=>(
              <div key={nutrient.label} className={`grid grid-cols-[1fr_auto_auto] gap-2 px-2.5 py-2 text-[10px] ${index % 2 === 0 ? "bg-white/[.04]" : "bg-transparent"}`}>
                <span className="text-white/85">{nutrient.label}</span>
                <span className="text-right font-bold text-(--shop-leaf)">{fmt(nutrient.value*0.6)} {nutrient.unit}</span>
                <span className="text-right font-bold text-(--shop-leaf)">{fmt(nutrient.value)} {nutrient.unit}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-4 text-white/60">{data?.waterNote || "Formulação-base a validar."} Açúcares totais, sódio, micronutrientes e valores finais devem ser confirmados com a receita efetivamente produzida antes de uso em rotulagem oficial.</p>
        </div>
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.14em] text-(--shop-leaf)">Ingredientes por receita-base de 500 ml</p>
          <div className="mt-2 overflow-hidden rounded-lg border border-white/10">
            {(data?.recipe || flavor.ingredients.map(ingredient => ({ingredient,quantity:"Quantidade a confirmar"}))).map((line,index)=>(
              <div key={line.ingredient} className={`grid grid-cols-[1fr_auto] gap-3 px-2.5 py-2 text-[10px] ${index % 2 === 0 ? "bg-white/[.04]" : "bg-transparent"}`}>
                <span className="text-white/85">{line.ingredient}</span><span className="text-right font-bold text-(--shop-leaf)">{line.quantity}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.14em] text-(--shop-leaf)">Características dos ingredientes</p>
          <div className="mt-2 divide-y divide-white/10">
            {flavor.ingredients.map((ingredient) => (
              <div key={ingredient} className="grid grid-cols-[minmax(84px,.7fr)_1.3fr] gap-3 py-2 text-[11px] leading-4">
                <span className="font-bold text-white">{ingredient}</span>
                <span className="text-white/70">{juiceIngredientNotes[ingredient] || "Contribui para o sabor e a composição da bebida; a contribuição nutricional depende da quantidade utilizada."}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.14em] text-(--shop-apricot)">Perfil do sabor</p>
          <p className="mt-1 text-[11px] leading-4 text-white/80">{data?.profile || flavor.description}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">{(data?.highlights || flavor.highlights).map(highlight=><span key={highlight} className="rounded-full border border-(--shop-olive)/30 bg-(--shop-olive)/10 px-2 py-1 text-[9px] font-semibold text-white/90">{highlight}</span>)}</div>
        </div>
        <p className="text-[10px] leading-4 text-white/50">Estas informações descrevem ingredientes e composição alimentar; não prometem prevenção, tratamento ou cura de doenças. Os dados variam conforme a matéria-prima e o preparo. Fonte de referência para estimativas: TBCA/USP; validar a receita e a rotulagem com profissional responsável antes de divulgar como informação oficial.</p>
      </div>
    </details>
  );
}

function JuiceFlavorCard({
  flavor,
  onAdd,
  catalogProducts,
  catalogReady,
}: {
  flavor: { name: string; image: string; description: string; ingredients: string[]; highlights: string[]; line: string };
  onAdd: (product: Product) => void;
  catalogProducts: Product[];
  catalogReady: boolean;
}) {
  const [size, setSize] = useState<"500 ml" | "300 ml">("500 ml");
  const findProduct = (value: "500 ml" | "300 ml") => catalogProducts.find((product) => product.name === `${flavor.name} — ${value}`);
  const product = findProduct(size);

  return (
    <article className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
      <div className="aspect-[4/3] overflow-hidden bg-black">
        <img src={flavor.image} alt={`Suco Nutrifit ${flavor.name}`} loading="lazy" className="h-full w-full object-cover transition duration-300 hover:scale-105" />
      </div>
      <div className="p-4">
        <h3 className="font-black">{flavor.name}</h3>
        <p className="mt-1 text-xs text-white/45">{flavor.description}</p>
        <JuiceNutritionDetails flavor={flavor} />
        <div className="mt-4 grid grid-cols-2 gap-2" aria-label={`Escolha o tamanho do suco ${flavor.name}`}>
          {(["500 ml", "300 ml"] as const).map((value) => {
            const catalogProduct = findProduct(value);
            return (
              <button
                key={value}
                type="button"
                disabled={!catalogReady || !catalogProduct}
                aria-pressed={size === value}
                onClick={() => setSize(value)}
                className={`rounded-xl border px-3 py-3 text-left transition disabled:opacity-40 ${size === value ? "border-(--shop-orange) bg-(--shop-orange)/15" : "border-white/10 bg-white/[.03]"}`}
              >
                <span className="block text-sm font-black">{value}</span>
                <span className={`mt-1 block text-sm font-black ${size === value ? "text-(--shop-apricot)" : "text-white/70"}`}>{catalogProduct?.price || "Indisponível"}</span>
              </button>
            );
          })}
        </div>
        <button type="button" disabled={!catalogReady || !product} onClick={() => { if (product) onAdd(product); }} className="mt-3 w-full rounded-full bg-(--shop-orange) px-4 py-3 font-black text-black transition hover:bg-orange-400 disabled:opacity-40">
          Adicionar {size} ao carrinho
        </button>
      </div>
    </article>
  );
}

type ComplementOption = {
  name: string;
  category: "SUCOS" | "SANDUÍCHES" | "FRUTAS";
  description: string;
  price: number | null;
  image?: string;
  emoji: string;
};

const DELIVERY_FREE_FROM = 20;
const MIN_ORDER_VALUE = 50;

function formatCepInput(raw:string){
  const digits=raw.replace(/\D/g,"").slice(0,8);
  return digits.length>5?digits.slice(0,5)+"-"+digits.slice(5):digits;
}

function formatPhoneInput(raw: string) {
  const digits = raw.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits.length ? "(" + digits : "";
  if (digits.length <= 6) return "(" + digits.slice(0, 2) + ") " + digits.slice(2);
  if (digits.length <= 10) return "(" + digits.slice(0, 2) + ") " + digits.slice(2, 6) + "-" + digits.slice(6);
  return "(" + digits.slice(0, 2) + ") " + digits.slice(2, 7) + "-" + digits.slice(7);
}

type DeliveryResult = {
  zone: string;
  fee: number;
  neighborhood: string;
};

type SavedDelivery = {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  zone: string;
  fee: number;
  savedAt: number;
};

type DeliveryFeeRow = {
  neighborhood: string;
  normalized_name: string;
  zone_number: number;
  delivery_fee: number | string;
};
type DeliveryFeeState = { fees: DeliveryFeeRow[]; status: "loading" | "ready" | "error" };

const normalizeText = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

function useDeliveryFees(): DeliveryFeeState {
  const [state, setState] = useState<DeliveryFeeState>({ fees: [], status: "loading" });
  useEffect(() => {
    let active = true;
    const loadFees = async () => {
      try {
        const response = await fetch(
          SUPABASE_URL + "/rest/v1/delivery_neighborhood_fees?select=neighborhood,normalized_name,zone_number,delivery_fee&active=eq.true&order=zone_number.asc,neighborhood.asc",
          { headers: { apikey: SUPABASE_PUBLISHABLE_KEY }, cache: "no-store" },
        );
        if (!response.ok) throw new Error("Não foi possível carregar as taxas de entrega.");
        const rows = await response.json() as DeliveryFeeRow[];
        const fees = rows.filter((row) => row.neighborhood && row.normalized_name && Number(row.zone_number) >= 1 && Number(row.zone_number) <= 4 && Number(row.delivery_fee) > 0);
        if (!fees.length) throw new Error("A tabela de entrega está vazia.");
        if (active) setState({ fees, status: "ready" });
      } catch {
        if (active) setState({ fees: [], status: "error" });
      }
    };
    void loadFees();
    return () => { active = false; };
  }, []);
  return state;
}

const findDelivery = (neighborhood: string, fees: DeliveryFeeRow[]): DeliveryResult | null => {
  const normalized = normalizeText(neighborhood);
  const match = fees.find((item) => item.normalized_name === normalized || normalizeText(item.neighborhood) === normalized);
  return match ? { zone: `Zona ${match.zone_number}`, fee: Number(match.delivery_fee), neighborhood } : null;
};

const DELIVERY_STORAGE_KEY = "nutrifit_delivery_quote_v2";
const DELIVERY_STORAGE_TTL = 24 * 60 * 60 * 1000;

const money = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const parseMoney = (value: string) => Number(value.replace(/[^0-9,]/g, "").replace(/\./g, "").replace(",", "."));

type OrderItem = { name: string; line: string; weight: string; price: number; quantity: number };

const itemLineLabel = (line: string) => {
  const labels: Record<string, string> = { FIT: "Fit 350 g", PERFORMANCE: "Performance 450 g", TRADICIONAL: "Tradicional 500 g" };
  return labels[line] || line;
};


const comboOptions = [
  { line: "FIT", weight: "350 g" },
  { line: "PERFORMANCE", weight: "450 g" },
  { line: "TRADICIONAL", weight: "500 g" },
] as const;

type CatalogComboPriceMap = Record<string, Record<number, number>>;
type CatalogLoadStatus = "loading" | "ready" | "error";
type CatalogComboPriceState = { prices: CatalogComboPriceMap; status: CatalogLoadStatus };
type CatalogProductRow = {
  id?: string;
  name: string;
  line: string | null;
  size_grams: number | null;
  price: number | string;
  description: string | null;
  image_url: string | null;
  category: string;
  sort_order: number;
  premium_surcharge?: number | string | null;
};

function useCatalogComboPrices(retry=0): CatalogComboPriceState {
  const [state, setState] = useState<CatalogComboPriceState>({ prices: {}, status: "loading" });
  useEffect(() => {
    let active = true;
    const loadPrices = async () => {
      try {
        const response = await fetch(
          SUPABASE_URL + "/rest/v1/catalog_combos?select=name,quantity,price&active=eq.true",
          { headers: { apikey: SUPABASE_PUBLISHABLE_KEY }, cache: "no-store" },
        );
        if (!response.ok) throw new Error("Não foi possível carregar os preços dos combos.");
        const rows = await response.json();
        const next = activeComboPrices(rows);
        if (!Object.values(next).some((line) => Object.keys(line).length > 0)) throw new Error("O catálogo de combos não retornou preços válidos.");
        if (active) setState({ prices: next, status: "ready" });
      } catch {
        if (active) setState({ prices: {}, status: "error" });
      }
    };
    setState({prices:{},status:"loading"});
    void loadPrices();
    return () => { active = false; };
  }, [retry]);
  return state;
}

function useCatalogProducts(retry=0): { products: Product[]; status: CatalogLoadStatus } {
  const [state, setState] = useState<{ products: Product[]; status: CatalogLoadStatus }>({ products: [], status: "loading" });
  useEffect(() => {
    let active = true;
    const loadProducts = async () => {
      try {
        const response = await fetch(
          SUPABASE_URL + "/rest/v1/catalog_products?select=id,name,line,size_grams,price,description,image_url,category,sort_order,premium_surcharge&active=eq.true&category=in.(marmita,salada,suco,sanduiche,fruta,complemento)&order=sort_order.asc,name.asc",
          { headers: { apikey: SUPABASE_PUBLISHABLE_KEY }, cache: "no-store" },
        );
        if (!response.ok) throw new Error("Não foi possível carregar o catálogo.");
        const rows = await response.json() as CatalogProductRow[];
        const products = rows
          .filter((row) => row.name && row.line && Number(row.price) > 0)
          .map((row) => {
            const category = row.category;
            const line = category === "marmita" || category === "salada"
              ? String(row.line).toUpperCase()
              : category === "suco" ? "SUCOS"
              : category === "sanduiche" ? "SANDUÍCHES"
              : category === "fruta" ? "FRUTAS"
              : String(row.line).toUpperCase();
            const weight = category === "suco" && row.size_grams
              ? `${row.size_grams} ml`
              : category === "sanduiche" ? "1 un"
              : category === "fruta" ? "porção"
              : category === "complemento" && row.line === "Snack Box" ? "1 kit"
              : row.size_grams ? `${row.size_grams} g` : "porção";
            return {
              id: row.id,
              name: row.name,
              line,
              weight,
              price: money(Number(row.price)),
              description: row.description || "",
              image: row.image_url || "",
              category,
              premiumSurcharge: Number(row.premium_surcharge ?? 0),
            };
          });
        if (!products.length) throw new Error("O catálogo não retornou produtos ativos válidos.");
        if (active) setState({ products, status: "ready" });
      } catch {
        if (active) setState({ products: [], status: "error" });
      }
    };
    setState({products:[],status:"loading"});
    void loadProducts();
    return () => { active = false; };
  }, [retry]);
  return state;
}

const monthlyPlanOptions = comboOptions;

function MonthlyPlanBuilder({ onAddPlan, productsByLine, catalogComboPrices, catalogComboStatus, catalogStatus }: { onAddPlan: (items: OrderItem[]) => void; productsByLine: Record<string, Product[]>; catalogComboPrices: CatalogComboPriceMap; catalogComboStatus: CatalogLoadStatus; catalogStatus: CatalogLoadStatus }) {
  const [lineIndex, setLineIndex] = useState(0);
  const [quantity, setQuantity] = useState<30 | 60>(30);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailQuantity, setDetailQuantity] = useState(1);
  const [planOpen, setPlanOpen] = useState(false);
  const [flavorsOpen, setFlavorsOpen] = useState(false);
  const option = monthlyPlanOptions[lineIndex];
  const products = productsByLine[option.line] || [];
  const total = Object.values(selected).reduce((sum, value) => sum + value, 0);
  const catalogTotalPrice = catalogComboPrices["PLANO " + option.line]?.[quantity];
  const priceReady = catalogComboStatus === "ready" && catalogStatus === "ready" && catalogTotalPrice !== undefined && products.length > 0;
  const totalPrice = catalogTotalPrice ?? 0;
  const unitPrice = priceReady ? totalPrice / quantity : 0;
  const unitPriceCents = Math.round(totalPrice * 100 / quantity);
  const baseUnitPriceCents = products.length ? Math.min(...products.map((product) => Math.round(parseMoney(product.price) * 100))) : 0;
  const totalSavings = priceReady && option.line === "FIT" ? Math.max(0, (baseUnitPriceCents - unitPriceCents) * quantity / 100) : null;
  const remaining = quantity - total;

  const changeLine = (index: number) => {
    setLineIndex(index);
    setSelected({});
  };

  const changeQuantity = (value: 30 | 60) => {
    setQuantity(value);
    setSelected({});
  };

  const addProduct = (name: string) => {
    if (total >= quantity) return;
    setSelected((current) => ({ ...current, [name]: (current[name] || 0) + 1 }));
  };

  const removeProduct = (name: string) => {
    setSelected((current) => {
      const next = { ...current };
      if (!next[name]) return current;
      if (next[name] === 1) delete next[name];
      else next[name] -= 1;
      return next;
    });
  };

  const addToCart = () => {
    if (!priceReady || total !== quantity) return;
    const items: OrderItem[] = products
      .filter((product) => selected[product.name])
      .map((product) => ({
        name: product.name + ` — Plano ${quantity}`,
        line: `PLANO ${option.line}`,
        weight: product.weight,
        price: unitPrice,
        quantity: selected[product.name],
      }));
    onAddPlan(items);
    setSelected({});
  };

  return (
    <div className="mt-5 overflow-hidden rounded-[1.5rem] border border-(--shop-olive)/25 bg-(--shop-panel)">
      <div className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-(--shop-orange)/12 text-lg">📦</span>
          <div className="min-w-0 flex-1">
            <span className="block text-[10px] font-black uppercase tracking-[.2em] text-(--shop-leaf)">Plano mensal</span>
            <span className="mt-1 block text-base font-black sm:text-lg">{quantity} marmitas • {itemLineLabel(option.line)}</span>
            <span className="mt-0.5 block text-xs text-white/45">{priceReady ? money(unitPrice) : "Preço indisponível" } por marmita</span>
            {totalSavings !== null && totalSavings > 0 && <span className="mt-1 block text-xs font-black text-(--shop-leaf)">Economize {money(totalSavings)} vs. compra avulsa de R$ 23,97/un.</span>}
          </div>
          <div className="shrink-0 text-right">
            <span className="block text-lg font-black text-(--shop-apricot)">{priceReady ? money(totalPrice) : "Preço indisponível"}</span>
            <span className="mt-0.5 block text-[10px] text-white/45">total do plano</span>
          </div>
        </div>
        <div className="mt-4">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-black text-white">{total} de {quantity} refeições escolhidas</span>
            <span className="font-bold tabular-nums text-(--shop-leaf)">{Math.round((total / quantity) * 100)}%</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Progresso de seleção do plano" aria-valuemin={0} aria-valuemax={quantity} aria-valuenow={total}>
            <div className="h-full rounded-full bg-(--shop-leaf) transition-all duration-300" style={{ width: (total / quantity) * 100 + "%" }} />
          </div>
          <button type="button" onClick={() => setPlanOpen((open) => !open)} aria-expanded={planOpen} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-(--shop-orange) px-5 py-3 text-sm font-black text-black transition hover:brightness-110">
            {planOpen ? "Fechar plano" : "Montar meu plano"} <ArrowRight size={16} />
          </button>
          <p className="mt-2 text-center text-[11px] leading-4 text-white/45">Pacote de 30 ou 60 refeições. Sem cobrança recorrente: você paga somente o plano escolhido.</p>
        </div>
      </div>

      {planOpen && (
        <div className="border-t border-white/10 p-4 sm:p-6">
          <div className="mb-5 rounded-2xl border border-white/10 bg-white/[.02] p-4">
            <div className="text-[10px] font-black uppercase tracking-[.18em] text-(--shop-leaf)">Seu plano</div>
            <div className="mt-1 flex items-end justify-between gap-3">
              <div>
                <div className="text-base font-black">{quantity} marmitas • {itemLineLabel(option.line)}</div>
                <div className="mt-1 text-xs text-white/45">{money(unitPrice)} por marmita</div>
                {totalSavings !== null && totalSavings > 0 && <div className="mt-1 text-xs font-black text-(--shop-leaf)">Economize {money(totalSavings)} vs. compra avulsa</div>}
              </div>
              <div className="text-right text-lg font-black text-(--shop-apricot)">{money(totalPrice)}</div>
            </div>
          </div>

          <div className="text-xs font-black uppercase tracking-[.2em] text-(--shop-leaf)">Quantidade</div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {[30, 60].map((value) => (
              <button key={value} type="button" onClick={() => changeQuantity(value as 30 | 60)} className={`rounded-2xl border px-4 py-3 text-left transition ${quantity === value ? "border-(--shop-olive) bg-(--shop-olive)/15" : "border-white/10 bg-white/[.025]"}`}>
                <span className={`block text-base font-black ${quantity === value ? "text-(--shop-leaf)" : "text-white/75"}`}>{value} marmitas</span>
                <span className="mt-1 block text-xs text-white/45">{value === 30 ? "1 refeição/dia" : "almoço + jantar"}</span>
              </button>
            ))}
          </div>

          <div className="mt-5 text-xs font-black uppercase tracking-[.2em] text-(--shop-leaf)">Linha</div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {monthlyPlanOptions.map((item, index) => (
              <button key={item.line} type="button" onClick={() => changeLine(index)} className={`min-w-0 rounded-2xl border px-2 py-3 text-center transition ${lineIndex === index ? "border-(--shop-olive) bg-(--shop-olive)/15 text-(--shop-leaf)" : "border-white/10 bg-white/[.025] text-white/65"}`}>
                <span className="block whitespace-nowrap text-[10px] font-black sm:text-xs">{item.line}</span>
                <span className="mt-1 block text-[10px] text-white/40">{item.weight}</span>
              </button>
            ))}
          </div>

          <button type="button" onClick={() => setFlavorsOpen((open) => !open)} aria-expanded={flavorsOpen} className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-(--shop-olive)/35 bg-(--shop-panel) p-4 text-left transition hover:border-(--shop-olive)/60">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-(--shop-orange)/15 text-lg">🍱</span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-black">Escolher meus sabores</span>
              <span className="mt-1 block text-xs text-white/45">{flavorsOpen ? "Escolha quantas unidades quiser de cada sabor." : `Selecione as ${quantity} marmitas do seu plano.`}</span>
            </span>
            <span className="text-2xl text-(--shop-apricot)">{flavorsOpen ? "⌃" : "›"}</span>
          </button>

          {flavorsOpen && (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {products.map((product) => (
                <div key={product.name} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.025] p-2.5 sm:block sm:p-3">
                  <img src={product.image} alt={product.name} className={`h-16 w-16 shrink-0 rounded-xl sm:mb-2 sm:h-24 sm:w-full ${product.line === "FIT" && product.name === "Tilápia Fit com Arroz Branco e Legumes" ? "object-contain object-center" : "object-cover"}`} loading="eager" decoding="async" fetchPriority="high" />
                  <div className="min-w-0 flex-1 sm:min-h-[3.5rem] text-sm font-black leading-tight">{product.name}</div>
                  <div className="mt-2 text-xs text-white/40">{money(unitPrice)} cada</div>
                  <div className="mt-2 flex items-center justify-between gap-2 sm:mt-3">
                    <button type="button" onClick={() => removeProduct(product.name)} className="rounded-full border border-white/15 p-2 text-white/70 disabled:opacity-30" disabled={!selected[product.name]} aria-label={`Remover ${product.name}`}><Minus size={14} /></button>
                    <span className="min-w-5 text-center font-black">{selected[product.name] || 0}</span>
                    <button type="button" onClick={() => addProduct(product.name)} className="rounded-full bg-(--shop-leaf) p-2 text-black disabled:opacity-30" disabled={total >= quantity} aria-label={`Adicionar ${product.name}`}><Plus size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 grid gap-5 border-t border-white/10 pt-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <div className="text-lg font-black">{quantity} marmitas</div>
              <div className="mt-1 text-3xl font-black tracking-tight text-(--shop-apricot)">{money(totalPrice)}</div>
              <div className="mt-1 text-xs text-white/50">{money(unitPrice)} por marmita</div>
              <div className="mt-1 text-sm font-bold text-(--shop-leaf)">✓ Frete grátis</div>
            </div>
            <div className="space-y-1 text-xs text-white/60">
              <div>✓ Mais praticidade</div>
              <div>✓ Alimentação equilibrada</div>
              <div>✓ Economia no mês</div>
              <div>✓ Sabores variados</div>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between text-xs text-white/45">
              <span>{total}/{quantity} selecionadas</span>
              {remaining > 0 && <span>Faltam {remaining}</span>}
              {remaining === 0 && <span className="text-(--shop-leaf)">Plano completo ✓</span>}
            </div>
            <button type="button" onClick={addToCart} disabled={!priceReady || total !== quantity} className="nf-combo-actions sticky bottom-3 z-20 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-(--shop-leaf) px-5 py-4 text-base font-black text-black shadow-2xl transition hover:scale-[1.01] disabled:opacity-35 sm:static sm:shadow-none">
              Adicionar plano ao pedido <ShoppingBag size={18} />
            </button>
            <div className="mt-2 text-center text-[11px] text-white/35">O plano entra no mesmo carrinho das marmitas, saladas e sucos.</div>
          </div>
        </div>
      )}
    </div>
  );
}

function ComboBuilder({ initialLine = 0, initialQuantity = 5, initialStep = 1, initialWeek, autoScroll = true, productsOverride, complementsOverride, catalogProductsReady, catalogComboPrices, catalogComboReady, deliveryFees, deliveryFeeStatus }: { initialLine?: number; initialQuantity?: number; initialStep?: 1 | 2 | 3 | 4 | 5; initialWeek?: string[]; autoScroll?: boolean; productsOverride: Product[]; complementsOverride: ComplementOption[]; catalogProductsReady: boolean; catalogComboPrices: CatalogComboPriceMap; catalogComboReady: boolean; deliveryFees: DeliveryFeeRow[]; deliveryFeeStatus: DeliveryFeeState["status"] }) {
  const [lineIndex, setLineIndex] = useState(initialLine);
  const [quantity, setQuantity] = useState<number>(initialQuantity);
  const [customQuantity, setCustomQuantity] = useState("31");
  const [manualSelection, setSelected] = useState<Record<string, number>>({});
  const [week, setWeek] = useState<string[] | null>(() => initialWeek ? [...initialWeek] : null);
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const selected = week ? countWeek(week) : manualSelection;
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailQuantity, setDetailQuantity] = useState<number>(1);
  const [deliveryMode, setDeliveryMode] = useState<"delivery" | "pickup">("delivery");
  const [cep, setCep] = useState("");
  const [deliveryStreet, setDeliveryStreet] = useState("");
  const [deliveryNumber, setDeliveryNumber] = useState("");
  const [deliveryComplement, setDeliveryComplement] = useState("");
  const [deliveryNeighborhood, setDeliveryNeighborhood] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryState, setDeliveryState] = useState("");
  const [deliveryReference, setDeliveryReference] = useState("");
  const [delivery, setDelivery] = useState<DeliveryResult | null>(null);
  const [deliveryStatus, setDeliveryStatus] = useState<"idle" | "loading" | "error">("idle");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [isPersonalized, setIsPersonalized] = useState(false);
  const [personalizationNotes, setPersonalizationNotes] = useState("");
  const [personalizationPercent, setPersonalizationPercent] = useState(40);
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [paymentStatus, setPaymentStatus] = useState<"idle" | "loading" | "error">("idle");
  const orderSubmitLock = useRef(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(initialStep);
  const [selectedComplements, setSelectedComplements] = useState<Record<string, number>>({});
  const [complementCategory, setComplementCategory] = useState<"SUCOS" | "SANDUÍCHES" | "FRUTAS" | null>(null);
  useEffect(() => {
    let active = true;
    fetch(SUPABASE_URL + "/rest/v1/business_settings?select=setting_value&setting_key=eq.personalization_surcharge_percent&limit=1", {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    }).then(async (response) => {
      if (!response.ok) return;
      const rows = await response.json();
      const config = rows?.[0]?.setting_value;
      const percent = Number(config?.percent);
      if (active && config) { const enabled = config.enabled !== false; setPersonalizationEnabled(enabled); if (!enabled) setIsPersonalized(false); if (Number.isFinite(percent) && percent >= 0 && percent <= 200) setPersonalizationPercent(percent); }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const option = comboOptions[lineIndex];
  const products = productsOverride;
  const weekReady = !week || (catalogProductsReady && weekIsAvailable(week, products, quantity));
  const weekAlternatives = week ? weeklyOptions(products) : [];
  const complements = complementsOverride;
  const total = Object.values(selected).reduce((sum, value) => sum + value, 0);
  const catalogPrice = catalogComboPrices[option.line]?.[quantity];
  const priceReady = catalogComboReady && catalogProductsReady && catalogPrice !== undefined && products.length > 0;
  const subtotal = catalogPrice ?? 0;
  const surchargeForProduct = (productName: string) => {
    const product = products.find((item) => item.name === productName);
    return product?.category === "marmita" ? Math.max(0, Number(product.premiumSurcharge || 0)) : 0;
  };
  const premiumExtra = products.reduce((sum, product) => sum + surchargeForProduct(product.name) * (selected[product.name] || 0), 0);
  const comboTotal = subtotal + premiumExtra;
  const deliveryFee = quantity >= DELIVERY_FREE_FROM ? 0 : delivery?.fee ?? 0;
  const complementItems = complements.filter((item) => selectedComplements[item.name]);
  const complementTotal = complementItems.reduce((sum, item) => sum + (item.price ?? 0) * (selectedComplements[item.name] || 0), 0);
  const personalizationExtra = isPersonalized ? Math.round(Math.round(subtotal * 100) * personalizationPercent / 100) / 100 : 0;
  const grandTotal = comboTotal + deliveryFee + complementTotal + personalizationExtra;

  const addComplement = (name: string) => {
    setSelectedComplements((current) => ({ ...current, [name]: (current[name] || 0) + 1 }));
  };

  const removeComplement = (name: string) => {
    setSelectedComplements((current) => {
      const next = { ...current };
      if (!next[name]) return current;
      if (next[name] === 1) delete next[name];
      else next[name] -= 1;
      return next;
    });
  };

  const changeLine = (index: number) => {
    setWeek(null);
    setEditingDay(null);
    setLineIndex(index);
    setSelected({});
    setQuantity(5);
    setDeliveryMode("delivery");
    setDelivery(null);
    setDeliveryStatus("idle");
    setSelectedComplements({});
  };

  const changeQuantity = (value: number) => {
    setWeek(null);
    setEditingDay(null);
    setQuantity(value);
    setSelected({});
    setDelivery(null);
    setDeliveryStatus("idle");
    setSelectedComplements({});
  };

  const addProduct = (name: string) => {
    if (!catalogProductsReady || total >= quantity) return;
    commerce("add_to_cart", [{ name, line: option.line }]);
    setSelected((current) => ({ ...current, [name]: (current[name] || 0) + 1 }));
  };

  const removeProduct = (name: string) => {
    setSelected((current) => {
      const next = { ...current };
      if (!next[name]) return current;
      if (next[name] === 1) delete next[name];
      else next[name] -= 1;
      return next;
    });
  };

  const reset = () => {
    setWeek(null);
    setEditingDay(null);
    setStep(1);
    setSelected({});
    setCep("");
    setDeliveryStreet("");
    setDeliveryNumber("");
    setDeliveryComplement("");
    setDeliveryNeighborhood("");
    setDeliveryCity("");
    setDeliveryState("");
    setDeliveryReference("");
    setDeliveryMode("delivery");
    setDelivery(null);
    setDeliveryStatus("idle");
    setCustomerName("");
    setCustomerPhone("");
    setIsPersonalized(false);
    setPersonalizationNotes("");
    setPaymentStatus("idle");
    setSelectedComplements({});
  };

  const chooseDeliveryMode = (mode: "delivery" | "pickup") => {
    setDeliveryMode(mode);
    setDeliveryStatus("idle");
    if (mode === "pickup") {
      setDelivery({ zone: "Retirada no local", fee: 0, neighborhood: "" });
    } else {
      setDelivery(null);
    }
  };

  const calculateDelivery = async () => {
    const cleanCep = cep.replace(/\D/g, "");
    if (cleanCep.length !== 8) {
      setDelivery(null);
      setDeliveryStatus("error");
      return;
    }

    if (deliveryFeeStatus !== "ready") {
      setDelivery(null);
      setDeliveryStatus("error");
      return;
    }

    setDeliveryStatus("loading");
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const data = await response.json();

      if (data.erro || !data.bairro || normalizeText(String(data.localidade || "")) !== normalizeText("Juiz de Fora") || String(data.uf || "").toUpperCase() !== "MG") {
        setDelivery(null);
        setDeliveryStatus("error");
        return;
      }

      setDeliveryStreet(data.logradouro || "");
      setDeliveryNeighborhood(data.bairro || "");
      setDeliveryCity(data.localidade || "");
      setDeliveryState(data.uf || "");
      const result = findDelivery(data.bairro, deliveryFees);
      if (!result) {
        setDelivery(null);
        setDeliveryStatus("error");
        return;
      }

      setDelivery(quantity >= DELIVERY_FREE_FROM
        ? { ...result, zone: "Frete grátis • " + result.zone, fee: 0 }
        : result);
      setDeliveryStatus("idle");
    } catch {
      setDelivery(null);
      setDeliveryStatus("error");
    }
  };

  const sendOrder = async () => {
    if (preview) return;
    if (orderSubmitLock.current || !priceReady || !weekReady || total !== quantity || !deliveryReady || !customerReady) return;
    orderSubmitLock.current = true;
    trackClick("combo_order_click", `${option.line}-${quantity}`);

    setPaymentStatus("loading");

    const items = products
      .filter((product) => selected[product.name])
      .map((product, i) => {
        const qty = selected[product.name];
        const itemTotal = ((subtotal / quantity) + surchargeForProduct(product.name)) * qty;
        return `${i + 1}. ${qty}x ${product.name}\n   ${product.line} | ${product.weight} | ${money(itemTotal)}${surchargeForProduct(product.name) ? ` (adicional de ${money(surchargeForProduct(product.name))}/un.)` : ""}`;
      })
      .join("\n\n");

    const deliveryText =
      deliveryMode === "pickup"
        ? [
            "RETIRADA NA NUTRIFIT",
            "Rua Enéas Mascarenhas, nº 94/304",
            "Monte Castelo — Juiz de Fora/MG",
          ].join("\n")
        : [
            "ENTREGA EM DOMICÍLIO",
            `ENDEREÇO: ${deliveryStreet.trim()}, nº ${deliveryNumber.trim()}`,
            deliveryComplement.trim() ? `APTO / CASA / COMPLEMENTO: ${deliveryComplement.trim()}` : "",
            `BAIRRO: ${deliveryNeighborhood.trim()}`,
            `CIDADE/UF: ${deliveryCity.trim()}/${deliveryState.trim()}`,
            `CEP: ${cep}`,
            deliveryReference.trim() ? `REFERÊNCIA: ${deliveryReference.trim()}` : "",
          ].filter(Boolean).join("\n");

    const message = [
      "NUTRIFIT | RESUMO DO PEDIDO",
      "==============================",
      "",
      "DADOS DO CLIENTE",
      `Nome: ${customerName.trim()}`,
      `WhatsApp: ${customerPhone.trim()}`,
      "",
      "ITENS DO PEDIDO",
      items,
      ...(complementItems.length ? [
        "",
        "COMPLEMENTOS",
        ...complementItems.map((item) => {
          const qty = selectedComplements[item.name] || 0;
          const total = item.price === null ? "preço a confirmar" : money((item.price ?? 0) * qty);
          return `- ${qty}x ${item.name} | ${total}`;
        }),
      ] : []),
      "",
      "------------------------------",
      "RESUMO DOS VALORES",
      `Quantidade: ${quantity} marmitas`,
      `Valor do combo: ${money(subtotal)}`,
      ...(premiumExtra > 0 ? [`Adicionais por proteínas especiais: ${money(premiumExtra)}`] : []),
      ...(isPersonalized ? [`Personalização (${personalizationPercent}%): ${money(personalizationExtra)}`] : []),
      ...(isPersonalized && personalizationNotes.trim() ? ["OBSERVAÇÕES DA DIETA", personalizationNotes.trim()] : []),
      ...(complementTotal > 0 ? [`Complementos: ${money(complementTotal)}`] : []),
      `Frete: ${money(deliveryFee)}`,
      "------------------------------",
      hasPendingComplementPrice ? "TOTAL PARCIAL (confirmar complementos)" : "TOTAL A PAGAR",
      `R$ ${grandTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      "",
      "------------------------------",
      "ENDEREÇO / RECEBIMENTO",
      deliveryText,
      "",
      "PAGAMENTO VIA PIX",
      `Chave Pix: ${PIX_KEY}`,
      "Após o pagamento via Pix, envie o comprovante neste WhatsApp.",
      "Pagamento com cartão não está confirmado nesta etapa; consulte a equipe antes de pagar.",
      "",
      "IMPORTANTE",
      "Confira os itens, o valor e principalmente o endereço antes de pagar.",
      "Se precisar corrigir algum dado, avise a NutriFit por aqui.",
    ].join("\n");

    // Evita a aba intermediária about:blank no Safari/iPhone.
    // A navegação para o WhatsApp ocorre na mesma aba após confirmar o registro.

    try {
      const acquisition = hasAnalyticsConsent()
        ? getAcquisitionData()
        : { source: "direct", campaign: "", medium: "", content: "" };
      const response = await fetch(SUPABASE_URL + "/functions/v1/create-combo-order", {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          whatsapp: normalizedPhone,
          line: option.line,
          combo_quantity: quantity,
          is_personalized: isPersonalized,
          notes: isPersonalized ? personalizationNotes.trim() || null : null,
          items: products
            .filter((product) => selected[product.name])
            .map((product) => ({
              name: product.name,
              line: product.line,
              weight: product.weight,
              quantity: selected[product.name],
            })),
          complements: complementItems.map((item) => ({
            name: item.name,
            quantity: selectedComplements[item.name] || 0,
          })),
          delivery_mode: deliveryMode,
          cep: cep.replace(/\D/g, ""),
          street: deliveryMode === "delivery" ? deliveryStreet.trim() : null,
          address_number: deliveryMode === "delivery" ? deliveryNumber.trim() : null,
          address_complement: deliveryMode === "delivery" ? deliveryComplement.trim() || null : null,
          neighborhood: deliveryMode === "delivery" ? deliveryNeighborhood.trim() : null,
          city: deliveryMode === "delivery" ? deliveryCity.trim() : null,
          state: deliveryMode === "delivery" ? deliveryState.trim() : null,
          address_reference: deliveryMode === "delivery" ? deliveryReference.trim() || null : null,
          acquisition_source: acquisition.source || "site_combo_builder",
          acquisition_campaign: acquisition.campaign || null,
          acquisition_medium: acquisition.medium || null,
          acquisition_content: acquisition.content || null,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok !== true) {
        throw new Error(typeof result.error === "string" ? result.error : "Não foi possível registrar o pedido.");
      }

    commerce("purchase", [{name: "Combo "+quantity, line: option.line}], Number(result.total), result.order_code);
      trackClick("order_registered","combo_"+option.line);
      const officialLines = Array.isArray(result.items) ? result.items.map((item: { name: string; line: string; weight: string; price: number; quantity: number }, index: number) =>
        `*${index + 1}. ${item.quantity}x ${item.name}*\n   ${item.line} • ${item.weight} • ${money(Number(item.price))} cada\n   Total dos itens: ${money(Number(item.price) * Number(item.quantity))}`
      ).join("\n\n") : "";
      const officialSummary = [
        "*ITENS DO PEDIDO*",
        "",
        officialLines,
        "",
        "------------",
        "*VALORES CONFIRMADOS PELO SISTEMA*",
        `Combo: *${money(Number(result.combo_base ?? subtotal))}*`,
        ...(Number(result.premium_surcharge ?? 0) > 0 ? [`Adicionais por proteínas especiais: *${money(Number(result.premium_surcharge))}*`] : []),
        ...(Number(result.personalization_amount ?? 0) > 0 ? [`Personalização (${Number(result.personalization_percent)}%): *${money(Number(result.personalization_amount))}*`] : []),
        ...(Number(result.complement_total ?? 0) > 0 ? [`Complementos: *${money(Number(result.complement_total))}*`] : []),
        `Subtotal dos itens: *${money(Number(result.subtotal))}*`,
        `Desconto: *-${money(Number(result.discount ?? 0))}*`,
        `Frete: *${money(Number(result.delivery_fee))}*`,
        `*TOTAL OFICIAL: ${money(Number(result.total))}*`,
        "",
        "",
      ].join("\n");
      const itemsStart = message.indexOf("ITENS DO PEDIDO");
      const addressStart = message.indexOf("ENDEREÇO / RECEBIMENTO");
      if (itemsStart < 0 || addressStart < 0 || addressStart <= itemsStart) {
        throw new Error("Não foi possível montar o resumo oficial do pedido.");
      }
      const officialMessage = message.slice(0, itemsStart) + officialSummary + message.slice(addressStart);
      const reference = result.order_code ? `\n\n------------\n*CÓDIGO DO PEDIDO NUTRIFIT*\n*${result.order_code}*\nGuarde este código para identificar seu pedido e, se desejar, validar sua avaliação.` : "";
      const finalUrl = whatsappOrder(officialMessage + reference);
      window.location.href = finalUrl;
      setPaymentStatus("idle");
    } catch (error) {
      orderSubmitLock.current = false;
      console.error("combo order capture", error);
      // Fail closed: nunca encaminhar um pedido sem registro oficial confirmado.
      // Não há aba intermediária para fechar; mantém o cliente no checkout em caso de erro.
      setPaymentStatus("error");
    }
  };

  const deliveryReady = deliveryMode === "pickup" || (deliveryFeeStatus === "ready" && Boolean(delivery) && Boolean(deliveryStreet.trim() && deliveryNumber.trim() && deliveryNeighborhood.trim() && deliveryCity.trim() && deliveryState.trim()));
  const normalizedPhone = customerPhone.replace(/\D/g, "");
  const customerReady = Boolean(customerName.trim() && normalizedPhone.length >= 10);
  const hasPendingComplementPrice = complementItems.some((item) => item.price === null);
  const canPay = priceReady && weekReady && total === quantity && deliveryReady && customerReady && paymentStatus !== "loading";
  const comboRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoScroll) return;
    const timer = window.setTimeout(() => {
      comboRootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [step, autoScroll]);

  return (
    <div ref={comboRootRef} className="mt-4 rounded-[1.5rem] border border-(--shop-olive)/30 bg-(--shop-panel) p-3 sm:mt-8 sm:rounded-[2rem] sm:p-4 md:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs font-black uppercase tracking-[.18em] text-(--shop-leaf)">Montador Nutrifit</div>
          <h3 className="mt-1 text-xl font-black leading-tight sm:mt-1.5 sm:text-2xl md:text-4xl">Monte seu combo</h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-white/50 sm:mt-1.5 sm:text-sm sm:leading-6">Você só precisa seguir os 5 passos. No celular, avance quando terminar cada etapa.</p>
        </div>
        <button type="button" onClick={reset} className="shrink-0 rounded-full border border-white/10 bg-white/5 p-2.5 text-white/55" aria-label="Limpar combo"><RotateCcw size={16} /></button>
      </div>

      <div className="sticky top-[64px] z-30 mt-3 rounded-2xl border border-white/10 bg-(--shop-panel)/95 p-2.5 shadow-xl backdrop-blur-xl sm:static sm:mt-5 sm:bg-white/[.025] sm:p-3.5 sm:shadow-none">
        <div className="grid grid-cols-5 gap-1.5">
          {[["1","Escolha"],["2","Sabores"],["3","Complete"],["4","Entrega"],["5","Finalizar"]].map(([number,label]) => {
            const n = Number(number) as 1 | 2 | 3 | 4 | 5;
            const done = step > n;
            const active = step === n;
            return (
              <button key={number} type="button" onClick={() => n <= step && setStep(n)} className="min-w-0 text-center" disabled={n > step}>
                <div className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-xs font-black ${done || active ? "bg-(--shop-leaf) text-black" : "bg-white/10 text-white/35"}`}>
                  {done ? <Check size={14} strokeWidth={3} /> : number}
                </div>
                <div className={`mt-1 truncate text-[9px] font-black uppercase tracking-wider sm:text-[10px] ${active ? "text-white" : done ? "text-(--shop-leaf)" : "text-white/35"}`}>{label}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-(--shop-olive)/20 bg-(--shop-panel) p-3 sm:mt-5 sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[.16em] text-(--shop-leaf)">Seu combo</div>
            <div className="mt-1 text-lg font-black">{total}/{quantity} marmitas</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-white/45">{total === quantity ? "Combo completo ✓" : `Faltam ${quantity - total}`}</div>
            <div className="mt-1 text-lg font-black text-(--shop-apricot)">{priceReady ? money(grandTotal) : "Preço indisponível"}</div>
          </div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-(--shop-leaf) transition-all" style={{ width: `${Math.min((total / quantity) * 100, 100)}%` }} />
        </div>
      </div>

      {step === 1 && (
        <div className="mt-6">
          <div className="mb-4">
            <div className="text-xl font-black">1. Escolha sua linha e o tamanho</div>
            <div className="mt-1 text-sm text-white/45">Depois você escolhe os sabores sem precisar voltar.</div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-3" aria-label="Escolha a linha de marmitas">
            {comboOptions.map((item, index) => {
              const image = index === 0
                ? "/images/nutrifit-fit-350-frango-com-pure-de-batata-inglesa.png"
                : index === 1
                  ? "/images/strogonoff-frango-fit.webp"
                  : "/images/pernil-acebolado-batata-real.jpg";
              const description = index === 0 ? "Leve e equilibrada" : index === 1 ? "Mais proteína e energia" : "Sabor caseiro";
              return (
                <button key={item.line} type="button" onClick={() => changeLine(index)} aria-pressed={lineIndex === index} className={`touch-manipulation relative z-10 w-full min-w-0 overflow-hidden rounded-2xl border text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f47b0b] ${lineIndex === index ? "border-(--shop-olive) bg-(--shop-olive)/10 ring-1 ring-[#86a51d]/35" : "border-white/10 bg-white/[.025]"}`}>
                  <div className="relative h-44 overflow-hidden bg-(--shop-panel) sm:h-36">
                    <img src={image} alt={`Sugestão de refeição da linha ${item.line.toLowerCase()}`} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    <span className={`absolute left-3 top-3 rounded-full px-3 py-1.5 text-[10px] font-black tracking-wider ${index === 2 ? "bg-(--shop-orange) text-black" : "bg-(--shop-leaf) text-black"}`}>{item.line}</span>
                    {lineIndex === index && <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-(--shop-leaf) text-black"><Check size={16} strokeWidth={3}/></span>}
                  </div>
                  <div className="p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-2xl font-black text-white">{item.weight}</span>
                      <span className="text-[10px] font-semibold text-white/45">por marmita</span>
                    </div>
                    <p className="mt-1 text-sm text-white/65">{description}</p>
                    <div className="mt-3 border-t border-white/10 pt-3">
                      <div className="text-xs text-white/50">Combos a partir de</div>
                      <div className="mt-0.5 text-xl font-black text-(--shop-apricot)">{catalogComboPrices[item.line]?.[5] !== undefined ? money(catalogComboPrices[item.line][5]) : (catalogComboReady ? "Indisponível" : "Carregando...")}</div>
                    </div>
                    <div className={`mt-3 flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-black ${lineIndex === index ? "bg-(--shop-leaf) text-black" : "border border-white/15 text-white"}`}>
                      {lineIndex === index ? "Linha selecionada" : "Escolher esta linha"} <ArrowRight size={16}/>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            <div className="text-sm font-black text-white/75">Quantas marmitas?</div>
            <div className="mt-2.5 grid grid-cols-5 gap-1.5 sm:gap-2">
              {([...([5, 7, 10, 14, 20] as const), ...(option.line === "TRADICIONAL" ? [30] : [])]).map((value) => (
                <button key={value} type="button" onClick={() => changeQuantity(value)} className={`touch-manipulation relative z-10 min-w-0 rounded-2xl border px-1.5 py-3.5 text-center text-sm font-black transition ${quantity === value ? "border-(--shop-olive) bg-(--shop-leaf) text-black" : "border-white/10 bg-white/5 text-white/70"}`}>
                  <span className="block text-base sm:text-sm">{value}</span>
                  <span className={`mt-0.5 block truncate text-[8px] font-normal ${quantity === value ? "text-black/60" : "text-white/35"}`}>marmitas</span>
                </button>
              ))}
            </div>
            {option.line === "TRADICIONAL" && (
              <div className="mt-3 rounded-2xl border border-white/10 bg-white/[.025] p-3">
                <label className="block text-xs font-bold text-white/55">Mais de 30 marmitas (preço conforme tabela oficial)
                  <div className="mt-2 flex gap-2">
                    <input type="number" min={31} max={100} value={customQuantity} onChange={(event) => setCustomQuantity(event.target.value)} aria-label="Quantidade personalizada de marmitas Tradicional" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-(--shop-olive)" />
                    <button type="button" onClick={() => { const value = Math.floor(Number(customQuantity)); if (value >= 31 && value <= 100) changeQuantity(value); }} className="rounded-xl bg-(--shop-leaf) px-4 py-2.5 text-xs font-black text-black">Confirmar quantidade</button>
                  </div>
                </label>
              </div>
            )}
          </div>

          <button type="button" onClick={() => setStep(2)} disabled={!priceReady} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-(--shop-leaf) disabled:opacity-40 px-5 py-3 font-black text-black shadow-[0_10px_30px_rgba(108,114,45,.16)] active:scale-[.99] sm:mt-6 sm:min-h-14 sm:px-6 sm:py-4">
            Escolher sabores <ArrowRight size={18} />
          </button>
          <div className="mt-2 text-center text-[10px] font-bold text-white/30">Você poderá alterar a linha e a quantidade antes de confirmar.</div>
        </div>
      )}

      {step === 2 && week && (
        <section className="mt-5 rounded-2xl border border-(--shop-olive)/40 bg-(--shop-panel) p-3 sm:p-5" aria-label="Minha Semana NutriFit">
          <h4 className="text-xl font-black">{quantity === 5 ? "Sua semana sugerida" : "Sua seleção sugerida"}</h4>
          <p className="mt-1 text-sm text-white/75">{quantity} marmitas Fit de 350 g. Troque só o que quiser, sem adicional nas opções abaixo.</p>
          {!weekReady && <p role="alert" className="mt-3 text-sm text-(--shop-apricot)">A seleção mudou no catálogo. Escolha um prato disponível antes de avançar.</p>}
          {Array.from({ length: Math.ceil(week.length / 5) }, (_, group) => {
            const start = group * 5;
            const end = Math.min(start + 5, week.length);
            const rows = (
              <ol start={start + 1} className="divide-y divide-white/10">
                {week.slice(start, end).map((dish, localIndex) => {
                  const index = start + localIndex;
                  const label = quantity === 5 ? WEEK_DAYS[index] : null;
                  const day = label ?? `Marmita ${index + 1}`;
                  return (
              <li key={index} className="py-2">
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-(--shop-leaf)">{day}</span>
                    <span className="block break-words text-sm font-bold text-white">{dish}</span>
                  </div>
                  <button type="button" onClick={() => setEditingDay(editingDay === index ? null : index)} aria-expanded={editingDay === index} aria-label={quantity === 5 ? `Trocar prato de ${day.toLowerCase()}` : `Trocar marmita ${index + 1}`} className="min-h-11 shrink-0 rounded-xl border border-white/20 px-3 text-sm font-bold text-(--shop-leaf)">Trocar</button>
                </div>
                {editingDay === index && <label className="mt-2 block text-sm text-white/75">{quantity === 5 ? `Novo prato de ${day.toLowerCase()}` : `Novo prato da marmita ${index + 1}`}
                  <select
                    value={weekAlternatives.some((product) => product.name === week[index]) ? week[index] : ""}
                    onChange={(event) => {
                      const name = event.target.value;
                      if (!weekAlternatives.some((product) => product.name === name)) return;
                      setWeek((current) => current?.map((dish, slot) => slot === index ? name : dish) ?? null);
                      setEditingDay(null);
                    }}
                    className="mt-1 min-h-11 w-full rounded-xl border border-white/20 bg-(--shop-base) p-2 text-sm text-white">
                    <option value="" disabled>Escolha um prato</option>
                    {weekAlternatives.map((product) => <option key={product.name} value={product.name}>{product.name}</option>)}
                  </select>
                </label>}
              </li>
                  );
                })}
              </ol>
            );
            return quantity === 5 ? <div key={start} className="mt-3">{rows}</div> : (
              <details key={start} open={group === 0 ? true : undefined} className="mt-3 rounded-xl border border-white/15 p-2 sm:px-3">
                <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-bold text-(--shop-leaf)">Marmitas {start + 1} a {end}<ChevronDown size={16} aria-hidden="true" /></summary>
                {rows}
              </details>
            );
          })}
          <p className="mt-3 text-sm text-white/65">As marmitas vão juntas. {quantity >= DELIVERY_FREE_FROM ? "Frete grátis nas regiões atendidas." : "Frete calculado pelo CEP na etapa de entrega."}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => {setWeek(null); setEditingDay(null); setSelected({});}} className="min-h-11 rounded-xl border border-white/20 px-3 text-sm font-bold">Montar do zero</button>
            <button type="button" onClick={() => {setEditingDay(null); setStep(3);}} disabled={!priceReady || !weekReady} className="min-h-11 flex-1 rounded-xl bg-(--shop-orange) px-4 text-sm font-black text-black disabled:opacity-40">{quantity === 5 ? "Continuar com minha semana" : "Continuar com meu combo"}</button>
          </div>
        </section>
      )}

      {step === 2 && !week && (
        <div className="mt-6">
          <div className="mb-4">
            <div className="text-xl font-black">2. Monte seus sabores</div>
            <div className="mt-1 text-sm text-white/45">Use + e − para escolher quantas unidades quer de cada prato.</div>
          </div>

          {total !== quantity ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {products.map((product) => (
              <button key={product.name} type="button" onClick={() => { setDetailProduct(product); setDetailQuantity(1); }} className="nf-mobile-meal group relative min-w-0 w-full overflow-hidden rounded-[1.25rem] border border-white/15 bg-(--shop-panel) text-left shadow-[0_12px_35px_rgba(0,0,0,.22)] transition hover:border-(--shop-olive)/45">
                <div className="relative flex w-full flex-col bg-black pt-[78%]">
                  {product.crop ? (
                    <div role="img" aria-label={product.name} className="absolute inset-0 bg-cover bg-no-repeat" style={{ backgroundImage: `url(${product.image})`, backgroundSize: product.name === "Tilápia Fit com Arroz Branco e Legumes" && product.line === "FIT" ? "contain" : "400% 200%", backgroundPosition: product.name === "Tilápia Fit com Arroz Branco e Legumes" && product.line === "FIT" ? "center" : product.crop, backgroundRepeat: "no-repeat" }} />
                  ) : (
                    <img src={product.image} alt={product.name} className="absolute inset-x-0 top-0 h-auto aspect-[1.28/1] w-full object-cover" loading="lazy" />
                  )}
                  <div className="relative bg-(--shop-panel) px-2.5 py-3">
                    <div className="flex flex-col gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-black leading-tight text-white">{product.name}</h3>
                        <p className="mt-1 line-clamp-1 text-[12px] leading-tight text-white/80">{product.description}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-(--shop-olive) bg-black/60 px-2.5 py-1 text-[10px] font-black text-(--shop-leaf)">{product.line || "FIT"} {product.weight}</span>
                          <span className="text-[19px] font-black leading-none text-(--shop-apricot)">{product.price}</span>
                        </div>
                      </div>
                      <span className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-(--shop-orange) px-3.5 py-2.5 text-xs font-black text-black shadow-lg"><Plus size={18} strokeWidth={3} /> Adicionar</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
          ) : (
            <div className="rounded-2xl border border-(--shop-olive)/30 bg-(--shop-panel) p-4">
              <div className="font-black text-(--shop-leaf)">✓ {quantity} marmitas escolhidas</div>
              <div className="mt-1 text-sm text-white/55">{Object.entries(selected).filter(([, qty]) => qty > 0).map(([name, qty]) => `${qty}x ${name}`).join(" • ")}</div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={() => setSelected({})} className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 px-4 py-2.5 text-xs font-bold text-(--shop-apricot) underline-offset-4 hover:bg-white/5">Alterar seleção</button>
                <button type="button" onClick={() => setStep(3)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-(--shop-orange) px-5 py-2.5 text-xs font-black text-black transition hover:brightness-110">Continuar para complementos <ArrowRight size={15} /></button>
              </div>
            </div>
          )}
          {detailProduct && total !== quantity && (
            <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/85 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-label={detailProduct.name}>
              <div className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[1.6rem] border border-white/10 bg-(--shop-base) sm:rounded-[1.6rem]">
                <button type="button" onClick={() => setDetailProduct(null)} aria-label="Fechar detalhes do prato" className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/70 text-2xl text-white">×</button>
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-black">
                  {detailProduct.crop ? (
                    <div role="img" aria-label={detailProduct.name} className="absolute inset-0 bg-cover bg-no-repeat" style={{ backgroundImage: `url(${detailProduct.image})`, backgroundSize: detailProduct.name === "Tilápia Fit com Arroz Branco e Legumes" && detailProduct.line === "FIT" ? "contain" : "400% 200%", backgroundPosition: detailProduct.name === "Tilápia Fit com Arroz Branco e Legumes" && detailProduct.line === "FIT" ? "center" : detailProduct.crop, backgroundRepeat: "no-repeat" }} />
                  ) : (
                    <img src={detailProduct.image} alt={detailProduct.name} className="absolute inset-0 h-full w-full object-cover" />
                  )}
                </div>
                <div className="p-5">
                  <h3 className="text-2xl font-black leading-tight">{detailProduct.name}</h3>
                  <div className="mt-3 flex flex-wrap items-center gap-3"><span className="rounded-full border border-(--shop-olive) px-3 py-1.5 text-sm font-black text-(--shop-leaf)">{detailProduct.line || "FIT"} {detailProduct.weight}</span><span className="text-2xl font-black text-(--shop-apricot)">{detailProduct.price}</span></div>
                  <p className="mt-3 text-sm leading-6 text-white/70">{detailProduct.description}</p>
                  <div className="mt-5 flex items-center justify-center gap-6 rounded-full border border-white/15 bg-white/[.03] p-2">
                    <button type="button" onClick={() => setDetailQuantity(v => Math.max(1,v-1))} disabled={detailQuantity<=1} className="grid h-12 w-12 place-items-center rounded-full border border-white/15 disabled:opacity-30" aria-label="Diminuir quantidade"><Minus size={18}/></button>
                    <span className="min-w-6 text-center text-xl font-black">{detailQuantity}</span>
                    <button type="button" onClick={() => setDetailQuantity(v => Math.min(quantity-total,v+1))} disabled={detailQuantity >= quantity-total} className="grid h-12 w-12 place-items-center rounded-full bg-(--shop-orange) text-black disabled:opacity-30" aria-label="Aumentar quantidade"><Plus size={18}/></button>
                  </div>
                  <button type="button" onClick={() => { setSelected(prev => ({...prev, [detailProduct.name]: (prev[detailProduct.name] || 0) + detailQuantity})); setDetailProduct(null); }} className="mt-4 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-(--shop-orange) px-5 py-4 text-base font-black text-black"><ShoppingBag size={19}/> Adicionar ao combo</button>
                  <p className="mt-3 text-center text-xs text-white/40">Escolha a quantidade e adicione este prato ao seu combo.</p>
                  {getNutritionForProduct(detailProduct) && (() => { const n = getNutritionForProduct(detailProduct)!; return <section className="mt-5 rounded-2xl border border-(--shop-olive)/30 bg-(--shop-panel) p-4 text-white" aria-label="Ficha nutricional">
                    <div className="flex items-center justify-between gap-3"><h4 className="text-base font-black text-(--shop-leaf)">Informação nutricional</h4><span className="rounded-full bg-(--shop-olive)/15 px-2.5 py-1 text-xs font-black text-(--shop-leaf)">{n.kcal} kcal</span></div>
                    <p className="mt-1 text-xs text-white/60">Porção de {detailProduct.weight || (detailProduct.line === "SALADAS" ? "350 g" : detailProduct.line === "FIT" ? "350 g" : "450 g")}</p>
                    <div className="mt-3">{nutritionRows(n).map(([label,value]) => <p key={label} className="flex justify-between gap-4 border-b border-white/10 py-2 text-sm"><span className="text-white/75">{label}</span><b className="text-right">{value}</b></p>)}</div>
                    <div className="mt-3 rounded-xl bg-white/[.04] p-3 text-xs leading-5"><p className="font-bold">Distribuição calórica</p><p className="mt-1">Proteínas: {n.pctProtein} · Carboidratos: {n.pctCarbs} · Gorduras: {n.pctFat}</p><p className="mt-2"><b>Alergênicos:</b> {allergenDisclosure(n.allergens)}</p></div>
                    <p className="mt-3 text-[10px] leading-relaxed text-white/50">Valores informativos ainda sem rastreabilidade completa por receita; podem variar conforme ingredientes, preparo e porcionamento.</p>
                  </section>; })()}

                </div>
              </div>
            </div>
          )}

          <div className="sticky top-[138px] z-20 mt-4 flex gap-2 rounded-2xl border border-white/10 bg-(--shop-panel)/95 p-2 shadow-2xl backdrop-blur-xl">
            <button type="button" onClick={() => setStep(1)} className="inline-flex flex-1 items-center justify-center rounded-full border border-white/10 bg-white/5 px-5 py-3.5 font-bold text-white/70">Voltar</button>
            <button type="button" onClick={() => total === quantity && setStep(3)} disabled={total !== quantity} className="inline-flex flex-[2] items-center justify-center gap-2 rounded-full bg-(--shop-leaf) px-5 py-3.5 font-black text-black disabled:opacity-30">
              Continuar <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="mt-6">
          <div className="mb-4">
            <div className="text-xl font-black">3. Complete seu pedido</div>
            <div className="mt-1 text-sm text-white/45">Seu combo já está pronto. Se quiser, adicione suco, sanduíche natural ou frutas picadas.</div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(["SUCOS","SANDUÍCHES","FRUTAS"] as const).map((category) => {
              const items = complements.filter((item) => item.category === category);
              const labels = {
                SUCOS: { title: "Sucos", icon: "🥤", text: "Naturais e funcionais" },
                SANDUÍCHES: { title: "Sanduíches", icon: "🥪", text: "Leves e práticos" },
                FRUTAS: { title: "Frutas", icon: "🍓", text: "Frescas e picadas" },
              };
              const active = complementCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setComplementCategory((current) => current === category ? null : category)}
                  className={`touch-manipulation rounded-2xl border p-3 text-left transition ${active ? "border-(--shop-orange) bg-(--shop-orange)/10" : "border-white/10 bg-white/[.025]"}`}
                  aria-expanded={active}
                >
                  <div className="text-xl">{labels[category].icon}</div>
                  <div className="mt-1 text-sm font-black">{labels[category].title}</div>
                  <div className="mt-0.5 text-[9px] font-bold leading-4 text-white/40 sm:text-[10px]">{labels[category].text}</div>
                  <div className={`mt-2 text-[9px] font-black uppercase tracking-wider ${active ? "text-(--shop-apricot)" : "text-white/30"}`}>
                    {active ? "Aberto" : "Ver opções"}
                  </div>
                </button>
              );
            })}
          </div>

          {complementCategory && (() => {
            const category = complementCategory;
            const items = complements.filter((item) => item.category === category);
            const labels = { SUCOS: "🥤 Sucos naturais", SANDUÍCHES: "🥪 Sanduíches naturais", FRUTAS: "🍓 Frutas picadas" };
            return (
              <div className="mt-3 rounded-3xl border border-white/10 bg-white/[.025] p-4">
                {category === "FRUTAS" && (
                  <div className="mb-4 overflow-hidden rounded-2xl border border-white/10 bg-black">
                    <img src="/images/frutas-picadas-header.jpg" alt="Frutas picadas Nutrifit" className="mx-auto block h-auto max-h-56 w-full object-contain object-center" />
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-lg font-black">{labels[category]}</div>
                    <div className="mt-1 text-xs text-white/40">
                      {category === "FRUTAS" ? "Frescas, práticas e ideais para o seu dia." : category === "SANDUÍCHES" ? "Leves, simples e nutritivos." : "Naturais, funcionais e refrescantes."}
                    </div>
                  </div>
                  <span className="rounded-full bg-(--shop-olive)/10 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-(--shop-leaf)">Opcional</span>
                </div>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {items.map((item) => {
                    const qty = selectedComplements[item.name] || 0;
                    return (
                      <div key={item.name} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-(--shop-panel) p-3">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                        ) : (
                          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-(--shop-panel) text-2xl">{item.emoji}</div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="break-words text-sm font-black leading-tight">{item.name}</div>
                          <div className="mt-1 text-[11px] leading-4 text-white/40">{item.description}</div>
                          <div className="mt-1 text-xs font-black text-(--shop-apricot)">{item.price === null ? "Preço a confirmar" : money(item.price)}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {qty > 0 && <button type="button" onClick={() => removeComplement(item.name)} aria-label={`Remover ${item.name}`} className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5"><Minus size={14} /></button>}
                          {qty > 0 && <span className="w-4 text-center text-sm font-black">{qty}</span>}
                          <button type="button" onClick={() => addComplement(item.name)} aria-label={`Adicionar ${item.name}`} className="grid h-9 w-9 place-items-center rounded-full bg-(--shop-leaf) text-black"><Plus size={15} /></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {complementItems.length > 0 && (
            <div className="mt-4 rounded-2xl border border-(--shop-olive)/25 bg-(--shop-panel) p-4">
              <div className="font-black">Seu pedido está ficando completo ✓</div>
              <div className="mt-1 text-xs leading-5 text-white/50">
                {complementItems.map((item) => `${selectedComplements[item.name]}x ${item.name}`).join(" • ")}
              </div>
            </div>
          )}

          <div className="nf-combo-actions sticky bottom-2 z-20 mt-5 flex gap-2 rounded-2xl border border-white/10 bg-(--shop-panel)/95 p-2 shadow-2xl backdrop-blur-xl">
            <button type="button" onClick={() => setStep(2)} className="inline-flex flex-1 items-center justify-center rounded-full border border-white/10 bg-white/5 px-5 py-3.5 font-bold text-white/70">Voltar</button>
            <button type="button" onClick={() => { commerce("begin_checkout", [{name:"Combo "+quantity, line:option.line}], grandTotal); setStep(4); }} className="inline-flex flex-[2] items-center justify-center gap-2 rounded-full bg-(--shop-leaf) px-5 py-3.5 font-black text-black">
              Continuar <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="mt-6">
          <div className="mb-4">
            <div className="text-xl font-black">4. Como você quer receber?</div>
            <div className="mt-1 text-sm text-white/45">Escolha entrega ou retirada. Para 20 marmitas, a entrega é grátis.</div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <button type="button" onClick={() => chooseDeliveryMode("delivery")} className={`touch-manipulation rounded-3xl border-2 p-5 text-left transition ${deliveryMode === "delivery" ? "border-(--shop-olive) bg-(--shop-olive)/10" : "border-white/10 bg-white/[.025]"}`}>
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-(--shop-olive)/15 text-(--shop-leaf)"><Truck size={23} /></div>
              <div className="mt-3 text-lg font-black">Receber em casa</div>
              <div className="mt-1 text-sm text-white/50">Digite seu CEP para calcular a entrega.</div>
            </button>
            <button type="button" onClick={() => chooseDeliveryMode("pickup")} className={`touch-manipulation rounded-3xl border-2 p-5 text-left transition ${deliveryMode === "pickup" ? "border-(--shop-orange) bg-(--shop-orange)/10" : "border-white/10 bg-white/[.025]"}`}>
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-(--shop-orange)/15 text-(--shop-apricot)"><MapPin size={23} /></div>
              <div className="mt-3 text-lg font-black">Retirar na Nutrifit</div>
              <div className="mt-1 text-sm text-white/50">Sem taxa de entrega.</div>
            </button>
          </div>

          {deliveryMode === "pickup" ? (
            <div className="mt-4 rounded-2xl border border-(--shop-orange)/30 bg-(--shop-panel) p-4">
              <div className="font-black">📍 Retirada na Nutrifit</div>
              <div className="mt-1 text-sm leading-6 text-white/55">Rua Enéas Mascarenhas, 94/304 • Monte Castelo • Juiz de Fora/MG</div>
            </div>
          ) : (
            <>
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <input value={cep} onChange={(event) => { setCep(formatCepInput(event.target.value)); setDelivery(null); setDeliveryStatus("idle"); }} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" aria-label="CEP para calcular a entrega" className="w-full rounded-full border border-white/10 bg-white/5 px-5 py-3.5 text-sm font-bold outline-none focus:border-(--shop-olive)" />
                <button type="button" onClick={() => void calculateDelivery()} disabled={deliveryStatus === "loading" || deliveryFeeStatus !== "ready"} aria-busy={deliveryStatus === "loading" || deliveryFeeStatus !== "ready"} aria-label="Calcular taxa de entrega pelo CEP" className="inline-flex items-center justify-center gap-2 rounded-full bg-(--shop-leaf) px-6 py-3.5 text-sm font-black text-black disabled:opacity-60">
                  {deliveryStatus === "loading" ? <><Loader2 size={16} className="animate-spin" /> Calculando...</> : "Calcular entrega"}
                </button>
              </div>
              {deliveryFeeStatus === "loading" && <p className="mt-3 text-xs text-white/55">Carregando a tabela oficial de bairros e taxas...</p>}
              {deliveryFeeStatus === "error" && <p role="alert" className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">Não foi possível carregar as taxas oficiais de entrega. O pedido com entrega está temporariamente indisponível.</p>}
              {quantity >= DELIVERY_FREE_FROM ? (
                <div className="mt-4 rounded-2xl border border-(--shop-olive)/30 bg-(--shop-olive)/10 p-4 text-sm">
                  <div className="font-black text-(--shop-leaf)">🚚 Frete grátis</div>
                  <div className="mt-1 text-white/55">Seu combo tem 20 marmitas ou mais.</div>
                </div>
              ) : delivery ? (
                <div className="mt-4 rounded-2xl border border-(--shop-olive)/30 bg-(--shop-olive)/10 p-4">
                  <div className="font-black text-(--shop-leaf)">📍 {delivery.neighborhood}</div>
                  <div className="mt-1 text-sm text-white/55">{delivery.zone} • Entrega <span className="font-black text-(--shop-apricot)">{money(delivery.fee)}</span></div>
                </div>
              ) : deliveryStatus === "error" ? (
                <div className="mt-4 rounded-2xl border border-(--shop-orange)/30 bg-(--shop-panel) p-4 text-sm text-white/65">Não conseguimos identificar a área de entrega. Confira o CEP ou fale com a Nutrifit.</div>
              ) : null}
              {delivery && (
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.025] p-4">
                  <div className="mb-3 font-black text-(--shop-leaf)">📍 Confirme o endereço de entrega</div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs text-white/60">Rua / avenida
                      <input value={deliveryStreet} onChange={(e) => setDeliveryStreet(e.target.value)} autoComplete="street-address" placeholder="Nome da rua" className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-(--shop-olive)" />
                    </label>
                    <label className="text-xs text-white/60">Número
                      <input value={deliveryNumber} onChange={(e) => setDeliveryNumber(e.target.value)} autoComplete="address-line2" placeholder="Número" className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-(--shop-olive)" />
                    </label>
                    <label className="text-xs text-white/60">Complemento (opcional)
                      <input value={deliveryComplement} onChange={(e) => setDeliveryComplement(e.target.value)} placeholder="Apto, bloco, casa..." className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-(--shop-olive)" />
                    </label>
                    <label className="text-xs text-white/60">Bairro
                      <input value={deliveryNeighborhood} onChange={(e) => setDeliveryNeighborhood(e.target.value)} autoComplete="address-level3" placeholder="Bairro" className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-(--shop-olive)" />
                    </label>
                    <label className="text-xs text-white/60">Cidade
                      <input value={deliveryCity} onChange={(e) => setDeliveryCity(e.target.value)} autoComplete="address-level2" placeholder="Cidade" className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-(--shop-olive)" />
                    </label>
                    <label className="text-xs text-white/60">UF
                      <input value={deliveryState} onChange={(e) => setDeliveryState(e.target.value.toUpperCase().slice(0, 2))} autoComplete="address-level1" placeholder="MG" maxLength={2} className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-(--shop-olive)" />
                    </label>
                    <label className="text-xs text-white/60 sm:col-span-2">Ponto de referência (opcional)
                      <input value={deliveryReference} onChange={(e) => setDeliveryReference(e.target.value)} placeholder="Próximo a..." className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-(--shop-olive)" />
                    </label>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="nf-combo-actions fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-(--shop-base)/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-xl sm:sticky sm:bottom-2 sm:mt-5 sm:rounded-2xl sm:border sm:bg-(--shop-panel)/95 sm:p-2">
            <div className="mx-auto flex w-full max-w-3xl gap-2">
              <button type="button" onClick={() => setStep(3)} className="inline-flex flex-1 items-center justify-center rounded-full border border-white/10 bg-white/5 px-5 py-3.5 font-bold text-white/70">Voltar</button>
              <button type="button" onClick={() => deliveryReady && setStep(5)} disabled={!deliveryReady} className="inline-flex flex-[2] items-center justify-center gap-2 rounded-full bg-(--shop-leaf) px-5 py-3.5 font-black text-black disabled:opacity-30">
                Continuar <ArrowRight size={17} />
              </button>
            </div>
          </div>
          <div className="h-24 sm:hidden" aria-hidden="true" />
        </div>
      )}

      {step === 5 && (
        <div className="mt-6">
          <div className="mb-4">
            <div className="text-xl font-black">5. Confira e finalize</div>
            <div className="mt-1 text-sm text-white/45">Só falta seu nome e WhatsApp. Depois o pedido abre no WhatsApp para você concluir o pagamento.</div>
          </div>

          <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-(--shop-orange)/45 bg-(--shop-panel) p-4 shadow-[0_0_0_1px_rgba(250,90,13,.08)]">
            <input type="checkbox" checked={isPersonalized} disabled={!personalizationEnabled} onChange={(event) => setIsPersonalized(event.target.checked)} className="mt-1 h-4 w-4 accent-[#a7b86a] disabled:opacity-40" />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-black text-white">Quero personalizar este pedido conforme minha dieta</span>
                <span className="rounded-full bg-(--shop-orange)/15 px-2.5 py-1 text-xs font-black text-(--shop-apricot)">{personalizationEnabled ? `+ ${personalizationPercent}%` : "Indisponível"}</span>
              </span>
              <span className="mt-2 block text-xs leading-5 text-white/70">{personalizationEnabled ? `A personalização tem adicional de ${personalizationPercent}% sobre o valor do combo. Você verá o valor em reais antes de confirmar.` : "A personalização pelo site está temporariamente desativada. Fale com a equipe Nutrifit."}</span>
              <span className="mt-1 block text-[11px] font-semibold text-(--shop-leaf)">Opcional — se não marcar, o pedido permanece com o preço normal.</span>
            </span>
          </label>
          {isPersonalized && <div className="mb-4 rounded-2xl border border-white/10 bg-white/[.025] p-3"><label className="block text-xs font-bold text-white/65">Observações da dieta (opcional)<textarea value={personalizationNotes} onChange={(event) => setPersonalizationNotes(event.target.value)} rows={3} maxLength={1200} placeholder="Descreva as adaptações necessárias ou informe que enviará seu plano alimentar pelo WhatsApp." className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-(--shop-olive)" /></label></div>}

          <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4">
            <div className="grid grid-cols-2 gap-x-5 gap-y-2 text-sm">
              <span className="text-white/45">Linha</span><strong>{option.line} • {option.weight}</strong>
              <span className="text-white/45">Marmitas</span><strong>{quantity}</strong>
              <span className="text-white/45">Subtotal do combo</span><strong>{money(subtotal)}</strong>
              {premiumExtra > 0 && <><span className="text-(--shop-apricot)">Adicionais por proteínas especiais</span><strong className="text-(--shop-apricot)">{money(premiumExtra)}</strong></>}
              {isPersonalized && <><span className="text-(--shop-leaf)">Personalização ({personalizationPercent}%)</span><strong className="text-(--shop-leaf)">{money(personalizationExtra)}</strong></>}
              {complementItems.length > 0 && (
                <>
                  <span className="text-white/45">Complementos</span>
                  <strong className="text-right">{complementTotal > 0 ? money(complementTotal) : "Preço a confirmar"}</strong>
                </>
              )}
              <span className="text-white/45">Entrega</span><strong>{deliveryFee === 0 ? "Grátis" : money(deliveryFee)}</strong>
              <span className="border-t border-white/10 pt-2 font-black">{complementItems.some((item) => item.price === null) ? "Total parcial" : "Total"}</span><strong className="border-t border-white/10 pt-2 text-(--shop-apricot)">{money(grandTotal)}</strong>
            </div>
          </div>

          <div className="mt-4 grid gap-3">
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} autoComplete="name" placeholder="Seu nome completo" aria-label="Nome para o pedido" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm font-semibold outline-none focus:border-(--shop-olive)" />
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value.replace(/[^0-9+()\- ]/g, ""))} inputMode="tel" autoComplete="tel" placeholder="Seu WhatsApp / telefone" aria-label="WhatsApp para o pedido" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm font-semibold outline-none focus:border-(--shop-olive)" />
          </div>

          <div className="mt-4 rounded-2xl border border-(--shop-olive)/20 bg-(--shop-panel) p-4 text-sm text-white/55">
            <div className="font-black text-white">Pagamento pelo WhatsApp</div>
            <div className="mt-1">Ao tocar no botão, o pedido será preparado com seus sabores, valor e entrega. Você envia o comprovante do Pix pelo WhatsApp.</div>
            {hasPendingComplementPrice && (
              <div className="mt-3 rounded-xl bg-(--shop-orange)/10 px-3 py-2 text-xs font-bold text-(--shop-apricot)">
                Sanduíches e frutas estão selecionados para o pedido, mas o preço será confirmado pelo WhatsApp.
              </div>
            )}
          </div>

          <div className="nf-combo-actions sticky bottom-2 z-20 mt-5 flex gap-2 rounded-2xl border border-white/10 bg-(--shop-panel)/95 p-2 shadow-2xl backdrop-blur-xl">
            <button type="button" onClick={() => setStep(4)} aria-label="Voltar para os dados do pedido" className="inline-flex flex-1 items-center justify-center rounded-full border border-white/10 bg-white/5 px-5 py-3.5 font-bold text-white/70">Voltar</button>
            <button type="button" onClick={sendOrder} disabled={preview || !canPay} aria-busy={paymentStatus === "loading"} aria-label="Finalizar pedido no WhatsApp" className="inline-flex flex-[2] items-center justify-center gap-2 rounded-full bg-(--shop-orange) px-5 py-3.5 font-black text-black disabled:cursor-not-allowed disabled:opacity-30">
              {preview ? "Prévia • envio desativado" : paymentStatus === "loading" ? <><Loader2 size={17} className="animate-spin" /> Enviando...</> : <><ShoppingBag size={17} /> Finalizar no WhatsApp</>}
            </button>
          </div>
          {paymentStatus === "error" && <div role="alert" className="mt-3 rounded-xl border border-(--shop-orange)/30 bg-(--shop-orange)/10 p-3 text-center text-xs leading-5 text-(--shop-apricot)">Não conseguimos confirmar o registro automático do pedido. A mensagem foi aberta no WhatsApp; confira os itens e aguarde a confirmação da Nutrifit antes de pagar.</div>}
          {!customerReady && <div className="mt-3 text-center text-xs text-(--shop-apricot)">Informe seu nome e um WhatsApp válido para liberar o botão.</div>}
        </div>
      )}

      <div className="mt-5 text-center text-[11px] text-white/30">
        Pagamento antecipado via Pix. O pedido é confirmado após a confirmação do pagamento.
      </div>
    </div>
  );
}

type NutritionData = {kcal:number;protein:string;carbs:string;sugars:string;fat:string;sat:string;fiber:string;pctProtein:string;pctCarbs:string;pctFat:string;sodium:number;cholesterol:number;potassium:number;calcium:number;iron:string;magnesium:number;zinc:string;vitaminA:number;vitaminC:number;b12:string;profile:string;allergens:string};

const fitNutrition: Record<string,NutritionData> = {
  "Patinho com Abóbora": {
    "kcal": 430,
    "protein": "56,6",
    "carbs": "21,0",
    "sugars": "8,0",
    "fat": "13,3",
    "sat": "5,5",
    "fiber": "4,4",
    "pctProtein": "53%",
    "pctCarbs": "20%",
    "pctFat": "28%",
    "sodium": 460,
    "cholesterol": 132,
    "potassium": 1170,
    "calcium": 38,
    "iron": "5,8",
    "magnesium": 62,
    "zinc": "10,3",
    "vitaminA": 500,
    "vitaminC": 12,
    "b12": "3,8",
    "profile": "Equilibrada",
    "allergens": "Possível leite (creme)"
  },
  "Patinho com Batata-Doce": {
    "kcal": 470,
    "protein": "55,1",
    "carbs": "36,8",
    "sugars": "11,4",
    "fat": "11,1",
    "sat": "4,3",
    "fiber": "4,4",
    "pctProtein": "47%",
    "pctCarbs": "31%",
    "pctFat": "21%",
    "sodium": 470,
    "cholesterol": 128,
    "potassium": 1030,
    "calcium": 42,
    "iron": "5,6",
    "magnesium": 78,
    "zinc": "10,3",
    "vitaminA": 800,
    "vitaminC": 24,
    "b12": "3,8",
    "profile": "Equilibrada",
    "allergens": "-"
  },
  "Patinho com Legumes na Manteiga": {
    "kcal": 455,
    "protein": "57,2",
    "carbs": "12,4",
    "sugars": "5,4",
    "fat": "19,8",
    "sat": "9,6",
    "fiber": "5,0",
    "pctProtein": "50%",
    "pctCarbs": "11%",
    "pctFat": "39%",
    "sodium": 560,
    "cholesterol": 150,
    "potassium": 1050,
    "calcium": 68,
    "iron": "6,0",
    "magnesium": 66,
    "zinc": "10,3",
    "vitaminA": 380,
    "vitaminC": 48,
    "b12": "3,8",
    "profile": "Equilibrada",
    "allergens": "Leite (manteiga)"
  },
  "Frango Grelhado com Mix de Legumes": {
    "kcal": 300,
    "protein": "51,6",
    "carbs": "13,0",
    "sugars": "5,6",
    "fat": "4,3",
    "sat": "1,3",
    "fiber": "5,2",
    "pctProtein": "69%",
    "pctCarbs": "17%",
    "pctFat": "13%",
    "sodium": 492,
    "cholesterol": 134,
    "potassium": 995,
    "calcium": 69,
    "iron": "1,8",
    "magnesium": 75,
    "zinc": "2,0",
    "vitaminA": 309,
    "vitaminC": 50,
    "b12": "0,5",
    "profile": "Leve",
    "allergens": "-"
  },
  "Carne Acebolada com Legumes": {
    "kcal": 385,
    "protein": "51,4",
    "carbs": "13,5",
    "sugars": "6,0",
    "fat": "14,0",
    "sat": "5,2",
    "fiber": "4,9",
    "pctProtein": "53%",
    "pctCarbs": "14%",
    "pctFat": "33%",
    "sodium": 492,
    "cholesterol": 128,
    "potassium": 950,
    "calcium": 69,
    "iron": "5,6",
    "magnesium": 62,
    "zinc": "9,6",
    "vitaminA": 255,
    "vitaminC": 44,
    "b12": "3,5",
    "profile": "Leve",
    "allergens": "-"
  },
  "Frango ao Molho de Ervas com Legumes": {
    "kcal": 300,
    "protein": "51,4",
    "carbs": "12,0",
    "sugars": "5,2",
    "fat": "5,2",
    "sat": "1,5",
    "fiber": "4,5",
    "pctProtein": "69%",
    "pctCarbs": "16%",
    "pctFat": "15%",
    "sodium": 588,
    "cholesterol": 134,
    "potassium": 938,
    "calcium": 63,
    "iron": "1,7",
    "magnesium": 72,
    "zinc": "1,9",
    "vitaminA": 270,
    "vitaminC": 43,
    "b12": "0,5",
    "profile": "Leve",
    "allergens": "Confirmar molho"
  },
  "Lombo Suíno com Legumes Assados": {
    "kcal": 395,
    "protein": "50,1",
    "carbs": "13,0",
    "sugars": "5,6",
    "fat": "15,8",
    "sat": "4,9",
    "fiber": "5,2",
    "pctProtein": "51%",
    "pctCarbs": "13%",
    "pctFat": "36%",
    "sodium": 492,
    "cholesterol": 128,
    "potassium": 1100,
    "calcium": 72,
    "iron": "2,4",
    "magnesium": 72,
    "zinc": "4,3",
    "vitaminA": 303,
    "vitaminC": 40,
    "b12": "0,9",
    "profile": "Leve",
    "allergens": "-"
  },
  "Tilápia Fit com Arroz Branco e Legumes": {
    "kcal": 355,
    "protein": "43,3",
    "carbs": "34,6",
    "sugars": "2,8",
    "fat": "4,5",
    "sat": "1,5",
    "fiber": "4,2",
    "pctProtein": "49%",
    "pctCarbs": "39%",
    "pctFat": "12%",
    "sodium": 458,
    "cholesterol": 86,
    "potassium": 850,
    "calcium": 55,
    "iron": "1,7",
    "magnesium": 65,
    "zinc": "1,3",
    "vitaminA": 150,
    "vitaminC": 25,
    "b12": "2,9",
    "profile": "Leve",
    "allergens": "Peixe"
  },
  "Pernil Acebolado com Batata Inglesa": {
    "kcal": 460,
    "protein": "45,8",
    "carbs": "22,6",
    "sugars": "2,6",
    "fat": "20,4",
    "sat": "6,9",
    "fiber": "2,7",
    "pctProtein": "40%",
    "pctCarbs": "20%",
    "pctFat": "40%",
    "sodium": 458,
    "cholesterol": 142,
    "potassium": 1046,
    "calcium": 28,
    "iron": "2,1",
    "magnesium": 53,
    "zinc": "5,8",
    "vitaminA": 3,
    "vitaminC": 13,
    "b12": "1,1",
    "profile": "Equilibrada",
    "allergens": "-"
  },
  "Frango com Purê de Batata Inglesa": {
    "kcal": 395,
    "protein": "51,6",
    "carbs": "26,0",
    "sugars": "3,0",
    "fat": "9,3",
    "sat": "4,6",
    "fiber": "2,4",
    "pctProtein": "52%",
    "pctCarbs": "26%",
    "pctFat": "21%",
    "sodium": 692,
    "cholesterol": 150,
    "potassium": 995,
    "calcium": 59,
    "iron": "1,2",
    "magnesium": 69,
    "zinc": "2,0",
    "vitaminA": 59,
    "vitaminC": 10,
    "b12": "0,7",
    "profile": "Leve",
    "allergens": "Leite (purê)"
  },
  "Frango ao Molho de Mostarda com Batata": {
    "kcal": 335,
    "protein": "50,3",
    "carbs": "21,7",
    "sugars": "2,0",
    "fat": "5,1",
    "sat": "1,5",
    "fiber": "2,3",
    "pctProtein": "60%",
    "pctCarbs": "26%",
    "pctFat": "14%",
    "sodium": 561,
    "cholesterol": 134,
    "potassium": 989,
    "calcium": 22,
    "iron": "1,2",
    "magnesium": 64,
    "zinc": "1,9",
    "vitaminA": 12,
    "vitaminC": 12,
    "b12": "0,5",
    "profile": "Leve",
    "allergens": "Mostarda; confirmar molho"
  },
  "Escondidinho de Patinho Fit": {
    "kcal": 485,
    "protein": "57,5",
    "carbs": "26,0",
    "sugars": "3,0",
    "fat": "16,5",
    "sat": "7,8",
    "fiber": "2,4",
    "pctProtein": "48%",
    "pctCarbs": "22%",
    "pctFat": "31%",
    "sodium": 700,
    "cholesterol": 144,
    "potassium": 1070,
    "calcium": 58,
    "iron": "5,4",
    "magnesium": 62,
    "zinc": "10,3",
    "vitaminA": 50,
    "vitaminC": 10,
    "b12": "4,0",
    "profile": "Equilibrada",
    "allergens": "Leite (purê)"
  },
  "Frango Empanado Assado com Arroz Integral": {
    "kcal": 530,
    "protein": "45,7",
    "carbs": "62,1",
    "sugars": "1,2",
    "fat": "11,0",
    "sat": "2,9",
    "fiber": "6,0",
    "pctProtein": "34%",
    "pctCarbs": "47%",
    "pctFat": "19%",
    "sodium": 536,
    "cholesterol": 128,
    "potassium": 610,
    "calcium": 32,
    "iron": "2,0",
    "magnesium": 160,
    "zinc": "2,5",
    "vitaminA": 12,
    "vitaminC": 0,
    "b12": "0,5",
    "profile": "Mais energia",
    "allergens": "Glúten (empanado); possível ovo"
  },
  "Pernil Desfiado ao Molho com Arroz Integral": {
    "kcal": 575,
    "protein": "48,4",
    "carbs": "45,1",
    "sugars": "0,8",
    "fat": "22,1",
    "sat": "7,5",
    "fiber": "4,7",
    "pctProtein": "34%",
    "pctCarbs": "31%",
    "pctFat": "35%",
    "sodium": 558,
    "cholesterol": 144,
    "potassium": 685,
    "calcium": 26,
    "iron": "2,1",
    "magnesium": 135,
    "zinc": "6,3",
    "vitaminA": 3,
    "vitaminC": 0,
    "b12": "1,1",
    "profile": "Mais energia",
    "allergens": "Confirmar molho"
  }
};

const performanceNutrition: Record<string, NutritionData> = {
  "Chicken Parmesão": { kcal: 540, protein: "72,7", carbs: "39,0", sugars: "4,6", fat: "10,2", sat: "3,8", fiber: "5,8", pctProtein: "54%", pctCarbs: "29%", pctFat: "17%", sodium: 885, cholesterol: 187, potassium: 1090, calcium: 156, iron: "2,0", magnesium: 152, zinc: "3,1", vitaminA: 162, vitaminC: 22, b12: "0,7", profile: "Equilibrada", allergens: "Leite (parmesão)" },
  "Tilápia Power": { kcal: 475, protein: "56,1", carbs: "47,5", sugars: "7,4", fat: "6,7", sat: "2,1", fiber: "6,2", pctProtein: "47%", pctCarbs: "40%", pctFat: "13%", sodium: 583, cholesterol: 114, potassium: 1195, calcium: 65, iron: "2,2", magnesium: 146, zinc: "1,8", vitaminA: 475, vitaminC: 24, b12: "3,8", profile: "Leve", allergens: "Peixe" },
  "Beef & Sweet Potato": { kcal: 650, protein: "67,4", carbs: "55,7", sugars: "8,6", fat: "17,3", sat: "6,7", fiber: "4,9", pctProtein: "42%", pctCarbs: "34%", pctFat: "24%", sodium: 596, cholesterol: 170, potassium: 1015, calcium: 46, iron: "6,8", magnesium: 79, zinc: "12,8", vitaminA: 600, vitaminC: 18, b12: "4,6", profile: "Mais energia", allergens: "-" },
  "Chicken Sweet Potato": { kcal: 540, protein: "67,4", carbs: "55,7", sugars: "8,6", fat: "5,4", sat: "1,7", fiber: "4,9", pctProtein: "50%", pctCarbs: "41%", pctFat: "9%", sodium: 586, cholesterol: 178, potassium: 1035, calcium: 42, iron: "1,6", magnesium: 95, zinc: "2,6", vitaminA: 612, vitaminC: 18, b12: "0,6", profile: "Equilibrada", allergens: "-" },
  "Chicken Potato": { kcal: 475, protein: "68,5", carbs: "27,3", sugars: "4,8", fat: "10,0", sat: "4,5", fiber: "4,1", pctProtein: "58%", pctCarbs: "23%", pctFat: "19%", sodium: 805, cholesterol: 192, potassium: 1285, calcium: 78, iron: "1,8", magnesium: 92, zinc: "2,5", vitaminA: 174, vitaminC: 28, b12: "0,8", profile: "Leve", allergens: "Leite (purê)" },
  "Patinho Strong": { kcal: 630, protein: "76,4", carbs: "43,9", sugars: "6,0", fat: "16,6", sat: "6,8", fiber: "4,9", pctProtein: "48%", pctCarbs: "28%", pctFat: "24%", sodium: 588, cholesterol: 173, potassium: 1240, calcium: 36, iron: "7,4", magnesium: 73, zinc: "13,8", vitaminA: 375, vitaminC: 9, b12: "5,0", profile: "Mais energia", allergens: "Possível leite (purê)" },
  "Chicken Rice": { kcal: 535, protein: "69,5", carbs: "48,6", sugars: "2,8", fat: "6,8", sat: "1,9", fiber: "5,0", pctProtein: "52%", pctCarbs: "36%", pctFat: "11%", sodium: 594, cholesterol: 178, potassium: 955, calcium: 48, iron: "1,7", magnesium: 82, zinc: "2,7", vitaminA: 162, vitaminC: 20, b12: "0,6", profile: "Equilibrada", allergens: "-" },
  "Beef Pasta": { kcal: 645, protein: "80,6", carbs: "42,7", sugars: "5,8", fat: "17,0", sat: "6,2", fiber: "7,3", pctProtein: "50%", pctCarbs: "26%", pctFat: "24%", sodium: 826, cholesterol: 170, potassium: 1157, calcium: 54, iron: "8,4", magnesium: 120, zinc: "14,3", vitaminA: 92, vitaminC: 16, b12: "5,0", profile: "Mais energia", allergens: "Glúten (macarrão)" }
};

const saladsNutrition: Record<string, NutritionData> = {
  "Mango Fresh": { kcal: 330, protein: "36,0", carbs: "19,4", sugars: "13,7", fat: "11,9", sat: "2,3", fiber: "3,7", pctProtein: "44%", pctCarbs: "24%", pctFat: "33%", sodium: 381, cholesterol: 89, potassium: 846, calcium: 66, iron: "1,8", magnesium: 87, zinc: "1,7", vitaminA: 257, vitaminC: 35, b12: "0,3", profile: "Equilibrada", allergens: "Oleaginosas (castanhas e amêndoas)" },
  "Green Power": { kcal: 355, protein: "38,8", carbs: "16,6", sugars: "4,1", fat: "14,7", sat: "2,4", fiber: "9,7", pctProtein: "44%", pctCarbs: "19%", pctFat: "37%", sodium: 301, cholesterol: 89, potassium: 1103, calcium: 100, iron: "2,8", magnesium: 108, zinc: "2,4", vitaminA: 259, vitaminC: 46, b12: "0,3", profile: "Equilibrada", allergens: "" },
  "Tropical Chicken": { kcal: 255, protein: "35,3", carbs: "20,6", sugars: "9,6", fat: "3,3", sat: "0,9", fiber: "4,5", pctProtein: "56%", pctCarbs: "33%", pctFat: "12%", sodium: 311, cholesterol: 89, potassium: 879, calcium: 68, iron: "1,8", magnesium: 69, zinc: "1,4", vitaminA: 474, vitaminC: 53, b12: "0,3", profile: "Leve", allergens: "-" },
  "Avocado Chicken": { kcal: 310, protein: "34,9", carbs: "12,5", sugars: "4,0", fat: "13,5", sat: "2,3", fiber: "6,0", pctProtein: "45%", pctCarbs: "16%", pctFat: "39%", sodium: 417, cholesterol: 89, potassium: 955, calcium: 58, iron: "1,7", magnesium: 66, zinc: "1,6", vitaminA: 388, vitaminC: 20, b12: "0,3", profile: "Equilibrada", allergens: "Confirmar ingredientes do molho" },
  "Caesar Chicken": { kcal: 335, protein: "41,5", carbs: "22,8", sugars: "6,2", fat: "8,4", sat: "3,6", fiber: "3,8", pctProtein: "50%", pctCarbs: "27%", pctFat: "23%", sodium: 655, cholesterol: 102, potassium: 750, calcium: 223, iron: "1,9", magnesium: 60, zinc: "1,9", vitaminA: 305, vitaminC: 10, b12: "0,5", profile: "Equilibrada", allergens: "Glúten (croutons); leite (queijo); possível ovo" },
  "Summer Salad": { kcal: 210, protein: "34,9", carbs: "11,3", sugars: "5,2", fat: "3,0", sat: "0,8", fiber: "4,1", pctProtein: "66%", pctCarbs: "21%", pctFat: "13%", sodium: 317, cholesterol: 89, potassium: 916, calcium: 79, iron: "2,0", magnesium: 62, zinc: "1,4", vitaminA: 558, vitaminC: 37, b12: "0,3", profile: "Leve", allergens: "-" }
};

const nutritionRows = (n: NutritionData) => [
  ["Valor energético",n.kcal+" kcal"],["Proteínas",n.protein+" g"],["Carboidratos",n.carbs+" g"],["Açúcares totais",n.sugars+" g"],["Gorduras totais",n.fat+" g"],["Gorduras saturadas",n.sat+" g"],["Fibras alimentares",n.fiber+" g"],
  ["Sódio",n.sodium+" mg"],["Colesterol",n.cholesterol+" mg"],["Potássio",n.potassium+" mg"],["Cálcio",n.calcium+" mg"],["Ferro",n.iron+" mg"],["Magnésio",n.magnesium+" mg"],["Zinco",n.zinc+" mg"],["Vitamina A",n.vitaminA+" mcg RAE"],["Vitamina C",n.vitaminC+" mg"],["Vitamina B12",n.b12+" mcg"]
];

function findNutritionData(source: Record<string, NutritionData>, productName: string): NutritionData | undefined {
  const key = Object.keys(source).find((name) => normalizeText(name) === normalizeText(productName));
  return key ? source[key] : undefined;
}

function getNutritionForProduct(product: Product): NutritionData | undefined {
  if (product.line === "FIT") return findNutritionData(fitNutrition, product.name);
  if (product.line === "PERFORMANCE") return findNutritionData(performanceNutrition, product.name);
  if (product.line === "SALADAS") return findNutritionData(saladsNutrition, product.name);
  return undefined;
}

function allergenDisclosure(value: string): string {
  const text = value.trim();
  if (!text || text === "-") return "Não informado. Confirme com a equipe Nutrifit antes de consumir.";
  if (/confirmar|possível/i.test(text)) return text + ". Confirme com a equipe Nutrifit antes de consumir.";
  return text + ". Confirme com a equipe sobre possíveis traços por contaminação cruzada.";
}

// Mobile line sections show two cards first, with a full-width view-all action below.
function ProductCard({ product, onAdd }: { product: Product; onAdd: (product: Product) => void }) {
  const nutrition = getNutritionForProduct(product);
  return (
    <>
    <article data-item={product.name} data-line={product.line} className="nf-mobile-meal group relative flex flex-col sm:hidden min-w-0 w-full overflow-hidden rounded-[1.25rem] border border-white/15 bg-(--shop-panel) shadow-[0_12px_35px_rgba(0,0,0,.22)]">
      <div className="relative aspect-[1.55/1] w-full overflow-hidden bg-black">
        {product.comingSoon ? (
          <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_center,_rgba(108,114,45,.16),_transparent_60%),linear-gradient(145deg,#171d10,#080a07)] p-4 text-center">
            <div><div className="text-[10px] font-black uppercase tracking-[.18em] text-(--shop-leaf)">Novidade</div><div className="mt-2 text-2xl font-black text-white">EM BREVE</div></div>
          </div>
        ) : product.crop ? (
          <div aria-label={product.name} role="img" className="absolute inset-0 bg-cover bg-no-repeat" style={{ backgroundImage: `url(${product.image})`, backgroundSize: product.name === "Tilápia Fit com Arroz Branco e Legumes" && product.line === "FIT" ? "contain" : "400% 200%", backgroundPosition: product.name === "Tilápia Fit com Arroz Branco e Legumes" && product.line === "FIT" ? "center" : product.crop, backgroundRepeat: "no-repeat" }} />
        ) : (
          <img src={product.image} alt={product.name} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-2.5">
        <h3 className="break-words text-[13px] font-black leading-snug text-white">{product.name}</h3>
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-(--shop-olive) bg-black/60 px-2 py-1 text-[10px] font-black text-(--shop-leaf)">{product.line || "NUTRIFIT"} {product.weight ? product.weight : ""}</span>
          <span className="whitespace-nowrap text-[17px] font-black leading-tight text-(--shop-apricot)">{product.price}</span>
        </div>
        <button type="button" disabled={product.comingSoon} onClick={() => onAdd(product)} aria-label={`Adicionar ${product.name}`} className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xl bg-(--shop-orange) px-2 py-2 text-xs font-black text-black active:scale-95"><Plus size={18} strokeWidth={3} className="shrink-0" /> Adicionar</button>
      </div>
      {nutrition && <div className="grid grid-cols-2 gap-x-1 gap-y-2 border-t border-white/10 bg-(--shop-panel) px-2 py-2 text-center">{[[`${nutrition.kcal} kcal`,"Energia"],[`${nutrition.protein} g`,"Proteína"],[`${nutrition.carbs} g`,"Carboidrato"],[`${nutrition.fat} g`,"Gordura"]].map(([value,label])=><div key={label}><div className="text-[11px] font-black text-(--shop-leaf)">{value}</div><div className="text-[9px] text-white/45">{label}</div></div>)}</div>}
      <div className="grid grid-cols-1 items-start gap-1.5 border-t border-white/10 bg-(--shop-panel) p-2">
        <details className="min-w-0 overflow-hidden rounded-xl border border-(--shop-olive)/80 bg-(--shop-panel) text-left">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-center gap-2 px-2 py-3 text-center text-[12px] font-black text-(--shop-leaf) [&::-webkit-details-marker]:hidden"><Salad size={19} className="shrink-0"/><span>Ingredientes</span></summary>
          <div className="border-t border-(--shop-olive)/35 p-3 text-xs leading-relaxed text-white/85">{product.description || "Consulte a equipe Nutrifit para confirmar a composição deste prato."}</div>
        </details>
        {(product.line === "FIT" || product.line === "PERFORMANCE" || product.line === "SALADAS") && <details className="min-w-0 overflow-hidden rounded-xl border border-(--shop-orange)/85 bg-(--shop-panel) text-left">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-center gap-2 px-2 py-3 text-center text-[12px] font-black text-(--shop-apricot) [&::-webkit-details-marker]:hidden"><ChartPie size={19} className="shrink-0"/><span>Estimativa nutricional</span></summary>
          <div className="border-t border-(--shop-orange)/35 p-3 text-xs text-white/85">
            {nutrition ? <>
              <p className="mb-2 font-bold text-white">Nutrifit · porção de {product.weight || (product.line === "FIT" || product.line === "SALADAS" ? "350 g" : "450 g")}</p>
              {nutritionRows(nutrition).map(([label, value]) => <p key={label} className="flex justify-between gap-3 border-b border-white/10 py-2"><span>{label}</span><b className="text-right">{value}</b></p>)}
              <div className="mt-3 rounded-lg bg-white/[.04] p-3"><p className="font-bold">Distribuição calórica estimada</p><p className="mt-1">Proteínas: {nutrition.pctProtein} · Carboidratos: {nutrition.pctCarbs} · Gorduras: {nutrition.pctFat}</p><p className="mt-2 text-[10px] leading-relaxed text-white/50">Valores informativos ainda sem rastreabilidade completa por receita; podem variar conforme ingredientes, preparo e porcionamento.</p></div>
              <p className="mt-2"><b>Alergênicos:</b> {allergenDisclosure(nutrition.allergens)}</p>
            </> : <p className="rounded-lg bg-white/[.04] p-3 leading-relaxed text-white/70">A tabela nutricional deste prato está em validação. Para evitar divulgar valores incorretos, confirme a ficha técnica com a equipe Nutrifit.</p>}
          </div>
        </details>}
      </div>
      
    </article>
    <article data-item={product.name} data-line={product.line} className="nf-desktop-meal hidden sm:flex group min-w-0 h-full flex-col overflow-hidden rounded-[1.35rem] border border-white/10 bg-(--shop-panel) shadow-[0_12px_35px_rgba(0,0,0,.18)] transition hover:-translate-y-1 hover:border-(--shop-olive)/35">
      <div className="aspect-[4/3] w-full shrink-0 overflow-hidden bg-black">
        {product.comingSoon ? (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_center,_rgba(108,114,45,.16),_transparent_60%),linear-gradient(145deg,#171d10,#080a07)] p-5 text-center">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[.24em] text-(--shop-leaf) sm:text-xs">Novidade</div>
              <div className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">EM BREVE</div>
              <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-(--shop-orange)" />
              <div className="mt-3 text-[10px] font-semibold text-white/45 sm:text-xs">Novo prato Nutrifit</div>
            </div>
          </div>
        ) : product.crop ? (
          <div
            aria-label={product.name}
            role="img"
            className="h-full w-full bg-cover bg-no-repeat transition duration-500 group-hover:scale-105"
            style={{ backgroundImage: `url(${product.image})`, backgroundSize: product.name === "Tilápia Fit com Arroz Branco e Legumes" && product.line === "FIT" ? "contain" : "400% 200%", backgroundPosition: product.name === "Tilápia Fit com Arroz Branco e Legumes" && product.line === "FIT" ? "center" : product.crop, backgroundRepeat: "no-repeat" }}
          />
        ) : (
          <img src={product.image} alt={product.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 break-words text-[12px] font-black leading-[1.15] text-(--shop-apricot) sm:text-lg">{product.name}</h3>
          <span className="shrink-0 text-[9px] font-black text-white/45">{product.weight}</span>
        </div>
        <p className="mt-1 text-[11px] leading-5 text-white/75 sm:text-sm sm:leading-6">{product.description}</p>
        {nutrition && <div className="mt-2 grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-(--shop-panel) px-2 py-2 text-center">{[[`${nutrition.kcal} kcal`,"Energia"],[`${nutrition.protein} g`,"Proteína"],[`${nutrition.carbs} g`,"Carboidrato"],[`${nutrition.fat} g`,"Gordura"]].map(([value,label])=><div key={label}><div className="text-[11px] font-black text-(--shop-leaf)">{value}</div><div className="text-[9px] text-white/45">{label}</div></div>)}</div>}
                        <div className="mt-2 grid grid-cols-2 items-start gap-2">
                          <details className="min-w-0 overflow-hidden rounded-xl border border-(--shop-olive)/80 bg-(--shop-panel) text-left">
                            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center gap-1.5 px-2 py-2.5 text-center text-[11px] font-black text-(--shop-leaf) [&::-webkit-details-marker]:hidden"><Salad size={17}/><span>Ingredientes</span></summary>
                            <div className="border-t border-(--shop-olive)/35 p-3 text-xs leading-relaxed text-white/85">{product.description || "Consulte a equipe Nutrifit para confirmar a composição deste prato."}</div>
                          </details>
                          {(product.line === "FIT" || product.line === "PERFORMANCE" || product.line === "SALADAS") && (() => {
                            const n = getNutritionForProduct(product);
                            return <details className="min-w-0 overflow-hidden rounded-xl border border-(--shop-orange)/85 bg-(--shop-panel) text-left">
                              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center gap-1.5 px-2 py-2.5 text-center text-[11px] font-black text-(--shop-apricot) [&::-webkit-details-marker]:hidden"><ChartPie size={17}/><span>Estimativa nutricional</span></summary>
                              <div className="border-t border-(--shop-orange)/35 p-2.5 text-[11px] text-white/80">
                                {n ? <>
                                  <p className="mb-1 font-bold text-white">Nutrifit · porção de {product.weight || (product.line === "SALADAS" || product.line === "FIT" ? "350 g" : "450 g")}</p>
                                  {nutritionRows(n).map(([label, value]) => <p key={label} className="flex justify-between gap-3 border-b border-white/5 py-1"><span>{label}</span><b className="text-right">{value}</b></p>)}
                                  <div className="mt-2 rounded-lg bg-white/[.04] p-2"><p className="font-bold text-white">Distribuição calórica estimada</p><p className="mt-1">Proteínas: {n.pctProtein} · Carboidratos: {n.pctCarbs} · Gorduras: {n.pctFat}</p><p className="mt-2 text-[10px] leading-relaxed text-white/50">Valores informativos ainda sem rastreabilidade completa por receita; podem variar conforme ingredientes, preparo e porcionamento.</p></div>
                                  <p className="mt-2"><b className="text-white">Alergênicos:</b> {allergenDisclosure(n.allergens)}</p>
                                </> : <p className="rounded-lg bg-white/[.04] p-3 text-[11px] leading-relaxed text-white/70">A tabela nutricional deste prato está em validação. Para não divulgar valores incorretos, confirme a ficha técnica com a equipe Nutrifit.</p>}
                              </div>
                            </details>;
                          })()}
                        </div>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2.5">
          <div className="shrink-0 whitespace-nowrap text-[13px] font-black leading-none text-(--shop-apricot) sm:text-xl">{product.price}</div>
          <button type="button" disabled={product.comingSoon} onClick={() => onAdd(product)} aria-label={`Adicionar ${product.name}`} className="ml-auto inline-flex min-h-9 shrink-0 items-center justify-center gap-1 rounded-full bg-(--shop-leaf) px-3 py-2 text-[10px] font-black text-black sm:min-h-11 sm:px-4 sm:py-2.5 sm:text-sm">
            <Plus size={15} strokeWidth={3} /> Adicionar
          </button>
        </div>
      </div>
    </article>
    </>
  );
}
function Section({ id, eyebrow, title, subtitle, products, featuredNames, onAdd, catalogStatus, catalogComboPrices, catalogComboStatus, comboComplements, traditionalComplements, deliveryFees, deliveryFeeStatus }: { id:string; eyebrow:string; title:string; subtitle:string; products:Product[]; featuredNames: string[]; onAdd: (product: Product) => void; catalogStatus: CatalogLoadStatus; catalogComboPrices: CatalogComboPriceMap; catalogComboStatus: CatalogLoadStatus; comboComplements: ComplementOption[]; traditionalComplements: Product[]; deliveryFees: DeliveryFeeRow[]; deliveryFeeStatus: DeliveryFeeState["status"] }) {
  const [expanded, setExpanded] = useState(false);
  const [purchaseMode, setPurchaseMode] = useState<"combo" | "individual">("individual");
  const [selectedComboQuantity, setSelectedComboQuantity] = useState<number | null>(null);
  const isMealLine = id === "cardapio" || id === "performance" || id === "tradicional";
  useEffect(() => {
    const node = document.getElementById(id);
    const open = () => { setExpanded(true); setPurchaseMode("individual"); };
    node?.addEventListener("nf:open",open);
    return () => node?.removeEventListener("nf:open",open);
  },[id]);
  const comboLineIndex = id === "performance" ? 1 : id === "tradicional" ? 2 : 0;
  const lineCombo = comboOptions[comboLineIndex];
  const visibleProducts = expanded ? products : products.slice(0, 3);
  const hiddenCount = Math.max(products.length - 3, 0);
  const coverProduct = products[0];

  return (
    <section id={id} className="scroll-mt-24 mx-auto max-w-7xl px-4 py-3 sm:px-5 sm:py-9 md:px-8">
      <div className="hidden items-end justify-between gap-3 sm:flex">
        <div className="min-w-0">
          <div className="text-xs font-black uppercase tracking-[.2em] text-(--shop-apricot)">{eyebrow}</div>
          <h2 className="mt-1.5 text-3xl font-black sm:text-4xl md:text-5xl">
            {id === "cardapio" ? <><span className="text-(--shop-leaf)">LINHA FIT</span> <span className="text-(--shop-leaf)">• 350 G</span></> : <span className="text-(--shop-leaf)">{title}</span>}
          </h2>
          <p className="mt-1.5 text-sm text-white/50 sm:text-base">{subtitle}</p>
        </div>

      </div>

      <button
        type="button"
        onClick={() => { setExpanded((current) => { const next = !current; if (next) { setPurchaseMode("individual"); setSelectedComboQuantity(null); } return next; }); }}
        aria-expanded={expanded}
        aria-controls={`nf-line-options-${id}`}
        className="nf-line-banner group relative mt-1 flex min-h-[126px] w-full items-stretch overflow-hidden rounded-[1.25rem] border border-white/15 bg-(--shop-panel) text-left shadow-[0_12px_35px_rgba(0,0,0,.22)] sm:hidden"
      >
        <div className="relative z-10 flex w-[58%] flex-col justify-center p-4 pr-2">
          <div className="text-[10px] font-black uppercase tracking-[.18em] text-(--shop-leaf)">{id === "cardapio" ? "MARMITAS" : id === "performance" ? "MARMITAS" : id === "tradicional" ? "MARMITAS" : eyebrow}</div>
          <div className="mt-1 text-xl font-black leading-tight text-(--shop-apricot)">{id === "cardapio" ? "FIT" : id === "performance" ? "PERFORMANCE" : id === "tradicional" ? "TRADICIONAL" : title.replace("Linha ", "")}</div>
          <div className="mt-0.5 text-lg font-semibold leading-tight text-(--shop-apricot)">{id === "cardapio" ? "350 g" : id === "performance" ? "450 g" : id === "tradicional" ? "500 g" : ""}</div>
          <div className="mt-1 line-clamp-2 text-[11px] leading-4 text-white/70">{id === "cardapio" ? "Leve, equilibrada e saborosa." : id === "performance" ? "Mais proteína para o seu resultado." : id === "tradicional" ? "O sabor de sempre, com mais equilíbrio." : subtitle}</div>
        </div>
        <div className="absolute inset-y-0 right-0 w-[53%]">
          {coverProduct && !coverProduct.comingSoon ? (
            coverProduct.crop ? (
              <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${coverProduct.image})`, backgroundSize: "cover", backgroundPosition: coverProduct.crop }} />
            ) : (
              <img src={coverProduct.image} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-active:scale-[1.02]" loading="lazy" />
            )
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_center,_rgba(108,114,45,.18),_transparent_60%),linear-gradient(145deg,#171d10,#080a07)]"><ChefHat size={54} className="text-(--shop-leaf)" /></div>
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-(--shop-panel) via-(--shop-panel)/25 to-transparent" />
        </div>
        <div className="absolute bottom-3 right-3 z-20 grid h-9 w-9 place-items-center rounded-full bg-(--shop-orange) text-black shadow-lg">
          {expanded ? <ChevronUp size={21} strokeWidth={2.8} /> : <ArrowRight size={21} strokeWidth={2.8} />}
        </div>
      </button>

      {expanded && isMealLine && (
        <div className="mt-4 space-y-3 sm:hidden">
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-(--shop-panel) p-1.5">
            <button type="button" onClick={() => { setPurchaseMode("combo"); setSelectedComboQuantity(null); }} className={`rounded-xl px-2 py-3 text-center transition ${purchaseMode === "combo" ? "bg-(--shop-orange) text-black" : "bg-white/[.04] text-white/65"}`}>
              <span className="block text-sm font-black">Montar combo</span>
              <span className="mt-0.5 block text-[10px] font-medium">(escolha seus sabores)</span>
            </button>
            <button type="button" onClick={() => { setPurchaseMode("individual"); setSelectedComboQuantity(null); }} className={`rounded-xl px-2 py-3 text-center transition ${purchaseMode === "individual" ? "bg-(--shop-orange) text-black" : "bg-white/[.04] text-white/65"}`}>
              <span className="block text-sm font-black">Compra individual</span>
              <span className="mt-0.5 block text-[10px] font-medium">(preço por unidade)</span>
            </button>
          </div>

          {purchaseMode === "combo" && selectedComboQuantity === null && (
            <div className="rounded-2xl border border-white/10 bg-(--shop-panel) p-3">
              <h3 className="text-base font-black">Escolha a quantidade do combo</h3>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {([5, 7, 10, 14, 20] as const).map((quantity) => {
                  const priceValue = catalogComboPrices[lineCombo.line]?.[quantity];
                  const price = priceValue !== undefined ? money(priceValue) : null;
                  const unitPrice = priceValue !== undefined ? priceValue / quantity : 0;
                  return (
                    <button key={quantity} type="button" disabled={priceValue === undefined || catalogComboStatus !== "ready"} onClick={() => setSelectedComboQuantity(quantity)} className="rounded-2xl border border-white/15 bg-(--shop-panel) p-3 text-left transition active:scale-[.99] hover:border-(--shop-orange)">
                      <span className="block text-sm font-black">{quantity} marmitas</span>
                      <span className="mt-1 block text-xl font-black text-(--shop-leaf)">{price}</span>
                      <span className="mt-0.5 block text-xs text-white/60">{money(unitPrice)} cada</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {purchaseMode === "combo" && selectedComboQuantity !== null && (
            <div className="rounded-2xl border border-(--shop-olive)/25 bg-(--shop-panel) p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-(--shop-leaf)">Combo selecionado</div>
                  <div className="mt-0.5 text-sm font-black">{selectedComboQuantity} marmitas • {catalogComboPrices[lineCombo.line]?.[selectedComboQuantity] !== undefined ? money(catalogComboPrices[lineCombo.line][selectedComboQuantity]) : "Preço indisponível"}</div>
                </div>
                <button type="button" onClick={() => setSelectedComboQuantity(null)} className="text-xs font-black text-(--shop-apricot) underline underline-offset-4">Alterar</button>
              </div>
              <ComboBuilder key={`${id}-${selectedComboQuantity}`} initialLine={comboLineIndex} initialQuantity={selectedComboQuantity} initialStep={2} autoScroll={false} productsOverride={products} complementsOverride={comboComplements} catalogProductsReady={catalogStatus === "ready"} catalogComboPrices={catalogComboPrices} catalogComboReady={catalogComboStatus === "ready"} deliveryFees={deliveryFees} deliveryFeeStatus={deliveryFeeStatus} />
            </div>
          )}
        </div>
      )}

      <div id={`nf-line-options-${id}`} className={expanded && (!isMealLine || purchaseMode === "individual") ? "block" : "hidden sm:block"}>
        {catalogStatus === "loading" && <p className="rounded-xl border border-white/10 p-4 text-sm text-white/60">Carregando cardápio e preços oficiais...</p>}
        {catalogStatus === "error" && <p role="alert" className="rounded-xl border border-red-500/30 p-4 text-sm text-red-200">Não foi possível carregar o cardápio. A compra está temporariamente indisponível para evitar valores incorretos.</p>}
        {catalogStatus === "ready" && products.length === 0 && <p className="rounded-xl border border-white/10 p-4 text-sm text-white/60">Não há produtos ativos nesta linha no momento.</p>}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-5 sm:gap-4 lg:grid-cols-3">
        {visibleProducts.map((product) => (
          <div key={product.name} className={!expanded && visibleProducts.indexOf(product) === 2 ? "hidden lg:block" : ""}>
            <ProductCard product={product} onAdd={onAdd} />
          </div>
        ))}
        </div>
      </div>
      {expanded && id === "tradicional" && (
        <div className="mt-5 overflow-hidden rounded-[1.35rem] border border-(--shop-olive)/25 bg-gradient-to-br from-(--shop-panel) via-(--shop-panel) to-(--shop-panel)">
          <div className="border-b border-white/10 px-4 py-4 sm:px-5 sm:py-5">
            <div className="text-[10px] font-black uppercase tracking-[.2em] text-(--shop-apricot)">Linha Tradicional • complementos</div>
            <h3 className="mt-1 text-2xl font-black sm:text-3xl">COMPLEMENTE <span className="text-(--shop-apricot)">SUA REFEIÇÃO</span></h3>
            <p className="mt-1.5 text-sm text-white/45">Adicione um acompanhamento ou uma porção extra sem sair da Linha Tradicional.</p>
          </div>
          <div className="grid grid-cols-2 gap-px bg-white/5 sm:grid-cols-2 md:grid-cols-4">
            {traditionalComplements.map((item) => (
              <article key={item.name} className="bg-(--shop-panel) p-3.5 sm:p-4">
                <div className="grid min-h-[118px] content-between">
                  <div>
                    <div className="grid h-10 w-10 place-items-center rounded-xl border border-(--shop-orange)/25 bg-(--shop-orange)/10 text-xl">
                      {item.name === "Arroz Branco" ? "🍚" : item.name === "Feijão" ? "🫘" : item.name === "Farofa" ? "🥘" : item.name === "Purê de Batata" ? "🥔" : item.name === "Macarrão" ? "🍝" : item.name === "Couve Refogada" ? "🥬" : "🥩"}
                    </div>
                    <h4 className="mt-2.5 text-sm font-black leading-tight sm:text-base">{item.name}</h4>
                    <div className="mt-1 text-[10px] font-bold uppercase tracking-[.12em] text-white/30">{item.weight}</div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-base font-black text-(--shop-apricot)">{item.price}</span>
                    <button type="button" onClick={() => onAdd(item)} aria-label={"Adicionar " + item.name} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-(--shop-leaf) text-black transition hover:scale-105"><Plus size={17} strokeWidth={3} /></button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="flex items-center gap-2 border-t border-white/10 bg-black/15 px-4 py-3 text-[11px] font-bold text-white/35 sm:px-5">
            <ChefHat size={15} className="shrink-0 text-(--shop-apricot)" />
            <span>A porção de carne acompanha a opção disponível na produção do dia.</span>
          </div>
        </div>
      )}
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => {setPurchaseMode("individual");setSelectedComboQuantity(null);setExpanded((current) => !current);}}
          aria-expanded={expanded}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-[1.15rem] border border-(--shop-olive)/45 bg-(--shop-olive)/[.07] px-4 py-3.5 text-xs font-black text-(--shop-leaf) transition hover:border-(--shop-olive)/70 hover:bg-(--shop-olive)/[.12] active:scale-[.99] sm:mt-4 sm:py-4 sm:text-sm"
        >
          <span>{expanded ? "Mostrar menos" : "Ver todos os pratos da linha"}</span>
          <ArrowRight size={16} className={expanded ? "rotate-[-90deg]" : ""} />
        </button>
      )}
      {expanded && hiddenCount > 0 && (
        <div className="mt-3 text-center text-[11px] font-bold text-white/30">{products.length} opções disponíveis nesta linha.</div>
      )}
    </section>
  );
}

export default function Home() {
  useStorefront();
  const [bannerIndex, setBannerIndex] = useState(0);
  const [bannerPaused,setBannerPaused]=useState(false);
  const bannerSlides = [
    { image: "/images/nutrifit-banner-1-fit.png", eyebrow: "Nutrifit • Juiz de Fora", title: "Sua semana resolvida. Sua alimentação em dia.", text: "Escolha suas marmitas favoritas, organize sua rotina e receba em casa em Juiz de Fora.", cta: "Montar meu combo", href: "#combos", source: "banner_cardapio" },
    { image: "/images/nutrifit-banner-2-tradicional.png", eyebrow: "Linha FIT • 350 g", title: "Comida de verdade para quem quer comer bem.", text: "Opções equilibradas para variar sua rotina sem abrir mão do sabor.", cta: "Conhecer a FIT", href: "#cardapio", source: "banner_fit" },
    { image: "/images/nutrifit-banner-3-plano.png", eyebrow: "Plano alimentar personalizado", title: "Você traz o plano. A Nutrifit prepara as refeições.", text: "Marmitas personalizadas de acordo com suas metas e orientação nutricional.", cta: "Saiba como funciona", href: "#plano-alimentar", source: "banner_nutricionista", benefits: [
      { label: "Alimentação planejada", icon: "apple" },
      { label: "Suporte às suas metas", icon: "dumbbell" },
      { label: "Mais saúde e resultados", icon: "clipboard" },
    ] },
  ] as const;
  useEffect(() => {
    if(bannerPaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if(!document.hidden) setBannerIndex((current) => (current + 1) % bannerSlides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [bannerSlides.length,bannerPaused]);

  const [checkout,setCheckout] = useState(false);
  const [catalogRetry,setCatalogRetry]=useState(0);
  const [contactMenuOpen, setContactMenuOpen] = useState(false);
  const [juiceShowcaseIndex, setJuiceShowcaseIndex] = useState(0);
  const [selectedJuiceSize, setSelectedJuiceSize] = useState<"500 ml" | "300 ml">("500 ml");
  const [comboOpen, setComboOpen] = useState(false);
  const [comboLineIndex, setComboLineIndex] = useState(0);
  const [topComboOpen, setTopComboOpen] = useState(false);
  const [featuredCombo, setFeaturedCombo] = useState<{line:number;quantity:number;week?:string[]}|null>(null);
  const [featuredLine,setFeaturedLine] = useState(0);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [repeatItems,setRepeatItems]=useState<{name:string;line:string;quantity:number}[]>([]);
  const [repeatNotice,setRepeatNotice]=useState("");
  const snackDialog = useRef<HTMLDialogElement>(null);
  const [snackSandwich, setSnackSandwich] = useState("Frango com Alface e Tomate");
  const [snackJuice, setSnackJuice] = useState("Suco de Laranja — 300 ml");
  const [snackFruit, setSnackFruit] = useState("Mamão");

  const [cartHydrated, setCartHydrated] = useState(false);
  const catalogProductState = useCatalogProducts(catalogRetry);
  const catalogComboState = useCatalogComboPrices(catalogRetry);
  const deliveryFeeState = useDeliveryFees();
  const catalogProductsByLine: Record<string, Product[]> = {
    FIT: catalogProductState.products.filter((product) => product.line === "FIT" && product.category === "marmita"),
    PERFORMANCE: catalogProductState.products.filter((product) => product.line === "PERFORMANCE" && product.category === "marmita"),
    TRADICIONAL: catalogProductState.products.filter((product) => product.line === "TRADICIONAL" && product.category === "marmita"),
    SALADAS: catalogProductState.products.filter((product) => product.line === "SALADAS" && product.category === "salada"),
  };
  const catalogComboComplements: ComplementOption[] = catalogProductState.products
    .filter((product) => ["suco", "sanduiche", "fruta"].includes(product.category || ""))
    .map((product) => ({
      name: product.name,
      category: product.category === "suco" ? "SUCOS" : product.category === "sanduiche" ? "SANDUÍCHES" : "FRUTAS",
      description: product.description,
      price: parseMoney(product.price),
      image: product.image || undefined,
      emoji: product.category === "suco" ? "🥤" : product.category === "sanduiche" ? "🥪" : "🍓",
    }));
  const catalogTraditionalComplements = catalogProductState.products.filter((product) => product.category === "complemento" && product.line === "COMPLEMENTOS");
  const catalogSnackBox = catalogProductState.products.find((product) => product.category === "complemento" && product.line === "SNACK BOX");
  const catalogJuiceProducts = catalogProductState.products.filter((product) => product.category === "suco");
  const catalogSandwiches = catalogComboComplements.filter((product) => product.category === "SANDUÍCHES");
  const catalogJuices300 = catalogJuiceProducts.filter((product) => product.weight === "300 ml");
  const catalogFruits = catalogComboComplements.filter((product) => product.category === "FRUTAS");
  const getCatalogJuicePrice = (flavorName: string, size: "300 ml" | "500 ml") =>
    catalogJuiceProducts.find((product) => product.name === `${flavorName} — ${size}`)?.price || "Indisponível";
  const catalogFit = catalogProductsByLine.FIT;
  const catalogPerformance = catalogProductsByLine.PERFORMANCE;
  const catalogTraditional = catalogProductsByLine.TRADICIONAL;
  const catalogSalads = catalogProductsByLine.SALADAS;
  const getOrderItemCatalogPrice = (item: OrderItem): number | null => {
    const itemLine = item.line.trim().toUpperCase();
    if (itemLine.startsWith("PLANO")) {
      const planQuantity = Number(item.name.match(/Plano (\d+)/i)?.[1] || 0);
      const planTotal = catalogComboState.prices[itemLine]?.[planQuantity];
      return planQuantity > 0 && planTotal !== undefined ? planTotal / planQuantity : null;
    }
    const isSnackBox = itemLine === "SNACK BOX" || item.name.trim().toLowerCase().startsWith("nutrifit snack box");
    const aliases: Record<string, string> = {
      "feijoada": "Feijoada Fit",
      "churrasco mineiro": "Churrasco Fit Mineiro",
    };
    const name = isSnackBox ? "Nutrifit Snack Box" : aliases[item.name.trim().toLowerCase()] || item.name;
    const line = isSnackBox ? "SNACK BOX" : itemLine;
    const product = catalogProductState.products.find((candidate) =>
      candidate.name.trim().toLowerCase() === name.trim().toLowerCase() &&
      candidate.line.trim().toUpperCase() === line
    );
    if (!product) return null;
    const price = parseMoney(product.price);
    return Number.isFinite(price) && price > 0 ? price : null;
  };



  useEffect(() => {
    try {
      const savedRepeat=JSON.parse(window.localStorage.getItem("nutrifit_repeat_products_v1")||"[]");
      if(Array.isArray(savedRepeat))setRepeatItems(savedRepeat.filter((item)=>item&&typeof item.name==="string"&&typeof item.line==="string"&&Number.isInteger(item.quantity)&&item.quantity>0&&item.quantity<=100).slice(0,100));
      const savedCart = window.localStorage.getItem("nutrifit_cart");
      if (savedCart) {
        const parsed = JSON.parse(savedCart) as OrderItem[];
        if (Array.isArray(parsed)) setOrderItems(parsed);
      }
    } catch {}
    setCartHydrated(true);
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    setOrderItems((current) => current.map((item) => {
      const catalogPrice = getOrderItemCatalogPrice(item);
      return catalogPrice === null ? item : { ...item, price: catalogPrice };
    }));
  }, [cartHydrated, catalogProductState.status, catalogProductState.products, catalogComboState.status, catalogComboState.prices]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      if (orderItems.length) window.localStorage.setItem("nutrifit_cart", JSON.stringify(orderItems));
      else window.localStorage.removeItem("nutrifit_cart");
    } catch {}
  }, [cartHydrated, orderItems]);



  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setContactMenuOpen(false);
      setOrderOpen(false);
      setProfileOpen(false);
      setSearchOpen(false);
      setMenuOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  const addPlanToOrder = (items: OrderItem[]) => {
    commerce("add_to_cart", items);
    trackClick("monthly_plan_added","monthly_plan");
    setOrderItems((current) => {
      const next = [...current];
      for (const item of items) {
        const found = next.find((existing) => existing.name === item.name);
        if (found) {
          found.quantity += item.quantity;
          found.price = item.price;
        } else next.push(item);
      }
      return next;
    });
    setOrderOpen(true);
  };
  const [orderOpen, setOrderOpen] = useState(false);
  useEffect(() => { if(!orderOpen || !orderItems.length) setCheckout(false); },[orderOpen, orderItems.length]);
  const fiveHandled = useRef(false);
  useEffect(() => {
    if (!cartHydrated || catalogProductState.status !== "ready" || fiveHandled.current) return;
    const url = new URL(window.location.href);
    const flavor = url.searchParams.get("five");
    if (flavor !== "laranja" && flavor !== "abacaxi") return;
    const name = "Combo Five Plus — " + (flavor === "laranja" ? "Laranja" : "Abacaxi com Hortelã");
    const p = catalogProductState.products.find(p => p.name === name && p.line === "FIVE PLUS");
    if (!p || parseMoney(p.price) <= 0) return;
    fiveHandled.current = true;
    url.searchParams.delete("five");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    setOrderItems(current => {
      const found = current.find(i => i.name === p.name && i.line === p.line);
      return found ? current.map(i => i === found ? {...i, quantity:i.quantity+1,price:parseMoney(p.price)} : i) : [...current,{name:p.name,line:p.line,weight:p.weight,price:parseMoney(p.price),quantity:1}];
    });
    setOrderOpen(true);
    setCheckout(true);
    commerce("add_to_cart", [{name:p.name,line:p.line,price:parseMoney(p.price)}],parseMoney(p.price));
  }, [cartHydrated,catalogProductState.status,catalogProductState.products]);
  const transferHandled=useRef(false);
  useEffect(()=>{if(!cartHydrated||catalogProductState.status!=="ready"||transferHandled.current)return;try{const raw=sessionStorage.getItem("nutrifit360_cart_transfer");if(!raw)return;transferHandled.current=true;const rows=JSON.parse(raw);sessionStorage.removeItem("nutrifit360_cart_transfer");if(!Array.isArray(rows))return;const incoming:OrderItem[]=[];for(const row of rows.slice(0,100)){if(!row||typeof row.id!=="string"||!Number.isInteger(row.quantity)||row.quantity<1||row.quantity>100)continue;const p=catalogProductState.products.find(p=>p.id===row.id);if(!p||p.comingSoon||!Number.isFinite(parseMoney(p.price))||parseMoney(p.price)<=0)continue;incoming.push({name:p.name,line:p.line,weight:p.weight,price:parseMoney(p.price),quantity:row.quantity});}if(!incoming.length)return;setOrderItems(current=>{const next=current.map(x=>({...x}));for(const item of incoming){const old=next.find(x=>x.name===item.name&&x.line===item.line);if(old){old.quantity+=item.quantity;old.price=item.price;}else next.push(item);}return next;});setOrderOpen(true);trackClick("cart_open","nutrifit360");}catch{}},[cartHydrated,catalogProductState.status,catalogProductState.products]);
  const [orderCaptureError, setOrderCaptureError] = useState(false);
  const [thankYouOrder, setThankYouOrder] = useState<{ customerName: string; orderCode: string; whatsappMessage: string } | null>(null);
  const fullOrderSubmitLock = useRef(false);
  const [fullOrderSubmitting, setFullOrderSubmitting] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileContactMethod, setProfileContactMethod] = useState<"whatsapp" | "email">("whatsapp");
  const [profileStatus, setProfileStatus] = useState<"idle" | "saving" | "success" | "error" | "exists">("idle");
  const [clubDiscount, setClubDiscount] = useState(0);
  const [leadPromptOpen, setLeadPromptOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{code:string;discount_type:string;discount_value:number;minimum_order_value:number}|null>(null);
  const [couponStatus, setCouponStatus] = useState<"idle"|"loading"|"success"|"error">("idle");
  const [couponMessage, setCouponMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerNameError, setCustomerNameError] = useState("");
  const [customerPhoneError, setCustomerPhoneError] = useState("");
  const [couponExpanded, setCouponExpanded] = useState(false);
  const [isOrderPersonalized, setIsOrderPersonalized] = useState(false);
  const [orderPersonalizationPercent, setOrderPersonalizationPercent] = useState(40);
  const [orderPersonalizationEnabled, setOrderPersonalizationEnabled] = useState(true);
  const [addressEditing, setAddressEditing] = useState(false);
  const [orderCep, setOrderCep] = useState("");
  const [orderStreet, setOrderStreet] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [orderComplement, setOrderComplement] = useState("");
  const [orderNeighborhood, setOrderNeighborhood] = useState("");
  const [orderCity, setOrderCity] = useState("");
  const [orderState, setOrderState] = useState("");
  const [orderReference, setOrderReference] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [orderDelivery, setOrderDelivery] = useState<DeliveryResult | null>(null);
  const [orderDeliveryStatus, setOrderDeliveryStatus] = useState<"idle" | "loading" | "error">("idle");
  const [deliveryNotice, setDeliveryNotice] = useState("");
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DELIVERY_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as SavedDelivery;
      const valid = saved && /^\d{8}$/.test(saved.cep) && Number.isFinite(saved.savedAt) &&
        Date.now() - saved.savedAt <= DELIVERY_STORAGE_TTL &&
        typeof saved.neighborhood === "string" && typeof saved.zone === "string" &&
        Number.isFinite(saved.fee);
      if (!valid) { window.localStorage.removeItem(DELIVERY_STORAGE_KEY); return; }
      setOrderCep(formatCepInput(saved.cep));
      setOrderStreet(saved.street || "");
      setOrderNeighborhood(saved.neighborhood);
      setOrderCity(saved.city || "");
      setOrderState(saved.state || "");
      setOrderDelivery({ zone: saved.zone, fee: saved.fee, neighborhood: saved.neighborhood });
      setOrderDeliveryStatus("idle");
      setDeliveryNotice("Frete salvo para o seu pedido");
    } catch {
      window.localStorage.removeItem(DELIVERY_STORAGE_KEY);
    }
  }, []);
  useEffect(() => {
    let active = true;
    fetch(SUPABASE_URL + "/rest/v1/business_settings?select=setting_value&setting_key=eq.personalization_surcharge_percent&limit=1", {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    }).then(async (response) => {
      if (!response.ok) return;
      const rows = await response.json();
      const config = rows?.[0]?.setting_value;
      const percent = Number(config?.percent);
      if (active && config) { const enabled = config.enabled !== false; setOrderPersonalizationEnabled(enabled); if (!enabled) setIsOrderPersonalized(false); if (Number.isFinite(percent) && percent >= 0 && percent <= 200) setOrderPersonalizationPercent(percent); }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const orderHasUnverifiedPrices = orderItems.some((item) => getOrderItemCatalogPrice(item) === null);
  const orderSubtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderCount = orderItems.reduce((sum, item) => sum + item.quantity, 0);
  const orderFreeDelivery = orderCount >= DELIVERY_FREE_FROM;
  const orderDeliveryFee = orderFreeDelivery ? 0 : (orderDelivery?.fee ?? 0);
  const orderFreightLabel = orderFreeDelivery ? "Grátis" : orderDelivery ? money(orderDelivery.fee) : "A calcular";
  const couponDiscount = appliedCoupon && orderSubtotal >= Number(appliedCoupon.minimum_order_value || 0)
    ? (appliedCoupon.discount_type === "percent" || appliedCoupon.discount_type === "percentage")
      ? Math.min(orderSubtotal, orderSubtotal * Number(appliedCoupon.discount_value || 0) / 100)
      : Math.min(orderSubtotal, Number(appliedCoupon.discount_value || 0))
    : 0;
  const orderDiscount = couponDiscount > 0 ? couponDiscount : Math.min(clubDiscount, orderSubtotal);
  const discountLabel = couponDiscount > 0 ? "Cupom " + appliedCoupon!.code : "Clube Nutrifit";
  const orderPersonalizationExtra = isOrderPersonalized ? Math.round(Math.round(orderSubtotal * 100) * orderPersonalizationPercent / 100) / 100 : 0;
  const orderGrandTotal = Math.max(0, orderSubtotal + orderPersonalizationExtra - orderDiscount + orderDeliveryFee);
  const orderPhoneDigits = customerPhone.replace(/\D/g, "");
  const orderCustomerReady = Boolean(customerName.trim() && orderPhoneDigits.length >= 10);
  const orderDeliveryReady = Boolean(orderDelivery && orderNumber.trim() && orderNeighborhood.trim() && orderCity.trim() && orderState.trim());
  const canFinalizeOrder = Boolean(orderItems.length && !orderHasUnverifiedPrices && orderSubtotal >= MIN_ORDER_VALUE && orderCustomerReady && orderDeliveryReady);

  const calculateOrderDelivery = async (cepValue?: string) => {
    const cleanCep = (cepValue ?? orderCep).replace(/\D/g, "");
    if (cleanCep.length !== 8) { setOrderDelivery(null); setOrderDeliveryStatus("error"); return; }
    if (deliveryFeeState.status !== "ready") {
      setOrderDelivery(null);
      setDeliveryNotice("Carregando a tabela oficial de entrega. Aguarde alguns segundos e tente novamente.");
      setOrderDeliveryStatus("error");
      return;
    }
    setOrderDeliveryStatus("loading");
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const data = await response.json();
      if (data.erro || !data.bairro) throw new Error("CEP");
      if (deliveryFeeState.status !== "ready" || normalizeText(String(data.localidade || "")) !== normalizeText("Juiz de Fora") || String(data.uf || "").toUpperCase() !== "MG") throw new Error("outside-area");
      const result = findDelivery(data.bairro, deliveryFeeState.fees);
      if (!result) throw new Error("outside-area");
      const saved: SavedDelivery = {
        cep: cleanCep,
        street: data.logradouro || "",
        neighborhood: data.bairro,
        city: data.localidade || "",
        state: data.uf || "",
        zone: result.zone,
        fee: result.fee,
        savedAt: Date.now(),
      };
      window.localStorage.setItem(DELIVERY_STORAGE_KEY, JSON.stringify(saved));
      setOrderCep(formatCepInput(cleanCep));
      setOrderStreet(saved.street);
      setOrderNeighborhood(saved.neighborhood);
      setOrderCity(saved.city);
      setOrderState(saved.state);
      setAddressEditing(false);
      setOrderDelivery(result);
      setDeliveryNotice("Frete salvo para o seu pedido");
      setOrderDeliveryStatus("idle");
    } catch (error) {
      setOrderDelivery(null);
      setDeliveryNotice(error instanceof Error && error.message === "outside-area"
        ? "Ainda não atendemos esse endereço. Fale com nossa equipe para consultar uma alternativa."
        : "Não conseguimos localizar esse CEP. Confira os números e tente novamente.");
      try { window.localStorage.removeItem(DELIVERY_STORAGE_KEY); } catch {}
      setOrderDeliveryStatus("error");
    }
  };

  const handleOrderCepChange = (raw: string) => {
    const nextCep = formatCepInput(raw);
    setOrderCep(nextCep);
    setOrderDelivery(null);
    setDeliveryNotice("");
    setOrderDeliveryStatus("idle");
    setOrderStreet("");
    setOrderNumber("");
    setOrderComplement("");
    setOrderNeighborhood("");
    setOrderCity("");
    setOrderState("");
    setOrderReference("");
    try { window.localStorage.removeItem(DELIVERY_STORAGE_KEY); } catch {}
    if (nextCep.replace(/\D/g, "").length === 8) void calculateOrderDelivery(nextCep);
  };

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) { setCouponMessage("Digite o código do cupom."); setCouponStatus("error"); return; }
    setCouponStatus("loading"); setCouponMessage("");
    try {
      const response = await fetch(SUPABASE_URL + "/functions/v1/validate-nutrifit-coupon", {
        method: "POST",
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ p_code: code, p_order_total: orderSubtotal }),
      });
      const data = await response.json();
      if (!response.ok || !data?.valid) throw new Error(data?.message || "Cupom inválido.");
      setAppliedCoupon({
        code: String(data.code),
        discount_type: String(data.discount_type),
        discount_value: Number(data.discount_value || 0),
        minimum_order_value: Number(data.minimum_order_value || 0),
      });
      setCouponStatus("success");
      setCouponMessage("Cupom aplicado com sucesso.");
    } catch (error) {
      setAppliedCoupon(null);
      setCouponStatus("error");
      setCouponMessage(error instanceof Error ? error.message : "Não foi possível validar o cupom.");
    }
  };
  const removeCoupon = () => {
    setCouponCode("");
    setAppliedCoupon(null);
    setCouponStatus("idle");
    setCouponMessage("");
  };

  const repeatLastSelection=()=>{
    if(catalogProductState.status!=="ready")return;
    const valid:OrderItem[]=[];
    let unavailable=0;
    for(const item of repeatItems){
      const product=catalogProductState.products.find(p=>p.name===item.name&&p.line.toUpperCase()===item.line.toUpperCase()&&!p.comingSoon);
      if(!product||!Number.isFinite(parseMoney(product.price))||parseMoney(product.price)<=0){unavailable++;continue;}
      valid.push({name:product.name,line:product.line,weight:product.weight,price:parseMoney(product.price),quantity:item.quantity});
    }
    if(!valid.length){setRepeatNotice("Os produtos anteriores não estão disponíveis. Escolha novas opções no cardápio.");return;}
    if(orderItems.length){setRepeatNotice("Seu carrinho já contém produtos. Finalize ou esvazie o carrinho antes de repetir a seleção.");return;}
    commerce("add_to_cart", valid);
    setOrderItems(valid);setRepeatNotice(unavailable?"Alguns produtos não estão mais disponíveis. Confira os itens e preços atuais.":"Confira os produtos e preços atuais antes de finalizar.");
    trackClick("repeat_selection","local_device");setOrderOpen(true);
  };
  const [cartFeedback, setCartFeedback] = useState(0);
  const cartFeedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (cartFeedbackTimer.current) clearTimeout(cartFeedbackTimer.current); }, []);
  const showCartFeedback = (image?: string) => {
    setCartFeedback(n => n + 1);
    if (cartFeedbackTimer.current) clearTimeout(cartFeedbackTimer.current);
    cartFeedbackTimer.current = setTimeout(() => setCartFeedback(0), 1600);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try { navigator.vibrate?.(25); } catch {}
    const source = document.activeElement;
    const target = Array.from(document.querySelectorAll<HTMLElement>("[data-nf-cart-target]")).find(el => el.getClientRects().length > 0);
    if (!image || !(source instanceof HTMLElement) || !target || !Element.prototype.animate) return;
    const a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
    const flyer = document.createElement("img");
    flyer.src = image; flyer.alt = ""; flyer.setAttribute("aria-hidden","true");
    Object.assign(flyer.style,{position:"fixed",left:a.left+a.width/2-32+"px",top:a.top+a.height/2-32+"px",width:"64px",height:"64px",objectFit:"cover",borderRadius:"14px",zIndex:"2147483647",pointerEvents:"none",boxShadow:"0 4px 20px #0008"});
    document.body.appendChild(flyer);
    const dx=b.left+b.width/2-a.left-a.width/2, dy=b.top+b.height/2-a.top-a.height/2;
    const animation=flyer.animate([{transform:"translate(0,0) scale(1)"},{transform:`translate(${dx*.45}px,${dy*.35-45}px) scale(.8)`},{transform:`translate(${dx}px,${dy}px) scale(.15)`,opacity:0}],{duration:600,easing:"ease-in-out"});
    animation.onfinish=()=>{flyer.remove(); const icon=target.querySelector("svg"); icon?.animate([{transform:"scale(1)"},{transform:"scale(1.28)"},{transform:"scale(1)"}],{duration:350});}; animation.oncancel=()=>flyer.remove();
  };
  const addToOrder = (product: Product) => {
    if (catalogProductState.status !== "ready" || product.comingSoon || !Number.isFinite(parseMoney(product.price)) || parseMoney(product.price)<=0) return;
    commerce("add_to_cart", [{name:product.name,line:product.line,price:parseMoney(product.price)}], parseMoney(product.price));
    trackClick("add_to_cart",product.line);
    showCartFeedback(product.image);
    setOrderItems((current) => {
      const found = current.find((item) => item.name === product.name);
      if (found) return current.map((item) => item.name === product.name ? { ...item, price: parseMoney(product.price), quantity: item.quantity + 1 } : item);
      return [...current, { name: product.name, line: product.line, weight: product.weight, price: parseMoney(product.price), quantity: 1 }];
    });
  };
  const addSnackBoxToOrder = () => {
    if (catalogProductState.status !== "ready" || !catalogSnackBox ||
        !catalogSandwiches.some((item) => item.name === snackSandwich) ||
        !catalogJuices300.some((item) => item.name === snackJuice) ||
        !catalogFruits.some((item) => item.name === snackFruit)) return;
    snackDialog.current?.close();
    const configuredName = "Nutrifit Snack Box — " + snackSandwich + " — " + snackJuice + " — " + snackFruit;
    commerce("add_to_cart", [{name:catalogSnackBox.name,line:"Snack Box",price:parseMoney(catalogSnackBox.price)}],parseMoney(catalogSnackBox.price));
    setOrderItems((current) => {
      const found = current.find((item) => item.name === configuredName);
      if (found) return current.map((item) => item.name === configuredName ? { ...item, price: parseMoney(catalogSnackBox.price), quantity: item.quantity + 1 } : item);
      return [...current, { name: configuredName, line: "Snack Box", weight: "1 kit", price: parseMoney(catalogSnackBox.price), quantity: 1 }];
    });
    setOrderOpen(true);
  };
  const addComplementToOrder = (product: ComplementOption) => {
    if (catalogProductState.status !== "ready" || product.price === null || !Number.isFinite(product.price) || product.price<=0) return;
    commerce("add_to_cart", [{name:product.name,line:product.category,price:product.price}],product.price);
    trackClick("cart_complement_added",product.category);
    const weight = product.name.includes("300 ml") ? "300 ml" : product.name.includes("500 ml") ? "500 ml" : product.category === "SANDUÍCHES" ? "1 un" : "porção";
    setOrderItems((current) => {
      const found = current.find((item) => item.name === product.name);
      if (found) return current.map((item) => item.name === product.name ? { ...item, price: product.price as number, quantity: item.quantity + 1 } : item);
      return [...current, { name: product.name, line: product.category, weight, price: product.price as number, quantity: 1 }];
    });
    setOrderOpen(true);
  };
  const cartSuggestions = [
    ...catalogComboComplements.filter((item) => item.category === "SUCOS").slice(0, 3),
    ...catalogComboComplements.filter((item) => item.category === "SANDUÍCHES").slice(0, 2),
    ...catalogComboComplements.filter((item) => item.category === "FRUTAS").slice(0, 3),
  ].filter((item) => item.price !== null && !orderItems.some((ordered) => ordered.name === item.name));
  const changeOrderQty = (name: string, delta: number) => { const item=orderItems.find(x=>x.name===name); if(item && delta>0) commerce("add_to_cart",[{...item,quantity:delta}],item.price*delta); setOrderItems((items) => items.map((item) => item.name === name ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item)); };
  const removeOrderItem = (name: string) => setOrderItems((items) => items.filter((item) => item.name !== name));
  const shareVisualOrder = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1400;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#080a08";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#86a51d";
    ctx.fillRect(0, 0, canvas.width, 18);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 54px Arial";
    ctx.fillText("NUTRIFIT", 64, 100);
    ctx.fillStyle = "#f47b0b";
    ctx.fillRect(64, 125, 952, 4);
    ctx.fillStyle = "#86a51d";
    ctx.font = "bold 34px Arial";
    ctx.fillText("RESUMO DO PEDIDO", 64, 190);
    ctx.fillStyle = "#ffffff";
    ctx.font = "28px Arial";
    let y = 250;
    const maxWidth = 930;
    const drawWrapped = (text: string, font = "28px Arial") => {
      ctx!.font = font;
      const words = text.split(" ");
      let line = "";
      for (const word of words) {
        const test = line ? line + " " + word : word;
        if (ctx!.measureText(test).width > maxWidth && line) {
          ctx!.fillText(line, 64, y);
          y += 40;
          line = word;
        } else line = test;
      }
      if (line) { ctx!.fillText(line, 64, y); y += 48; }
    };
    drawWrapped("CLIENTE: " + (customerName.trim() || "A informar"));
    drawWrapped("WHATSAPP: " + (customerPhone.trim() || "A informar"));
    y += 10;
    ctx.fillStyle = "#f47b0b";
    drawWrapped("ITENS DO PEDIDO", "bold 32px Arial");
    ctx.fillStyle = "#ffffff";
    orderItems.forEach((item) => {
      drawWrapped(item.quantity + "x " + item.name, "bold 27px Arial");
      drawWrapped(item.line + " • " + item.weight + " • " + money(item.price * item.quantity), "24px Arial");
    });
    y += 8;
    ctx.fillStyle = "#86a51d";
    drawWrapped("RESUMO DOS VALORES", "bold 32px Arial");
    ctx.fillStyle = "#ffffff";
    drawWrapped("Subtotal: " + money(orderSubtotal));
    if (isOrderPersonalized) drawWrapped("Personalização (" + orderPersonalizationPercent + "%): " + money(orderPersonalizationExtra));
    drawWrapped(discountLabel + ": -" + money(orderDiscount));
    drawWrapped("Frete: " + orderFreightLabel);
    ctx.fillStyle = "#173d20";
    ctx.fillRect(48, y - 4, 984, 90);
    ctx.fillStyle = "#baf58b";
    drawWrapped("TOTAL A PAGAR: " + money(orderGrandTotal), "bold 38px Arial");
    y += 26;
    ctx.fillStyle = "#f47b0b";
    drawWrapped("ENTREGA", "bold 32px Arial");
    ctx.fillStyle = "#ffffff";
    drawWrapped(orderDelivery ? (orderFreeDelivery ? "Frete grátis" : "Frete: " + money(orderDeliveryFee)) : "Taxa/endereço a confirmar");
    if (orderStreet.trim()) drawWrapped("ENDEREÇO: " + orderStreet.trim() + ", nº " + orderNumber.trim(), "bold 27px Arial");
    if (orderComplement.trim()) drawWrapped("Complemento: " + orderComplement.trim());
    if (orderNeighborhood.trim()) drawWrapped("Bairro: " + orderNeighborhood.trim());
    if (orderCity.trim() || orderState.trim()) drawWrapped("Cidade/UF: " + orderCity.trim() + "/" + orderState.trim());
    if (orderCep) drawWrapped("CEP: " + orderCep);
    if (orderReference.trim()) drawWrapped("Referência: " + orderReference.trim());
    if (orderNotes.trim()) drawWrapped("Observações: " + orderNotes.trim());
    y += 12;
    ctx.fillStyle = "#86a51d";
    drawWrapped("PAGAMENTO VIA PIX", "bold 30px Arial");
    ctx.fillStyle = "#ffffff";
    drawWrapped("Chave Pix: " + PIX_KEY, "26px Arial");
    drawWrapped("Confira os dados antes de pagar.", "24px Arial");
    ctx.fillStyle = "#f47b0b";
    ctx.fillRect(64, 1325, 952, 3);
    ctx.fillStyle = "#bdbdbd";
    ctx.font = "22px Arial";
    ctx.fillText("@nutrifit_jf • Juiz de Fora/MG", 64, 1365);
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "pedido-nutrifit.png", { type: "image/png" });
      try {
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: "Resumo do pedido NutriFit", text: "Resumo visual do meu pedido NutriFit." });
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "pedido-nutrifit.png";
          a.click();
          URL.revokeObjectURL(url);
          window.alert("Imagem salva. Anexe o arquivo à conversa do WhatsApp para enviar o resumo visual.");
        }
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") console.error("share order image", error);
      }
    }, "image/png");
  };

  const sendFullOrder = async () => {
    if (preview) return;
    if (!customerName.trim()) { setCustomerNameError("Informe seu nome para continuar."); return; }
    if (orderPhoneDigits.length < 10) { setCustomerPhoneError("Informe um WhatsApp válido com DDD."); return; }
    setCustomerNameError(""); setCustomerPhoneError("");
    if (fullOrderSubmitLock.current || !orderItems.length || orderHasUnverifiedPrices || orderSubtotal < MIN_ORDER_VALUE || !orderCustomerReady || !orderDeliveryReady) return;
    fullOrderSubmitLock.current = true;
    setFullOrderSubmitting(true);

    const lines = orderItems.map((item) => {
      const itemSubtotal = item.price * item.quantity;
      return `• *${item.quantity}x ${item.name}* — ${item.line} · ${item.weight}\n  ${money(item.price)} / un. · *${money(itemSubtotal)}*`;
    }).join("\n");

    const notesText = orderNotes.trim();
    const deliverySummary = orderFreeDelivery
      ? `Frete grátis · ${orderCount} itens${orderCep ? " · CEP " + orderCep : ""}`
      : orderDelivery
        ? `${orderDelivery.zone || "Entrega"} · ${orderDelivery.neighborhood || "bairro identificado"}${orderCep ? " · CEP " + orderCep : ""}`
        : `Taxa a confirmar${orderCep ? " · CEP " + orderCep : ""}`;

    const message = [
      "*NUTRIFIT | NOVO PEDIDO*",
      "------------",
      "",
      "*CLIENTE*",
      `${customerName.trim()} · ${customerPhone.trim()}`,
      "",
      `*ITENS · ${orderCount} unidades*`,
      lines,
      "",
      "------------",
      "*RESUMO DO PEDIDO*",
      `Produtos: ${money(orderSubtotal)}`,
      ...(isOrderPersonalized ? [`Personalização (${orderPersonalizationPercent}%): ${money(orderPersonalizationExtra)}`] : []),
      `${discountLabel}: -${money(orderDiscount)}`,
      `Frete: ${money(orderDeliveryFee)}`,
      `*TOTAL A PAGAR: ${money(orderGrandTotal)}*`,
      "",
      "*ENTREGA*",
      deliverySummary,
      `${orderStreet.trim()}, nº ${orderNumber.trim()}${orderComplement.trim() ? " · " + orderComplement.trim() : ""}`,
      `${orderNeighborhood.trim()} · ${orderCity.trim()}/${orderState.trim()} · CEP ${orderCep}`,
      ...(orderReference.trim() ? [`Referência: ${orderReference.trim()}`] : []),
      ...(notesText ? ["", "*OBSERVAÇÕES*", notesText] : []),
      "",
      "*PAGAMENTO: PIX*",
      `Chave: ${PIX_KEY}`,
      "Após pagar via Pix, envie o comprovante por aqui. Pagamento com cartão ainda não está confirmado; consulte a equipe antes de pagar.",
      "",
      "*Confira os dados e confirme o pedido.*",
    ].join("\n");
    
    const acquisitionSource = (getConsentedAcquisitionValue("nutrifit_acquisition_source") || (hasAnalyticsConsent() ? getAcquisitionSource() : "direct"));
    trackClick("order_started", acquisitionSource);

    // Evita abrir about:blank no Safari/iPhone.
    // Após confirmar o registro, redireciona esta mesma aba para o WhatsApp.
    const whatsappUrl = whatsappOrder(message);
    setOrderCaptureError(false);

    try {
      const orderResponse = await fetch(SUPABASE_URL + "/functions/v1/create-customer-order", {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          "Content-Type": "application/json",
        },
        keepalive: true,
        body: JSON.stringify({
          customer_name: customerName.trim(),
          whatsapp: orderPhoneDigits,
          is_personalized: isOrderPersonalized,
          items: orderItems.map(({ name, line, weight, quantity }) => ({ name, line, weight, quantity })),
          coupon_code: appliedCoupon?.code || null,
          club_welcome_discount: !appliedCoupon && clubDiscount > 0,
          email: (() => { try { const saved = JSON.parse(window.localStorage.getItem("nutrifit_profile") || "{}"); return typeof saved.email === "string" ? saved.email : null; } catch { return null; } })(),
          club_identity_type: (() => { try { const saved = JSON.parse(window.localStorage.getItem("nutrifit_profile") || "{}"); return saved.contactMethod === "email" ? "email" : "whatsapp"; } catch { return "whatsapp"; } })(),
          delivery_fee: orderDeliveryFee,
          cep: orderCep.replace(/\\D/g, "") || null,
          street: orderStreet.trim(),
          address_number: orderNumber.trim(),
          address_complement: orderComplement.trim() || null,
          neighborhood: orderNeighborhood.trim() || orderDelivery?.neighborhood || null,
          city: orderCity.trim(),
          state: orderState.trim(),
          address_reference: orderReference.trim() || null,
          notes: notesText || null,
          acquisition_source: acquisitionSource,
          acquisition_campaign: getConsentedAcquisitionValue("nutrifit_acquisition_campaign"),
          acquisition_medium: getConsentedAcquisitionValue("nutrifit_acquisition_medium"),
          acquisition_content: getConsentedAcquisitionValue("nutrifit_acquisition_content"),
        }),
      });
      const result = await orderResponse.json().catch(() => ({}));
      if (!orderResponse.ok || result.ok !== true) {
        throw new Error(typeof result.error === "string" ? result.error : "Falha ao registrar o pedido.");
      }

      commerce("purchase", orderItems, Number(result.total), result.order_code);
      trackClick("order_registered","cart");
      if (couponDiscount > 0 && appliedCoupon) {
        setAppliedCoupon(null);
        setCouponCode("");
        setCouponStatus("idle");
        setCouponMessage("");
      } else if (clubDiscount > 0) {
        setClubDiscount(0);
        try {
          const saved = JSON.parse(window.localStorage.getItem("nutrifit_profile") || "{}");
          window.localStorage.setItem("nutrifit_profile", JSON.stringify({ ...saved, couponUsed: true }));
        } catch {}
      }

      // Save only catalog product identifiers and quantities, never customer data or prices.
      const repeatable=orderItems.filter(item=>["FIT","PERFORMANCE","TRADICIONAL","SALADAS","SUCOS","SANDUÍCHES","FRUTAS"].includes(item.line.toUpperCase())).map(({name,line,quantity})=>({name,line,quantity}));
      if(repeatable.length){setRepeatItems(repeatable);try{window.localStorage.setItem("nutrifit_repeat_products_v1",JSON.stringify(repeatable));}catch{}}
      setOrderItems([]);
      try { window.localStorage.removeItem(DELIVERY_STORAGE_KEY); } catch {}
      setOrderCep("");
      setOrderStreet("");
      setOrderNumber("");
      setOrderComplement("");
      setOrderNeighborhood("");
      setOrderCity("");
      setOrderState("");
      setOrderDelivery(null);
      setDeliveryNotice("");
      setOrderOpen(false);
      const officialItems = Array.isArray(result.items) ? result.items.map((item: { name: string; line: string; weight: string; price: number; quantity: number }, index: number) =>
        `${index + 1}. ${item.quantity}x ${item.name} | ${money(Number(item.price))} cada | ${money(Number(item.price) * Number(item.quantity))}`
      ).join("\n") : "";
      const officialBlock = [
        "*ITENS DO PEDIDO*",
        officialItems,
        "",
        "*RESUMO DO PEDIDO*",
        `Subtotal oficial: ${money(Number(result.subtotal))}`,
        ...(Number(result.personalization_amount ?? 0) > 0 ? [`Personalização (${Number(result.personalization_percent)}%): ${money(Number(result.personalization_amount))}`] : []),
        `Desconto oficial: -${money(Number(result.discount ?? 0))}`,
        `Frete oficial: ${money(Number(result.delivery_fee))}`,
        `*TOTAL OFICIAL: ${money(Number(result.total))}*`,
      ].join("\n");
      const officialMessage = message.replace(/\*ITENS ·[\s\S]*?(?=\*ENTREGA\*)/, officialBlock + "\n\n");
      const reference = result.order_code ? `\n\n------------\n*CÓDIGO DO PEDIDO NUTRIFIT*\n*${result.order_code}*\nGuarde este código para identificar seu pedido e, se desejar, validar sua avaliação.` : "";
      setThankYouOrder({
        customerName: customerName.trim(),
        orderCode: typeof result.order_code === "string" ? result.order_code : "Pedido registrado",
        whatsappMessage: officialMessage + reference,
      });
    } catch (error) {
      fullOrderSubmitLock.current = false;
      setFullOrderSubmitting(false);
      console.error("order capture", error);
      // Fail closed: não abrir WhatsApp nem permitir pagamento com pedido não registrado.
      // Mantém o cliente no checkout em caso de erro.
      setOrderCaptureError(true);
    }
  };
  const searchableProducts = catalogProductState.products;
  const searchResults = searchTerm.trim()
    ? searchableProducts.filter((product, index, list) =>
        list.findIndex((item) => item.name === product.name) === index &&
        product.name.toLowerCase().includes(searchTerm.trim().toLowerCase())
      ).slice(0, 8)
    : [];

  const openProfile = () => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("nutrifit_profile") || "{}");
      setProfileName(saved.name || "");
      setProfilePhone(saved.phone || "");
      setProfileEmail(saved.email || "");
      setProfileContactMethod(saved.contactMethod === "email" ? "email" : "whatsapp");
      setClubDiscount(saved.couponUsed === false ? 10 : 0);
    } catch {}
    setProfileStatus("idle");
    setProfileOpen(true);
  };

  const dismissLeadPrompt = () => {
    try {
      window.sessionStorage.setItem("nutrifit_lead_prompt_seen", "1");
    } catch {}
    setLeadPromptOpen(false);
  };

  useEffect(() => {
    let recorded = false;
    function recordVisit() {
      if (preview || recorded || !hasAnalyticsConsent()) return;
      recorded = true;
      try {
        const acquisition = getAcquisitionData();
        const previousSource = window.localStorage.getItem("nutrifit_acquisition_source");
        if (!previousSource || acquisition.source !== "direct") {
          window.localStorage.setItem("nutrifit_acquisition_source", acquisition.source);
        }
        if (acquisition.campaign) window.localStorage.setItem("nutrifit_acquisition_campaign", acquisition.campaign);
        if (acquisition.medium) window.localStorage.setItem("nutrifit_acquisition_medium", acquisition.medium);
        if (acquisition.content) window.localStorage.setItem("nutrifit_acquisition_content", acquisition.content);
        void fetch(SUPABASE_URL + "/rest/v1/acquisition_events", {
          method: "POST",
          headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
          keepalive: true,
          body: JSON.stringify({
            event: "site_visit",
            source: acquisition.source,
            page: window.location.pathname,
            metadata: { campaign: acquisition.campaign || null, medium: acquisition.medium || null, content: acquisition.content || null },
          }),
        }).catch(() => {});
      } catch {}
    }
    recordVisit();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, recordVisit);
    return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, recordVisit);
  }, []);

  const saveProfile = async () => {
    if (preview) { window.alert("Prévia • cadastro desativado."); return; }
    const name = profileName.trim();
    const phone = profilePhone.replace(/\D/g, "");
    const email = profileEmail.trim().toLowerCase();
    const usingEmail = profileContactMethod === "email";
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!name || (usingEmail ? !validEmail : phone.length < 10)) return;

    setProfileStatus("saving");
    try {
      const response = await fetch(SUPABASE_URL + "/rest/v1/customer_profiles", {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          name,
          whatsapp: usingEmail ? null : phone,
          email: usingEmail ? email : null,
          birth_date: null,
          nutrifit_club_member: true,
          nutrifit_club_joined_at: new Date().toISOString(),
          marketing_consent: false,
          marketing_consent_at: null,
          acquisition_source: (getConsentedAcquisitionValue("nutrifit_acquisition_source") || (hasAnalyticsConsent() ? getAcquisitionSource() : "direct")),
          acquisition_campaign: getConsentedAcquisitionValue("nutrifit_acquisition_campaign"),
          acquisition_medium: getConsentedAcquisitionValue("nutrifit_acquisition_medium"),
          acquisition_content: getConsentedAcquisitionValue("nutrifit_acquisition_content"),
        }),
      });

      if (response.status === 409) {
        // Não consultar nem alterar perfis existentes com a chave pública.
        // Para cadastros por WhatsApp, a confirmação continua no canal oficial.
        setProfileStatus("exists");
        return;
      }
      if (!response.ok) throw new Error("signup");

      window.localStorage.setItem("nutrifit_profile", JSON.stringify({
        name,
        phone: usingEmail ? "" : phone,
        email: usingEmail ? email : null,
        contactMethod: profileContactMethod,
        birthDate: null,
        marketing: false,
        nutrifitClub: true,
        couponUsed: false,
      }));
      setClubDiscount(10);
      setCustomerName(name);
      if (!usingEmail) setCustomerPhone(phone);

      setProfileStatus("success");
      const acquisitionSource = (getConsentedAcquisitionValue("nutrifit_acquisition_source") || (hasAnalyticsConsent() ? getAcquisitionSource() : "direct"));
      trackClick("profile_save", acquisitionSource);
      trackClick("lead_captured", acquisitionSource);
      window.setTimeout(() => setProfileOpen(false), 700);
    } catch {
      setProfileStatus("error");
    }
  };

  const openSearchResult = (product: Product) => {
    setSearchOpen(false);
    setSearchTerm("");
    const target = product.line === "FIT" ? "cardapio"
      : product.line === "PERFORMANCE" ? "performance"
      : product.line === "SALADAS" ? "saladas"
      : product.line === "TRADICIONAL" ? "tradicional"
      : product.line === "SANDUÍCHES" ? "sanduiches" : product.line === "SNACK BOX" ? "snack-box" : "sucos";
    reveal(target);
  };

  const openComboBuilder = (line?: string) => {
    const lineIndex = line ? comboOptions.findIndex((item) => item.line === line) : 0;
    setComboLineIndex(lineIndex >= 0 ? lineIndex : 0);
    setComboOpen(true);
    if (line) trackClick("combo_builder_start", line);
    window.setTimeout(() => document.getElementById("combos")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };

  const openTopComboBuilder = () => {
    setTopComboOpen(true);
    trackClick("combo_builder_start", "FIT-top-card");
  };

  return (
    <main onClick={e=>{
      const anchor = (e.target as Element).closest('a[href^="#"]');
      if (anchor && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const hash = anchor.getAttribute("href")!;
        if (hash === "#snack-box" || hash === location.hash) { e.preventDefault(); reveal(hash.slice(1)); }
      }
    }} className={`nf-store nf-shop min-h-screen bg-(--shop-base) text-white ${orderCount>0?"pb-24 sm:pb-0":""}`}>
      <header className="sticky top-0 z-50 border-b border-white/10 bg-(--shop-base)/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[60px] max-w-7xl items-center gap-1 px-2 sm:h-[80px] sm:gap-2 sm:px-4 md:h-[82px] md:gap-5 md:px-7">
          <a href="#inicio" aria-label="Nutrifit — início" className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-(--shop-panel) sm:h-10 sm:w-10">
              <img src="/images/nf-loja.svg" alt="Nutrifit" className="h-7 w-7 object-contain sm:h-9 sm:w-9" />
            </span>
            <span className="leading-none">
              <span className="text-[14px] font-black tracking-[-.04em] text-white sm:text-[22px] md:text-[28px]">NUTRI<span className="text-(--shop-apricot)">FIT</span></span>
            </span>
          </a>

          <nav className="hidden items-center gap-7 lg:flex">
            <div className="relative">
              <button type="button" onClick={() => setMenuOpen((open) => !open)} className="inline-flex items-center gap-1 text-sm font-black text-white/85 hover:text-white">CARDÁPIO <ChevronDown size={15} className={menuOpen ? "rotate-180 transition" : "transition"} /></button>
              {menuOpen && <div className="absolute left-0 top-9 w-56 rounded-2xl border border-white/10 bg-(--shop-panel)/98 p-2 shadow-2xl backdrop-blur-xl">
                {[["Fit 350 g","#cardapio"],["Performance 450 g","#performance"],["Saladas","#saladas"],["Tradicionais 500 g","#tradicional"],["Sucos","#sucos"]].map(([label,href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-bold text-white/70 hover:bg-white/5 hover:text-white">{label}</a>)}
              </div>}
            </div>
            <a href="#combos" className="text-sm font-black text-white/85 hover:text-white">COMBOS</a>
            <a href="#planos-mensais" className="text-sm font-black text-white/85 hover:text-white">PLANOS</a>
            <a href="/combo-five-plus" className="text-sm font-black text-white/85 hover:text-white">FIVE PLUS</a>
            <a href="#b2b" className="text-sm font-black text-white/85 hover:text-white">EMPRESAS</a>
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-0.5 sm:gap-2.5">
            <button type="button" onClick={() => setSearchOpen(true)} aria-label="O que você procura?" className="hidden h-12 w-[260px] items-center justify-between rounded-2xl border border-white/20 bg-white/[.08] px-5 text-left text-sm text-white/70 lg:flex xl:w-[340px]">
              <span>O que você procura?</span><Search size={24} />
            </button>

            

            <a
              href={whatsappOrder("Olá, Nutrifit! Gostaria de falar com a equipe.")}
              target="_blank"
              rel="noreferrer"
              onClick={() => trackClick("whatsapp_contact_opened", "header")}
              aria-label="Fale com a Nutrifit pelo WhatsApp"
              title="Fale com a Nutrifit pelo WhatsApp"
              className="hidden h-9 w-8 shrink-0 items-center justify-center rounded-full bg-(--shop-olive) sm:inline-flex text-white transition hover:brightness-110 sm:h-11 sm:w-11 xl:w-auto xl:gap-2 xl:px-3"
            >
              <MessageCircle size={20} strokeWidth={2.4} />
              <span className="hidden xl:inline xl:ml-2 xl:whitespace-nowrap xl:text-xs xl:font-black">Fale conosco</span>
            </a>

            <button type="button" onClick={() => {setOrderOpen(true);trackClick("cart_open","header");}} aria-label="Carrinho" title="Carrinho" className="relative hidden sm:grid h-9 w-8 shrink-0 place-items-center rounded-full text-white transition hover:bg-white/10 sm:h-11 sm:w-11">
              <ShoppingCart size={21} strokeWidth={1.7} />
              {orderCount > 0 && <span className="absolute right-0 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-(--shop-orange) px-1 text-[9px] font-black text-black">{orderCount}</span>}
            </button>
            <a href="/area" onClick={()=>trackClick("nutrifit360_header_click","header")} aria-label="Nutrifit 360: aplicativo de treino, nutrição e evolução" className="flex shrink-0 items-center gap-1 rounded-lg border border-(--shop-olive)/70 bg-(--shop-panel) px-1.5 py-1 sm:px-3 sm:py-2"><HeartPulse size={18} className="text-(--shop-leaf)"/><span className="leading-tight"><strong className="block text-xs text-white">360<span className="text-(--shop-apricot)">°</span></strong><span className="block text-[8px] font-bold text-(--shop-leaf) sm:text-xs">Treino &amp; nutrição</span></span></a>
            <button type="button" aria-expanded={contactMenuOpen} aria-haspopup="dialog"
              onClick={()=>{setMenuOpen(false);setContactMenuOpen(open=>!open)}}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-white sm:hidden">
              <MessageCircle aria-hidden size={21} className="text-(--shop-leaf)"/>
              <span className="text-[10px] font-bold">Ajuda</span>
            </button>
            <button type="button" onClick={()=>{setContactMenuOpen(false);openProfile()}} aria-label="Minha conta" title="Minha conta" className="grid h-9 w-8 shrink-0 place-items-center rounded-full text-white/75 transition hover:bg-white/10 sm:h-11 sm:w-11"><UserRound size={20} strokeWidth={1.7} /></button>

            <button type="button" onClick={() => {setContactMenuOpen(false);setMenuOpen((open) => !open)}} aria-label="Menu" aria-expanded={menuOpen} title="Menu" className="grid min-w-[38px] place-items-center rounded-xl px-1 py-1 text-white transition hover:bg-white/10 md:h-12 md:w-12 md:rounded-full lg:hidden">
              <Menu size={23} strokeWidth={2.2} aria-hidden="true" />
              <span className="mt-0.5 text-[9px] font-black leading-none text-white/70 sm:text-[10px]">Menu</span>
            </button>
          </div>
        </div>

        {menuOpen && <div className="border-t border-white/10 bg-(--shop-panel) px-3 py-3 lg:hidden">
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            <a href="#cardapio" onClick={() => setMenuOpen(false)} className="rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">FIT 350 g</a>
            <a href="#performance" onClick={() => setMenuOpen(false)} className="rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">PERFORMANCE 450 g</a>
            <a href="#saladas" onClick={() => setMenuOpen(false)} className="rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">SALADAS</a>
            <a href="#tradicional" onClick={() => setMenuOpen(false)} className="rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">TRADICIONAL 500 g</a>
            <a href="#sucos" onClick={() => setMenuOpen(false)} className="rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">SUCOS</a>
            <a href="#sanduiches" onClick={() => setMenuOpen(false)} className="rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">SANDUÍCHES</a>
            <a href="#combos" onClick={() => setMenuOpen(false)} className="rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">COMBOS</a>
            <a href="#planos-mensais" onClick={() => setMenuOpen(false)} className="rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">PERSONALIZE</a>
            <a href="#como-pedir" onClick={() => setMenuOpen(false)} className="rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">COMO COMPRAR</a>
            <a href="/area" onClick={() => setMenuOpen(false)} className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-(--shop-olive)/40 bg-(--shop-olive)/10 px-4 py-3 text-sm font-black text-(--shop-leaf)"><HeartPulse size={17}/> NUTRIFIT 360° · MINHA ÁREA</a>
          </div>
          <button type="button" onClick={() => { setMenuOpen(false); setSearchOpen(true); }} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-white/[.06] px-4 py-3 text-sm font-black text-white">
            <Search size={18} /> O QUE VOCÊ PROCURA?
          </button>
        </div>}
      </header>

      <section id="inicio" aria-label="Destaques NutriFit" aria-roledescription="carrossel" className="border-b border-white/10 bg-(--shop-base)">
  <div className="relative min-h-[400px] overflow-hidden sm:min-h-[430px] md:min-h-[500px]">
    {bannerSlides.map((slide, index) => (
      <div key={slide.source} className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${index === bannerIndex ? "opacity-100" : "pointer-events-none opacity-0"}`} aria-hidden={index !== bannerIndex}>
        <Image src={slide.image} alt="" aria-hidden="true" fill sizes="100vw" loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} className="object-cover" style={{ objectPosition: index === 0 ? "72% center" : index === 1 ? "58% center" : "45% center" }} />
        <a
          href={slide.href}
          tabIndex={index === bannerIndex ? 0 : -1}
          onClick={() => trackClick("banner_cta_click", slide.source)}
          className="nf-hero-link absolute inset-0 z-10 flex items-center"
          aria-label={slide.title + " " + (index === 1 ? "Ver cardápio FIT" : slide.cta)}
        >
          <div className="nf-slide-copy">
            <div className="text-xs font-black uppercase tracking-[.2em] text-(--shop-apricot)">{slide.eyebrow}</div>
            <h1 className="mt-3 text-[2rem] font-black leading-[1.05] text-(--shop-apricot) sm:text-4xl md:text-5xl">{slide.title}</h1>
            <div className="mt-4 max-w-lg"><p className="text-sm leading-6 text-white md:text-base">{slide.text}</p></div>
            <span className={`mt-6 inline-flex rounded-full px-6 py-3.5 font-black transition ${index === 0 ? "bg-(--shop-orange) text-black" : "border border-white/75 bg-black/20 text-white"}`}>{index === 0 ? "Montar meu combo" : index === 1 ? "Ver cardápio FIT" : slide.cta} <ArrowRight className="ml-2" size={18} /></span>
          </div>
        </a>
      </div>
    ))}
    <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1">
      {bannerSlides.map((slide, index) => (
        <button key={slide.source} type="button" onClick={() => setBannerIndex(index)} aria-label={`Ir para banner ${index + 1}`} aria-current={index === bannerIndex ? "true" : undefined} style={{ minHeight: 44, minWidth: 44 }} className="flex h-11 w-11 items-center justify-center bg-transparent p-0">
          <span aria-hidden="true" className={`block h-2 rounded-full transition-all ${index === bannerIndex ? "w-8 bg-(--shop-leaf)" : "w-2 bg-white/45"}`} />
        </button>
      ))}
    </div>
    <button type="button" onClick={()=>setBannerPaused(v=>!v)} aria-label={bannerPaused?"Retomar slides":"Pausar slides"} className="absolute bottom-5 right-3 z-20 grid h-11 w-11 place-items-center rounded-full border border-white/30 bg-black/70 text-sm font-bold text-white">{bannerPaused?<Play size={16}/>:<Pause size={16}/>}</button>
    <button type="button" onClick={() => setBannerIndex((bannerIndex - 1 + bannerSlides.length) % bannerSlides.length)} aria-label="Banner anterior" className="absolute left-4 top-1/2 z-20 hidden -translate-y-1/2 rounded-full border border-white/20 bg-black/30 p-3 text-white backdrop-blur sm:block"><ChevronLeft size={18}/></button>
    <button type="button" onClick={() => setBannerIndex((bannerIndex + 1) % bannerSlides.length)} aria-label="Próximo banner" className="absolute right-4 top-1/2 z-20 hidden -translate-y-1/2 rounded-full border border-white/20 bg-black/30 p-3 text-white backdrop-blur sm:block"><ChevronRight size={18}/></button>
  </div>
</section>

      <section aria-label="Atendimento nutricional" className="mx-auto max-w-7xl px-3 py-3 sm:px-5">
        <a href="https://wa.me/5532999925617?text=Ol%C3%A1%2C%20Deuslene%21%20Vim%20pelo%20site%20da%20Nutrifit%20e%20gostaria%20de%20falar%20sobre%20orienta%C3%A7%C3%A3o%20nutricional." onClick={() => trackClick("mobile_nutrition_click", "atendimento_nutricional")} className="flex min-h-[76px] items-center gap-3 rounded-2xl bg-[#FA5A0D] px-3 py-2 text-white shadow-md transition hover:brightness-105 active:scale-[.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-5">
          <svg aria-hidden="true" viewBox="0 0 88 64" className="h-14 w-[77px] shrink-0 sm:h-16 sm:w-[88px]">
            <circle cx="44" cy="32" r="27" fill="white"/>
            <circle cx="44" cy="32" r="21" fill="none" stroke="#6C722D" strokeWidth="2"/>
            <path d="M43 48C25 44 27 30 30 25C42 27 47 36 43 48ZM43 48C38 31 48 21 61 17C63 35 55 44 43 48Z" fill="#6C722D"/>
            <path d="M43 48L55 26M43 45L33 32" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
            <path d="M5 9V23Q5 29 11 29Q17 29 17 23V9M11 9V54" stroke="white" strokeWidth="3.5" fill="none" strokeLinecap="round"/>
            <path d="M82 9Q72 16 72 33H82V54" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span className="min-w-0 flex-1"><strong className="block text-sm font-black leading-tight sm:text-lg">Fale com nossa nutricionista parceira</strong><span className="mt-1 block text-xs font-semibold sm:text-sm">Deuslene Costa • Atendimento nutricional</span></span>
          <ChevronRight size={22} className="shrink-0" aria-hidden="true"/>
        </a>
      </section>

      <section className="nf-shelf" aria-label="Cardápio NutriFit"><div>
        <nav id="categorias" aria-label="Categorias do cardápio">
          {categories.map(([name,href,Icon,weight])=><a key={href} href={href}><Icon size={22} aria-hidden/>{name}{weight && <small>{weight}</small>}</a>)}
        </nav>
        <div id="destaques" className="mb-4 flex scroll-mt-24 flex-wrap items-center justify-between gap-1">
          <h2 className="text-xl font-black tracking-tight sm:text-3xl">Destaques do cardápio</h2>
          <a href="#cardapio" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-(--shop-leaf)">Ver cardápio completo <ArrowRight size={16}/></a>
        </div>
        {catalogProductState.status==="loading" && <p role="status" className="min-h-64">Carregando cardápio…</p>}
        {catalogProductState.status==="error" && <button className="min-h-12 underline" onClick={()=>setCatalogRetry(n=>n+1)}>Recarregar cardápio</button>}
        <div className="nf-grid">
          {[catalogFit,catalogPerformance,catalogTraditional,catalogSalads].map((line,i)=>{
            const product=line.find(p=>p.image && !p.comingSoon);
            if(!product) return null;
            return <article key={product.line} data-item={product.name} data-line={product.line}>
              <a href={categories[i+1][1]} aria-label={"Ver linha "+product.line}>{product.image.startsWith("/images/") && !product.image.includes("?") ? <Image src={product.image} alt="" width={510} height={300} sizes="(max-width: 639px) 48vw, (max-width: 1050px) 33vw, 240px" className="h-auto"/> : <img src={product.image} alt="" width="340" height="200" loading="lazy" decoding="async" className="h-auto"/>}</a>
              <div><small>{product.line} · {product.weight}</small><h3>{product.name}</h3>
              <strong className="mt-auto text-lg">{product.price}</strong>
              <button className="nf-buy" aria-label={"Adicionar "+product.name} onClick={()=>addToOrder(product)}><Plus size={18}/> Adicionar</button></div>
            </article>;
          })}
          <a href="/combo-five-plus" className="nf-five"><span className="flex items-center gap-2 text-sm font-bold"><Star size={18}/> Lançamento</span><strong>Combo Five Plus</strong><p>Duas marmitas, suco, minibaguete e frutas.</p><span className="flex items-center gap-2 font-bold">Conhecer <ArrowRight size={18}/></span></a>
        </div>
      </div></section>
      <span role="status" className="sr-only">{orderCount} itens no carrinho</span>
      <style>{`@keyframes nfCartPulse { 0%,100% { transform:scale(1) } 45% { transform:scale(1.28) } } .nf-cart-pulse { animation:nfCartPulse .45s ease-out } @media(prefers-reduced-motion:reduce){.nf-cart-pulse{animation:none}}`}</style>
      {cartFeedback>0 && !orderOpen && <div role="status" className="pointer-events-none fixed inset-x-3 top-20 z-[120] mx-auto flex max-w-sm items-center gap-2 rounded-xl bg-[#6C722D] px-4 py-3 font-bold text-white shadow-xl"><Check size={20}/> Adicionado ao carrinho!</div>}
      {!orderOpen && !searchOpen && !profileOpen && !menuOpen && !leadPromptOpen && !thankYouOrder && <nav onClick={()=>setContactMenuOpen(false)} className="nf-dock" aria-label="Navegação principal">
        <a href="#inicio"><House/>Início</a><a href="#categorias"><LayoutGrid/>Cardápio</a>
        <button data-nf-cart-target onClick={()=>{setContactMenuOpen(false);setOrderOpen(true);trackClick("cart_open","mobile")}} style={{color:"#141414"}}><ShoppingCart key={cartFeedback} className={cartFeedback?"nf-cart-pulse":""}/>Carrinho {orderCount || ""}</button>
        <a href="#combos"><Boxes/>Combos</a><button onClick={openProfile}><UserRound/>Conta</button>
      </nav>}
      <section aria-label="Consulta de entrega por CEP" className="border-b border-white/10 bg-(--shop-panel)">
        <div className="mx-auto grid max-w-7xl gap-3 px-4 py-4 sm:grid-cols-[1fr_auto] sm:items-center sm:px-6 md:px-8">
          <div>
            <p className="text-xs font-black uppercase tracking-[.16em] text-(--shop-leaf)"><Truck className="mr-2 inline" size={17} aria-hidden/>Consulte a entrega</p>
            <h2 className="mt-1 text-base font-black sm:text-lg">Veja a taxa para seu endereço antes de montar o pedido.</h2>
            <p className="mt-1 text-xs leading-5 text-white/50">Informe o CEP. A consulta identifica o bairro e aplica a faixa de entrega cadastrada.</p>
          </div>
          <div className="flex min-w-0 gap-2">
            <input value={orderCep} onChange={(event) => handleOrderCepChange(event.target.value)} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" aria-label="CEP para consultar frete na página inicial" className="min-w-0 flex-1 rounded-full border border-white/15 bg-black/30 px-4 py-3 text-base font-bold outline-none focus:border-(--shop-olive) sm:w-40 sm:flex-none sm:text-sm" />
            <button type="button" onClick={() => void calculateOrderDelivery()} disabled={orderDeliveryStatus === "loading" || deliveryFeeState.status !== "ready"} className="shrink-0 rounded-full bg-(--shop-leaf) px-4 py-3 text-xs font-black text-black transition enabled:bg-(--shop-leaf) disabled:opacity-35">Ver frete</button>
          </div>
          {deliveryFeeState.status === "loading" && <p className="sm:col-span-2 text-xs text-white/55">Carregando a tabela oficial de bairros e taxas...</p>}
          {deliveryFeeState.status === "error" && <p role="alert" className="sm:col-span-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">Não foi possível carregar as taxas oficiais de entrega. O checkout com entrega está temporariamente indisponível.</p>}
          {orderDelivery && orderDeliveryStatus === "idle" && (
            <div className="sm:col-span-2 rounded-xl border border-(--shop-olive)/25 bg-(--shop-olive)/[.08] px-4 py-3 text-sm">
              <div className="font-bold text-(--shop-leaf)">{orderDelivery.neighborhood} • {orderDelivery.zone} • {orderFreeDelivery ? "Grátis" : money(orderDelivery.fee)}</div>
              <div className="mt-1 text-xs text-white/80">Frete salvo para o seu pedido</div>
            </div>
          )}
          {orderDeliveryStatus === "error" && (
            <div role="alert" className="sm:col-span-2 rounded-xl border border-(--shop-orange)/30 bg-(--shop-orange)/[.08] px-4 py-3 text-sm text-white/90">
              <p>{deliveryNotice || "Não foi possível consultar esse CEP."}</p>
              <a href={whatsappOrder("Olá, Nutrifit! Meu CEP é " + orderCep + " e gostaria de consultar a possibilidade de entrega.")} className="mt-2 inline-flex items-center gap-2 font-bold text-(--shop-apricot) underline underline-offset-4">Falar com a Nutrifit pelo WhatsApp <ArrowRight size={14}/></a>
            </div>
          )}
        </div>
      </section>

      <div className="scroll-mt-24">
        <section className="mx-auto max-w-7xl px-4 pt-4 sm:px-6"><a href="/area" onClick={()=>trackClick("nutrifit360_intro","storefront")} className="flex items-center gap-3 rounded-2xl border border-(--shop-olive)/40 bg-(--shop-panel) p-3"><HeartPulse className="shrink-0 text-(--shop-leaf)" size={28}/><span className="min-w-0 flex-1"><strong className="block text-sm font-black text-white">Nutrifit 360° • Seu aplicativo fitness</strong><span className="block text-xs text-white/70">Registre seus treinos, acompanhe a alimentação e compre suas refeições.</span></span><ChevronDown className="-rotate-90 shrink-0 text-(--shop-leaf)" size={18}/></a></section>
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:px-8" aria-label="Combos Nutrifit">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-(--shop-olive)/35 bg-(--shop-panel) p-4">
          <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
            <div className="min-w-0"><p className="text-xs font-black uppercase tracking-wider text-(--shop-leaf)">Clube NutriFit</p><p className="mt-2 text-sm font-bold text-white">Seu primeiro pedido vale mais!</p><p className="text-3xl font-black text-(--shop-orange) sm:text-4xl">R$ 10 OFF</p><p className="text-sm font-bold text-white">Na sua primeira compra</p></div>
            <svg aria-hidden="true" viewBox="0 0 120 100" className="h-24 w-28 shrink-0 sm:h-28 sm:w-32"><g transform="rotate(-12 60 50)"><path d="M10 18H110V38A12 12 0 0 0 110 62V82H10V62A12 12 0 0 0 10 38Z" fill="#FA5A0D"/><path d="M81 22V78" stroke="#1A1C10" strokeWidth="2" strokeDasharray="4 4"/><text x="45" y="58" fontSize="25" fontWeight="bold" textAnchor="middle" fill="#171810">10</text><text x="45" y="35" fontSize="12" fontWeight="bold" textAnchor="middle" fill="#171810">R$</text><text x="94" y="54" fontSize="10" fontWeight="bold" textAnchor="middle" fill="#171810" transform="rotate(-90 94 54)">OFF</text></g></svg>
          </div>
          <button type="button" onClick={()=>{trackClick("club_offer_click","growth_top");openProfile();}} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-(--shop-orange) px-4 py-3 text-sm font-black text-black">Resgatar meu benefício <ArrowRight size={16}/></button>
          <p className="w-full text-center text-xs text-white/70">Exclusivo para novos membros • Pedido mínimo de R$ 50 em produtos. Frete à parte.</p>
        </div>
        {repeatItems.length>0&&<div className="mt-3 rounded-2xl border border-(--shop-olive)/35 bg-(--shop-panel) p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-lg font-black">Quer repetir sua última seleção?</p><p className="text-xs text-white/65">Neste navegador • preços e disponibilidade atualizados.</p></div><button type="button" disabled={catalogProductState.status!=="ready"} onClick={repeatLastSelection} className="min-h-11 rounded-full bg-(--shop-leaf) px-4 py-2 text-sm font-black text-black disabled:opacity-40">Repetir seleção</button></div><button type="button" onClick={()=>{setRepeatItems([]);setRepeatNotice("");try{window.localStorage.removeItem("nutrifit_repeat_products_v1");}catch{}}} className="mt-2 text-xs text-white/65 underline">Esquecer seleção neste navegador</button>{repeatNotice&&<p role="status" className="mt-2 text-xs text-(--shop-leaf)">{repeatNotice}</p>}</div>}
        <div id="combos" className="mt-6 scroll-mt-24"><p className="text-xs font-black uppercase tracking-widest text-(--shop-leaf)">Organize sua alimentação</p><h2 className="mt-1 text-2xl font-black sm:text-4xl">Monte seu combo de marmitas</h2><p className="mt-2 text-sm text-white/70">Escolha a linha, a quantidade e os sabores que você mais gosta.</p></div>
        <div className="mt-4 grid grid-cols-3 gap-2" aria-label="Linha do combo">
          {comboOptions.map((option,index)=><button key={option.line} type="button" aria-pressed={featuredLine===index} onClick={()=>{setFeaturedLine(index);}} className={`min-h-12 rounded-xl border px-1 py-2 text-xs font-black sm:text-sm ${featuredLine===index?"border-(--shop-olive) bg-(--shop-leaf) text-black":"border-white/15 bg-white/5 text-white"}`}>{option.line}<span className="block text-[10px] font-semibold">{option.weight}</span></button>)}
        </div>
        {(catalogComboState.status==="error"||catalogProductState.status==="error")&&<div role="alert" className="mt-3 rounded-xl border border-(--shop-orange)/40 p-3 text-sm text-white/80">Não foi possível carregar o catálogo oficial. <button type="button" onClick={()=>setCatalogRetry(v=>v+1)} className="ml-2 min-h-11 font-black text-(--shop-apricot) underline">Tentar novamente</button></div>}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GUIDED_COMBO_SIZES.map(quantity=>{const price=catalogComboState.prices[comboOptions[featuredLine].line]?.[quantity];const ready=catalogComboState.status==="ready"&&catalogProductState.status==="ready"&&price!==undefined&&catalogProductsByLine[comboOptions[featuredLine].line].length>0;const week=ready&&comboOptions[featuredLine].line==="FIT"?suggestedWeek(catalogFit,quantity):null;return <button key={quantity} type="button" disabled={!ready} onClick={()=>{setFeaturedCombo({line:featuredLine,quantity,week:week??undefined});window.setTimeout(()=>document.getElementById("growth-combo-builder")?.scrollIntoView({behavior:"smooth",block:"start"}),80);trackClick("combo_builder_start",week?"semana_nutrifit_"+quantity:"growth_"+comboOptions[featuredLine].line+"_"+quantity);}} className={`min-w-0 rounded-2xl border p-3 text-left disabled:opacity-50 hover:border-(--shop-olive) ${quantity===20?"border-(--shop-olive) bg-(--shop-olive)/10":"border-white/15 bg-(--shop-panel)"}`}>
            <span className="block text-[10px] font-bold text-(--shop-leaf)">{week&&quantity===5?"Minha Semana NutriFit":quantity===5?"Conheça nossos sabores":quantity===10?"Organize sua semana":quantity===14?"Duas refeições por dia • 7 dias":"Frete grátis"}</span>
            <span className="mt-1 block text-lg font-black">{quantity} marmitas</span>
            <span className="mt-2 block text-xl font-black text-(--shop-apricot)">{price!==undefined?money(price):"—"}</span>
            <span className="block text-xs text-white/75">{price!==undefined?money(price/quantity)+" por marmita": "Preço oficial a consultar"}</span>
            <span className="mt-3 block rounded-lg bg-(--shop-orange) px-2 py-2 text-center text-xs font-black text-black">{week?"Ver minha semana":"Escolher sabores"}</span>
          </button>})}
        </div>
        <p className="mt-2 text-xs text-white/60">Valores-base. Pratos premium, personalização e entrega podem alterar o total. Frete grátis a partir de 20 itens.</p>
        <div className="mt-4 rounded-2xl border border-(--shop-olive)/30 bg-(--shop-panel) p-4"><p className="text-xs font-black uppercase tracking-wider text-(--shop-leaf)">Planeje o mês inteiro</p><h3 className="mt-1 text-lg font-black">30 ou 60 refeições</h3><p className="mt-1 text-xs text-white/70">Escolha os sabores e organize sua alimentação com antecedência.</p>{catalogComboState.status==="ready"&&[30,60].map(q=>{const price=catalogComboState.prices["PLANO "+comboOptions[featuredLine].line]?.[q];return price!==undefined?<div key={q} className="mt-2 flex flex-wrap justify-between gap-2 text-sm"><span>{q} refeições • {comboOptions[featuredLine].line}</span><strong className="text-(--shop-leaf)">{money(price)} • {money(price/q)}/un.</strong></div>:null;})}<a href="#planos-mensais" onClick={()=>trackClick("monthly_plan_click","growth_top")} className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-(--shop-leaf) px-3 py-2 text-sm font-black text-black">Conhecer planos mensais <ArrowRight size={16}/></a></div>
        {featuredCombo&&<div id="growth-combo-builder" className="scroll-mt-24 mt-4 rounded-2xl border border-(--shop-olive)/35 p-2"><div className="flex items-center justify-between gap-2 p-2"><strong>Seu combo • {featuredCombo.quantity} marmitas</strong><button type="button" onClick={()=>setFeaturedCombo(null)} className="min-h-11 px-3 text-sm font-bold text-(--shop-apricot)">Fechar</button></div><ComboBuilder key={featuredCombo.line+"-"+featuredCombo.quantity+(featuredCombo.week?"-semana":"")} initialWeek={featuredCombo.week} initialLine={featuredCombo.line} initialQuantity={featuredCombo.quantity} initialStep={2} autoScroll={false} productsOverride={catalogProductsByLine[comboOptions[featuredCombo.line].line]} complementsOverride={catalogComboComplements} catalogProductsReady={catalogProductState.status==="ready"} catalogComboPrices={catalogComboState.prices} catalogComboReady={catalogComboState.status==="ready"} deliveryFees={deliveryFeeState.fees} deliveryFeeStatus={deliveryFeeState.status}/></div>}
      </section>

      <Section id="cardapio" eyebrow="Saudável, equilibrada, leve" title="Linha Fit • 350 g" subtitle="Refeições leves e saborosas para organizar sua rotina." products={catalogFit} featuredNames={["Patinho com Abóbora","Frango grelhado com mix de legumes"]} onAdd={addToOrder} catalogStatus={catalogProductState.status} catalogComboPrices={catalogComboState.prices} catalogComboStatus={catalogComboState.status} comboComplements={catalogComboComplements} traditionalComplements={catalogTraditionalComplements} deliveryFees={deliveryFeeState.fees} deliveryFeeStatus={deliveryFeeState.status} />

      <Section id="performance" eyebrow="Alta proteína e energia" title="Linha Performance • 450 g" subtitle="Porções maiores para uma rotina ativa." products={catalogPerformance} featuredNames={[catalogPerformance[0]?.name || "", catalogPerformance[1]?.name || ""]} onAdd={addToOrder} catalogStatus={catalogProductState.status} catalogComboPrices={catalogComboState.prices} catalogComboStatus={catalogComboState.status} comboComplements={catalogComboComplements} traditionalComplements={catalogTraditionalComplements} deliveryFees={deliveryFeeState.fees} deliveryFeeStatus={deliveryFeeState.status} />
      <Section id="tradicional" eyebrow="Sabor caseiro" title="Linha Tradicional • 500 g" subtitle="Comida caseira para o dia a dia." products={catalogTraditional} featuredNames={[catalogTraditional[0]?.name || "", catalogTraditional[1]?.name || ""]} onAdd={addToOrder} catalogStatus={catalogProductState.status} catalogComboPrices={catalogComboState.prices} catalogComboStatus={catalogComboState.status} comboComplements={catalogComboComplements} traditionalComplements={catalogTraditionalComplements} deliveryFees={deliveryFeeState.fees} deliveryFeeStatus={deliveryFeeState.status} />
      <Section id="saladas" eyebrow="Frescor, leveza e nutrição" title="Linha Saladas • 350 g" subtitle="Saladas vendidas por unidade • preços atualizados pelo catálogo." products={catalogSalads} featuredNames={[catalogSalads[0]?.name || "", catalogSalads[1]?.name || ""]} onAdd={addToOrder} catalogStatus={catalogProductState.status} catalogComboPrices={catalogComboState.prices} catalogComboStatus={catalogComboState.status} comboComplements={catalogComboComplements} traditionalComplements={catalogTraditionalComplements} deliveryFees={deliveryFeeState.fees} deliveryFeeStatus={deliveryFeeState.status} />
      </div>

      <section data-item="Nutrifit Snack Box" data-line="Snack Box" id="snack-box" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-3 sm:px-5 md:px-8">
        <button type="button" aria-label="Montar Snack Box" aria-haspopup="dialog" aria-controls="snack-options"
          className="nf-snack-photo" onClick={()=>snackDialog.current?.showModal()}>
          <Image src="/images/sanduiche-frango-nutrifit.jpg" alt="" fill sizes="(max-width: 1280px) 100vw, 1216px" className="object-cover" />
          <span aria-hidden="true"><Plus size={24}/></span>
        </button>
        <dialog ref={snackDialog} id="snack-options" aria-labelledby="snack-title"
          onClick={e=>{if(e.target===e.currentTarget) e.currentTarget.close()}}>
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 id="snack-title" className="text-2xl font-black">Monte seu <span className="text-(--shop-leaf)">Snack Box</span></h2>
              <button type="button" aria-label="Fechar" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10" onClick={()=>snackDialog.current?.close()}><X size={21}/></button>
            </div>
              <label className="block">
                <span className="mb-2 block text-sm font-black text-white">1. Sanduíche</span>
                <select value={snackSandwich} disabled={catalogProductState.status !== "ready" || !catalogSandwiches.length} onChange={(event) => setSnackSandwich(event.target.value)} className="w-full rounded-xl border border-white/15 bg-(--shop-base) px-3 py-3 text-sm font-semibold text-white outline-none focus:border-(--shop-olive) disabled:opacity-40">
                  {catalogSandwiches.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-black text-white">2. Suco · 300 ml</span>
                <select value={snackJuice} disabled={catalogProductState.status !== "ready" || !catalogJuices300.length} onChange={(event) => setSnackJuice(event.target.value)} className="w-full rounded-xl border border-white/15 bg-(--shop-base) px-3 py-3 text-sm font-semibold text-white outline-none focus:border-(--shop-olive) disabled:opacity-40">
                  {catalogJuices300.map((item) => <option key={item.name} value={item.name}>{item.name.replace(" — 300 ml", "")}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-black text-white">3. Fruta</span>
                <select value={snackFruit} disabled={catalogProductState.status !== "ready" || !catalogFruits.length} onChange={(event) => setSnackFruit(event.target.value)} className="w-full rounded-xl border border-white/15 bg-(--shop-base) px-3 py-3 text-sm font-semibold text-white outline-none focus:border-(--shop-olive) disabled:opacity-40">
                  {catalogFruits.map((fruit) => <option key={fruit.name} value={fruit.name}>{fruit.name}</option>)}
                </select>
              </label>
            <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-3">
              <span className="text-sm font-bold">Total do combo</span>
              <strong className="text-xl font-black text-(--shop-apricot)">{catalogSnackBox?.price || (catalogProductState.status==="loading" ? "Carregando…" : "Indisponível")}</strong>
            </div>
            {catalogProductState.status==="error" && <button type="button" className="w-full underline" onClick={()=>setCatalogRetry(n=>n+1)}>Recarregar opções</button>}
              <button type="button" disabled={catalogProductState.status !== "ready" || !catalogSnackBox || !catalogSandwiches.length || !catalogJuices300.length || !catalogFruits.length} onClick={addSnackBoxToOrder} className="w-full rounded-full bg-(--shop-orange) px-5 py-3.5 text-sm font-black text-black transition hover:bg-orange-400 active:scale-[.99] disabled:opacity-40">Adicionar ao pedido</button>
          </div>
        </dialog>
      </section>

      <section id="plano-alimentar" aria-label="Atalhos nutricionais" className="border-b border-white/10 bg-(--shop-panel) px-3 py-3 sm:px-5 sm:py-4">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-2">
          <a href={whatsappOrder(orderPersonalizationEnabled ? "Olá Nutrifit! Tenho meu plano alimentar e quero transformá-lo em um pedido personalizado. Estou ciente do adicional de personalização de " + orderPersonalizationPercent + "% sobre o valor dos produtos. Vou enviar minha dieta para orçamento." : "Olá Nutrifit! Tenho meu plano alimentar e gostaria de consultar a equipe sobre um pedido personalizado.")} onClick={() => trackClick("mobile_nutrition_click", "meu_plano")} className="flex min-h-[116px] flex-col justify-between rounded-2xl border border-(--shop-orange)/60 bg-(--shop-orange)/[.07] p-3 shadow-[0_0_0_1px_rgba(250,90,13,.08)]">
            <div className="flex items-center justify-between gap-2">
              <ClipboardCheck size={22} className="text-(--shop-leaf)" />
              {orderPersonalizationEnabled && <span className="rounded-full border border-(--shop-orange)/50 bg-(--shop-orange)/15 px-2.5 py-1 text-[11px] font-black text-(--shop-apricot)">+{orderPersonalizationPercent}%</span>}
            </div>
            <span>
              <span className="block text-xs font-black">Tenho meu plano</span>
              <span className="mt-1 block text-[11px] font-black leading-4 text-(--shop-apricot)">{orderPersonalizationEnabled ? `ADICIONAL DE ${orderPersonalizationPercent}% SOBRE O VALOR DOS PRODUTOS` : "Consulte a equipe sobre pedidos personalizados."}</span>
              <span className="mt-1 block text-[10px] leading-4 text-white/65">{orderPersonalizationEnabled ? "Envie sua dieta para orçamento. Você conhece o adicional antes de iniciar." : "Consulte a equipe sobre a disponibilidade de pedidos personalizados."}</span>
            </span>
            <span className="text-[10px] font-black text-(--shop-apricot)">Ver como funciona <ArrowRight size={12} className="ml-1 inline" /></span>
          </a>
          
        </div>
      </section>


      <section id="sucos" className="scroll-mt-[100px] overflow-hidden border-y border-white/10 bg-black">
        <div className="mx-auto max-w-[1500px] px-2 py-3 sm:px-5 sm:py-6 lg:px-7">
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-black shadow-[0_24px_90px_rgba(0,0,0,.55)]">
          <div data-item={juiceFlavors[juiceShowcaseIndex]?.name} data-line="SUCOS" className="relative isolate min-h-[440px] overflow-hidden bg-black sm:min-h-[590px] lg:min-h-[720px]">
            <img key={juiceShowcaseIndex} src={juiceFlavors[juiceShowcaseIndex]?.image || "/images/page-42.jpg"} alt={`Suco Nutrifit ${juiceFlavors[juiceShowcaseIndex]?.name || "Laranja"}`} className="absolute inset-0 -z-20 h-full w-full object-cover object-center transition-opacity duration-500 lg:brightness-100 lg:contrast-100 lg:saturate-100"/>
            <div className="absolute inset-0 -z-10 bg-black/5 lg:bg-black/35"/>
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/40 via-black/15 to-transparent lg:from-black/65 lg:via-black/15 lg:to-black/90"/>
            <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/5 via-transparent to-black/30"/>

            <div className="absolute left-3 top-3 z-20 sm:left-5 sm:top-5">
              <span className="rounded-full border border-(--shop-olive)/60 bg-black/60 px-3 py-2 text-[10px] font-black tracking-wider text-(--shop-leaf) backdrop-blur-sm sm:text-xs">NUTRIFIT • SUCOS</span>
            </div>

            <button type="button" aria-label="Sabor anterior" onClick={() => setJuiceShowcaseIndex((current) => (current - 1 + juiceFlavors.length) % juiceFlavors.length)} className="hidden lg:grid absolute left-5 top-1/2 z-30 h-10 w-10 -translate-y-1/2 place-items-center rounded-full border-2 border-(--shop-orange) bg-black/75 text-2xl text-(--shop-apricot) transition hover:bg-black"><ChevronLeft size={18}/></button>
            <button type="button" aria-label="Próximo sabor" onClick={() => setJuiceShowcaseIndex((current) => (current + 1) % juiceFlavors.length)} className="hidden lg:grid absolute right-5 top-1/2 z-30 h-10 w-10 -translate-y-1/2 place-items-center rounded-full border-2 border-(--shop-orange) bg-black/75 text-2xl text-(--shop-apricot) transition hover:bg-black"><ChevronRight size={18}/></button>

            <div className="hidden lg:block">
              <div className="relative z-10 grid min-h-[720px] grid-cols-[205px_minmax(0,1fr)_355px] content-start gap-5 px-10 pb-[165px] pt-10 xl:grid-cols-[220px_minmax(0,1fr)_385px]">
                <aside className="flex flex-col justify-center gap-5">
                  {[
                    { icon: Leaf, title: "100% natural" },
                    { icon: Check, title: "Sem conservantes" },
                    { icon: ShoppingBag, title: "Sem adição de açúcar" },
                    { icon: Apple, title: "Ingredientes selecionados" },
                  ].map((feature) => {
                    const FeatureIcon = feature.icon;
                    return <div key={feature.title} className="flex items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-(--shop-olive) bg-black/30 text-(--shop-leaf)"><FeatureIcon size={22} strokeWidth={1.5}/></span>
                      <span className="max-w-[120px] text-[11px] font-semibold uppercase leading-4 text-white drop-shadow">{feature.title}</span>
                    </div>;
                  })}
                </aside>
                <div className="hidden min-w-0 xl:block" aria-hidden="true"/>
                <div className="min-w-0 self-center rounded-xl border border-white/10 bg-black/45 p-5 backdrop-blur-[2px]">
                  <p className="text-[10px] font-black uppercase tracking-[.24em] text-(--shop-leaf)">Linha de sucos</p>
                  <h3 className="mt-1 text-3xl font-black uppercase leading-none text-(--shop-apricot) drop-shadow sm:text-4xl lg:text-5xl">{juiceFlavors[juiceShowcaseIndex]?.name === "Suco de Laranja" ? "Laranja" : juiceFlavors[juiceShowcaseIndex]?.name === "Abacaxi com Hortelã" ? "Abacaxi" : juiceFlavors[juiceShowcaseIndex]?.name}</h3>
                  <p className="mt-2 text-xs leading-5 text-white drop-shadow sm:text-sm">{juiceFlavors[juiceShowcaseIndex]?.description || "Suco natural Nutrifit."}</p>
                  <div className="mt-3 rounded-xl border border-white/15 bg-black/45 p-3 backdrop-blur-sm">
                    <p className="text-[10px] font-black uppercase tracking-[.16em] text-(--shop-leaf) sm:text-xs">Ingredientes</p>
                    <p className="mt-1 text-[11px] leading-5 text-white sm:text-xs">{(juiceFlavors[juiceShowcaseIndex]?.ingredients || []).join(" • ")}</p>
                    <p className="mt-3 text-[10px] font-black uppercase tracking-[.16em] text-(--shop-apricot) sm:text-xs">Destaques do sabor</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(juiceFlavors[juiceShowcaseIndex]?.highlights || []).map((highlight) => <span key={highlight} className="rounded-full border border-(--shop-olive)/40 bg-(--shop-olive)/10 px-2 py-1 text-[9px] font-bold text-white sm:text-[10px]">{highlight}</span>)}
                    </div>
                  </div>
                  <JuiceNutritionDetails flavor={juiceFlavors[juiceShowcaseIndex] || juiceFlavors[0]} compact />
                  <p className="mt-4 text-[10px] font-black uppercase tracking-wider text-white sm:text-xs">Escolha o tamanho</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {([{ size: "500 ml" as const, price: getCatalogJuicePrice(juiceFlavors[juiceShowcaseIndex]?.name || "", "500 ml") }, { size: "300 ml" as const, price: getCatalogJuicePrice(juiceFlavors[juiceShowcaseIndex]?.name || "", "300 ml") }]).map((option) => (
                      <button key={option.size} type="button" disabled={catalogProductState.status !== "ready" || option.price === "Indisponível"} aria-pressed={selectedJuiceSize === option.size} onClick={() => setSelectedJuiceSize(option.size)} className={`rounded-xl border-2 px-2 py-2 text-center backdrop-blur-sm transition ${selectedJuiceSize === option.size ? "border-(--shop-orange) bg-(--shop-panel)/90 shadow-[0_0_14px_rgba(239,125,24,.24)]" : "border-white/35 bg-black/65 hover:border-white/60"}`}>
                        <span className="block text-xs font-black text-white sm:text-sm">{option.size}</span>
                        <span className={`mt-0.5 block text-base font-black sm:text-lg ${selectedJuiceSize === option.size ? "text-(--shop-apricot)" : "text-white"}`}>{option.price}</span>
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => {
                    const flavor = juiceFlavors[juiceShowcaseIndex] || juiceFlavors[0];
                    const product = catalogJuiceProducts.find((item) => item.name === `${flavor.name} — ${selectedJuiceSize}`);
                    if (product) addToOrder(product);
                  }} disabled={catalogProductState.status !== "ready" || !catalogJuiceProducts.some((item) => item.name === `${juiceFlavors[juiceShowcaseIndex]?.name} — ${selectedJuiceSize}`)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-(--shop-orange) px-4 py-3 text-sm font-black text-black shadow-lg transition hover:bg-(--shop-orange) active:scale-[.99] sm:text-base">
                    <ShoppingCart size={20}/> Adicionar ao carrinho
                  </button>
                </div>
              </div>
            </div>

            <div className="absolute inset-x-3 bottom-3 z-20 rounded-2xl border border-white/15 bg-black/20 p-3 shadow-[0_8px_28px_rgba(0,0,0,.24)] backdrop-blur-[1px] sm:inset-x-5 sm:bottom-5 sm:p-4 lg:hidden">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[9px] font-black uppercase tracking-[.2em] text-(--shop-leaf)">Suco natural</p>
                  <h3 className="mt-0.5 text-2xl font-black uppercase leading-none text-(--shop-apricot) drop-shadow sm:text-3xl">{juiceFlavors[juiceShowcaseIndex]?.name === "Suco de Laranja" ? "Laranja" : juiceFlavors[juiceShowcaseIndex]?.name === "Abacaxi com Hortelã" ? "Abacaxi" : juiceFlavors[juiceShowcaseIndex]?.name}</h3>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" aria-label="Sabor anterior" onClick={() => setJuiceShowcaseIndex((current) => (current - 1 + juiceFlavors.length) % juiceFlavors.length)} className="grid h-8 w-8 place-items-center rounded-full border border-(--shop-orange) bg-black/80 text-xl leading-none text-(--shop-apricot) active:scale-95"><ChevronLeft size={18}/></button>
                  <button type="button" aria-label="Próximo sabor" onClick={() => setJuiceShowcaseIndex((current) => (current + 1) % juiceFlavors.length)} className="grid h-8 w-8 place-items-center rounded-full border border-(--shop-orange) bg-black/80 text-xl leading-none text-(--shop-apricot) active:scale-95"><ChevronRight size={18}/></button>
                  <span className="ml-1 rounded-full border border-(--shop-olive)/40 bg-(--shop-olive)/10 px-2 py-1 text-[9px] font-bold text-(--shop-leaf)">Natural</span>
                </div>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 text-white/95 sm:text-xs">{juiceFlavors[juiceShowcaseIndex]?.description || "Suco natural Nutrifit."}</p>
              <p className="mt-1.5 line-clamp-2 text-[10px] leading-4 text-white/75"><span className="font-bold uppercase tracking-wider text-(--shop-leaf)">Ingredientes: </span>{(juiceFlavors[juiceShowcaseIndex]?.ingredients || []).join(" • ")}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {(juiceFlavors[juiceShowcaseIndex]?.highlights || []).slice(0,2).map((highlight)=><span key={highlight} className="rounded-full border border-(--shop-olive)/30 bg-(--shop-olive)/10 px-2 py-1 text-[9px] font-semibold text-white/90">{highlight}</span>)}
              </div>
              <JuiceNutritionDetails flavor={juiceFlavors[juiceShowcaseIndex] || juiceFlavors[0]} compact />
              <p className="mt-2.5 text-[10px] font-black uppercase tracking-[.16em] text-white">Escolha o tamanho</p>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {([{size:"500 ml" as const,price:getCatalogJuicePrice(juiceFlavors[juiceShowcaseIndex]?.name||"","500 ml")},{size:"300 ml" as const,price:getCatalogJuicePrice(juiceFlavors[juiceShowcaseIndex]?.name||"","300 ml")}]).map(option=>(
                  <button key={option.size} type="button" disabled={catalogProductState.status !== "ready" || option.price === "Indisponível"} aria-pressed={selectedJuiceSize===option.size} onClick={()=>setSelectedJuiceSize(option.size)} className={`rounded-xl border-2 px-2 py-1.5 text-center shadow-[0_2px_12px_rgba(0,0,0,.2)] transition ${selectedJuiceSize===option.size?"border-(--shop-orange) bg-(--shop-panel)/75":"border-white/40 bg-black/25"}`}>
                    <span className="block text-[10px] font-black text-white sm:text-xs">{option.size}</span><span className={`mt-0.5 block text-sm font-black sm:text-base ${selectedJuiceSize===option.size?"text-(--shop-apricot)":"text-white"}`}>{option.price}</span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={()=>{const flavor=juiceFlavors[juiceShowcaseIndex]||juiceFlavors[0];const product=catalogJuiceProducts.find(item=>item.name===`${flavor.name} — ${selectedJuiceSize}`);if(product)addToOrder(product);}} disabled={catalogProductState.status !== "ready" || !catalogJuiceProducts.some((item) => item.name === `${juiceFlavors[juiceShowcaseIndex]?.name} — ${selectedJuiceSize}`)} className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-full bg-(--shop-orange) px-3 py-2.5 text-xs font-black text-black shadow-lg transition hover:bg-(--shop-orange) active:scale-[.99] sm:text-sm">
                <ShoppingCart size={17}/> Adicionar ao carrinho
              </button>
            </div>
            
          </div>

          <div className="mt-3 rounded-xl border border-white/10 bg-black/80 p-2.5 sm:mt-4 sm:p-3">
          <p className="mb-2 px-1 text-[10px] font-black uppercase tracking-[.18em] text-(--shop-leaf)">Explore outros sabores</p>
          <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto sm:gap-3">
            {juiceFlavors.map((flavor,index)=><button key={flavor.name} type="button" onClick={()=>setJuiceShowcaseIndex(index)} aria-pressed={juiceShowcaseIndex===index} className={`group w-[29%] shrink-0 snap-start overflow-hidden rounded-xl border-2 text-left transition sm:w-[22%] md:w-[18%] lg:w-[13.6%] ${juiceShowcaseIndex===index?"border-(--shop-orange) shadow-[0_0_16px_rgba(239,125,24,.3)]":"border-white/20 hover:border-white/50"}`}>
              <img src={flavor.image} alt={flavor.name} loading="lazy" className="aspect-[1.45/1] w-full object-cover transition duration-300 group-hover:scale-[1.03]"/>
              <span className="block truncate bg-black/90 px-1 py-1.5 text-center text-[10px] font-black uppercase text-white sm:text-xs">{flavor.name==="Suco de Laranja"?"Laranja":flavor.name==="Abacaxi com Hortelã"?"Abacaxi":flavor.name}</span>
            </button>)}
          </div>
        </div>
      </div>
      </div>
      </section>

      <section id="extras" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-6 sm:px-5 sm:py-8 md:px-8">
        <div className="mb-4">
          <div className="text-xs font-black uppercase tracking-[.2em] text-(--shop-apricot)">Para completar seu pedido</div>
          <h2 className="mt-1.5 text-2xl font-black sm:text-3xl">Complete sua rotina</h2>
          <p className="mt-1.5 text-sm text-white/50">Pequenos extras para acompanhar suas marmitas.</p>
        </div>

        <div className="grid gap-2.5 md:grid-cols-2">
          {([
            ["SANDUÍCHES","🥪","Sanduíches Fit","Práticos e proteicos.","#86a51d"],
            ["FRUTAS","🍓","Frutas Picadas","Frescas e prontas.","#f47b0b"],
          ] as const).map(([category, icon, title, subtitle, accent]) => {
            const items = catalogComboComplements.filter((item) => item.category === category);
            return (
              <details id={category === "SANDUÍCHES" ? "sanduiches" : undefined} key={category} className="group scroll-mt-24 overflow-hidden rounded-[1.35rem] border border-white/10 bg-(--shop-panel)">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 touch-manipulation [&::-webkit-details-marker]:hidden">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl"
                      style={{ backgroundColor: accent + "18", border: `1px solid ${accent}35` }}
                    >
                      {icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-[.18em]" style={{ color: accent }}>
                        {category === "SANDUÍCHES" ? "Prático e proteico" : "Frescas e prontas"}
                      </div>
                      <h3 className="mt-0.5 truncate text-lg font-black">{title}</h3>
                      <p className="mt-0.5 text-[11px] text-white/40">{subtitle}</p>
                    </div>
                  </div>
                  {category === "FRUTAS" && (
                    <img
                      src="/images/frutas-picadas-header.jpg"
                      alt="Porção de frutas frescas picadas Nutrifit"
                      className="h-16 w-20 shrink-0 rounded-xl object-contain object-center bg-black/20 ring-1 ring-white/10 sm:h-20 sm:w-28"
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/5 text-lg text-white/50 transition group-open:rotate-45 group-open:bg-(--shop-orange) group-open:text-black">+</span>
                </summary>

                <div className="border-t border-white/10">
                  {category === "FRUTAS" && (
                    <div className="border-b border-white/10 bg-(--shop-panel) px-4 py-2.5 text-[11px] font-bold text-white/45">200 g por porção</div>
                  )}
                  {items.map((item) => (
                    <div data-line={category} data-item={item.name} key={item.name} className="flex items-center justify-between gap-3 border-b border-white/5 p-3.5 last:border-b-0">
                      <div className="flex min-w-0 items-center gap-3">
                        {item.image ? (
                          <img src={item.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" loading="lazy" />
                        ) : (
                          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/5 text-2xl">{item.emoji}</div>
                        )}
                        <div className="min-w-0">
                          <div className="break-words text-sm font-black">{item.name}</div>
                          <div className="mt-0.5 truncate text-[11px] text-white/40">{item.description}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Adicionar ${item.name}`}
                        onClick={() => addToOrder({
                          name: item.name,
                          line: category,
                          weight: category === "FRUTAS" ? "200 g" : "100–120 g",
                          price: money(item.price ?? 0),
                          description: item.description,
                          image: item.image || ""
                        })}
                        className="shrink-0 rounded-full border border-(--shop-orange)/40 bg-(--shop-orange)/10 px-3 py-2 text-[10px] font-black text-(--shop-apricot) transition hover:bg-(--shop-orange) hover:text-black sm:px-3.5 sm:text-[11px]"
                      >
                        {money(item.price ?? 0)}
                      </button>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      </section>



      


      <section id="planos-mensais" className="scroll-mt-24 mx-auto max-w-7xl px-3 py-4 sm:px-5 sm:py-14 md:px-8">
        <div className="rounded-[1.5rem] border border-(--shop-olive)/25 bg-gradient-to-br from-(--shop-panel) to-(--shop-panel) p-4 sm:rounded-[2rem] sm:p-7 md:p-10">
          <div className="max-w-3xl">
            <div className="text-xs font-black uppercase tracking-[.2em] text-(--shop-leaf)">Plano mensal Nutrifit</div>
            <h2 className="mt-2 text-2xl font-black leading-tight sm:text-3xl md:text-4xl">Organize suas refeições do mês</h2>
            <p className="mt-3 leading-6 text-white/50">Escolha 30 ou 60 marmitas e combine seus sabores favoritos dentro da mesma linha. Mais praticidade para planejar sua alimentação e manter sua rotina organizada.</p>
          </div>
          <MonthlyPlanBuilder onAddPlan={addPlanToOrder} productsByLine={catalogProductsByLine} catalogComboPrices={catalogComboState.prices} catalogComboStatus={catalogComboState.status} catalogStatus={catalogProductState.status} />
        </div>
      </section>

      <section id="confianca" className="border-y border-white/10 bg-(--shop-panel)">
        <div className="mx-auto max-w-7xl px-3 py-6 sm:px-5 sm:py-11 md:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="text-[10px] font-black uppercase tracking-[.2em] text-(--shop-leaf)">Praticidade para sua rotina</div>
            <h2 className="mt-2 text-2xl font-black sm:text-3xl md:text-5xl">Por que pedir na Nutrifit?</h2>
            <p className="mt-2 text-xs leading-5 text-white/50 sm:text-sm sm:leading-6 md:text-base">Tudo organizado para você escolher, pedir e receber sem complicação.</p>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:mt-8 sm:gap-4 lg:grid-cols-4">
            {[
              ["🍱", "Porções padronizadas", "350 g • 450 g • 500 g."],
              ["🥗", "Tudo em um só lugar", "Marmitas, saladas e sucos."],
              ["🚚", "Entrega ou retirada", "Calcule a taxa pelo CEP ou escolha retirar na Nutrifit."],
              ["🛒", "Finalização pelo carrinho", "Adicione os produtos, confira os valores e envie o pedido completo ao WhatsApp."],
            ].map(([icon, title, text]) => (
              <div key={title} className="flex min-h-[96px] min-w-0 flex-col items-start gap-2 rounded-2xl border border-white/10 bg-white/[.025] p-3 sm:min-h-0 sm:rounded-3xl sm:p-6">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-(--shop-olive)/10 text-xl sm:h-auto sm:w-auto sm:place-items-start sm:bg-transparent sm:text-2xl">{icon}</div>
                <div className="min-w-0">
                  <h3 className="text-xs font-black leading-tight sm:mt-4 sm:text-base">{title}</h3>
                  <p className="mt-1.5 text-[10px] leading-4 text-white/45 sm:mt-2 sm:text-sm sm:leading-6">{text}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-5 max-w-3xl text-center text-xs leading-5 text-white/50 sm:mt-6 sm:text-sm sm:leading-6">
            Procurando <a href="/marmitas-fit-juiz-de-fora" className="font-bold text-(--shop-leaf) underline decoration-[#86a51d]/50 underline-offset-4 transition hover:text-white">marmitas fitness em Juiz de Fora</a>? Conheça as linhas da Nutrifit, compare os tamanhos e confira as opções disponíveis antes de montar seu pedido.
          </p>
        </div>
      </section>



      <section id="como-pedir" className="border-t border-white/10 bg-(--shop-panel)">
        <div className="mx-auto max-w-7xl px-3 py-6 sm:px-5 sm:py-14 md:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="text-[10px] font-black uppercase tracking-[.2em] text-(--shop-apricot)">É simples</div>
            <h2 className="mt-2 text-2xl font-black sm:text-3xl md:text-5xl">Como pedir</h2>
            <p className="mt-2 text-xs leading-5 text-white/50 sm:text-sm sm:leading-6">Escolha, confirme e receba.</p>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-4">
            {[
              ["01","Escolha","Selecione marmitas, saladas, sucos e complementos no cardápio."],
              ["02","Monte o carrinho","Revise quantidades, informe o CEP e confira o frete."],
              ["03","Finalize e receba","Envie o resumo do pedido ao WhatsApp e combine o pagamento e o recebimento com a equipe."]
            ].map(([number,title,text], index) => (
              <div key={number} className="relative flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[.03] p-2.5 text-center sm:block sm:rounded-3xl sm:p-7 sm:text-left">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-(--shop-orange)/15 text-[10px] font-black text-(--shop-apricot) sm:h-10 sm:w-10 sm:text-xs">{number}</div>
                <div className="min-w-0"><h3 className="text-[11px] font-black leading-tight sm:mt-4 sm:text-2xl">{title}</h3><p className="mt-1 text-[10px] leading-4 text-white/50 sm:mt-3 sm:text-sm sm:leading-7">{text}</p></div>
                {index < 2 && <ArrowRight className="absolute -right-2 top-1/2 z-10 hidden -translate-y-1/2 text-white/15 md:block" size={18} />}
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-8 sm:gap-5">
            <div className="group relative min-w-0 overflow-hidden rounded-2xl border border-(--shop-olive)/25 bg-gradient-to-br from-(--shop-panel) to-(--shop-panel) p-3 transition hover:border-(--shop-olive)/50 sm:rounded-[1.75rem] sm:p-6">
              <div className="flex h-full flex-col items-start gap-2 sm:flex-row sm:items-start sm:gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-(--shop-olive)/25 bg-(--shop-olive)/10 sm:h-11 sm:w-11 sm:rounded-2xl"><Truck className="text-(--shop-leaf)" size={18} /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-[8px] font-black uppercase tracking-[.12em] text-(--shop-leaf) sm:text-[9px] sm:tracking-[.18em]">Receba do seu jeito</div>
                  <h2 className="mt-1 text-xs font-black leading-tight sm:text-xl">Entrega ou retirada</h2>
                  <p className="mt-1.5 text-[10px] leading-4 text-white/55 sm:text-sm sm:leading-6">Consulte a entrega ou retire diretamente na Nutrifit.</p>
                  <a href={whatsappOrder("Olá, Nutrifit! Gostaria de consultar a entrega para o meu endereço.")} className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-(--shop-leaf) px-3 py-2 text-[9px] font-black text-black transition hover:bg-(--shop-leaf) sm:min-h-10 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-xs">Consultar entrega <ArrowRight size={12} /></a>
                </div>
              </div>
            </div>

            <div className="group relative min-w-0 overflow-hidden rounded-2xl border border-(--shop-orange)/20 bg-gradient-to-br from-(--shop-panel) to-(--shop-panel) p-3 transition hover:border-(--shop-orange)/45 sm:rounded-[1.75rem] sm:p-6">
              <div className="flex h-full flex-col items-start gap-2 sm:flex-row sm:items-start sm:gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-(--shop-orange)/25 bg-(--shop-orange)/10 sm:h-11 sm:w-11 sm:rounded-2xl"><MessageCircle className="text-(--shop-apricot)" size={18} /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-[8px] font-black uppercase tracking-[.12em] text-(--shop-apricot) sm:text-[9px] sm:tracking-[.18em]">Atendimento direto</div>
                  <h2 className="mt-1 text-xs font-black leading-tight sm:text-xl">Finalize pelo carrinho</h2>
                  <p className="mt-1.5 text-[10px] leading-4 text-white/55 sm:text-sm sm:leading-6">O site reúne os itens, quantidades, endereço e valores. Ao finalizar, abre uma mensagem pronta para você enviar à Nutrifit no WhatsApp.</p>
                  <button type="button" onClick={() => setOrderOpen(true)} className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/[.06] px-3 py-2 text-[9px] font-black transition hover:border-(--shop-orange)/50 hover:bg-white/10 sm:min-h-10 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-xs">Abrir meu carrinho <ShoppingCart size={13} /></button>
                </div>
              </div>
            </div>
          </div>

          <div className="relative mt-4 overflow-hidden rounded-[1.5rem] border border-(--shop-olive)/30 bg-(--shop-panel) p-4 sm:mt-6 sm:rounded-[2rem] sm:p-6 md:flex md:items-center md:justify-between md:gap-6">
            <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-36 w-36 rounded-full bg-(--shop-olive)/10 blur-2xl sm:h-48 sm:w-48" />
            <div className="relative min-w-0 flex-1">
              <div className="inline-flex items-center gap-2 rounded-full border border-(--shop-olive)/25 bg-(--shop-olive)/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-[.16em] text-(--shop-leaf)"><span className="h-1.5 w-1.5 rounded-full bg-(--shop-leaf)" /> Sua rotina mais prática</div>
              <h2 className="mt-2 text-xl font-black leading-tight sm:text-2xl">Sua próxima refeição começa aqui.</h2>
              <p className="mt-1.5 max-w-xl text-xs leading-5 text-white/55 sm:text-sm sm:leading-6">Escolha seus favoritos no cardápio Nutrifit e monte um pedido do seu jeito.</p>
            </div>
            <a href="#cardapio" className="relative mt-4 inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-(--shop-orange) px-5 py-3 text-xs font-black text-black shadow-[0_8px_24px_rgba(239,125,24,.16)] transition hover:bg-(--shop-orange) sm:mt-4 sm:w-auto md:mt-0">
              Explorar cardápio <ArrowRight size={16} />
            </a>
          </div>
        </div>
      </section>
    
      {thankYouOrder && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-black/90 px-4 py-8 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="order-success-title">
          <section className="w-full max-w-lg rounded-[2rem] border border-(--shop-olive)/35 bg-(--shop-panel) p-6 text-center shadow-[0_25px_90px_rgba(0,0,0,.65)] sm:p-9">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-(--shop-olive)/40 bg-(--shop-olive)/15 text-(--shop-leaf)">
              <Check size={34} strokeWidth={3} />
            </div>
            <p className="mt-6 text-xs font-black uppercase tracking-[.24em] text-(--shop-apricot)">Nutrifit • Comida de verdade</p>
            <h2 id="order-success-title" className="mt-3 text-3xl font-black leading-tight text-white sm:text-4xl">Pedido recebido!</h2>
            <p className="mt-4 text-base leading-7 text-white/75">Obrigado{thankYouOrder.customerName ? `, ${thankYouOrder.customerName}` : ""}, por escolher a Nutrifit! 🧡</p>
            <p className="mt-2 text-sm leading-6 text-white/55">Seu pedido foi registrado com sucesso. Estamos preparando tudo com cuidado para levar sabor, qualidade e comida de verdade até você.</p>
            <div className="mt-7 rounded-2xl border border-(--shop-orange)/35 bg-(--shop-orange)/[.08] p-5">
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-white/55">Seu código de pedido</p>
              <p className="mt-2 break-all text-3xl font-black tracking-wider text-(--shop-apricot) sm:text-4xl">{thankYouOrder.orderCode}</p>
              <p className="mt-2 text-xs leading-5 text-white/45">Guarde esse código para consultar e identificar seu pedido.</p>
            </div>
            <p className="mt-6 text-sm leading-6 text-white/65">Para concluir o contato, envie os detalhes do pedido à nossa equipe pelo WhatsApp.</p>
            <a href={whatsappOrder(thankYouOrder.whatsappMessage)} target="_blank" rel="noreferrer" onClick={() => trackClick("order_whatsapp_opened", "order_success")} className="mt-5 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-(--shop-orange) px-6 py-4 font-black text-black transition hover:brightness-110">
              <MessageCircle size={19} /> Enviar pedido pelo WhatsApp <ArrowRight size={18} />
            </a>
            <button type="button" onClick={() => { setThankYouOrder(null); fullOrderSubmitLock.current = false; setFullOrderSubmitting(false); }} className="mt-3 min-h-12 w-full rounded-full border border-white/15 px-5 py-3 text-sm font-bold text-white/75 transition hover:bg-white/5">
              Voltar ao cardápio
            </button>
          </section>
        </div>
      )}

      {orderOpen && (
        <div className="fixed inset-0 z-[100]">
          <button type="button" aria-label="Fechar carrinho" onClick={() => setOrderOpen(false)} className="absolute inset-0 bg-black/75 backdrop-blur-sm" />
          <aside role="dialog" aria-modal="true" aria-labelledby="cart-title" className="absolute right-0 top-0 flex h-[100dvh] w-full max-w-xl flex-col border-l border-white/10 bg-(--shop-panel) shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-(--shop-panel)/95 px-4 py-3 backdrop-blur sm:px-7 sm:py-4">
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-[.2em] text-(--shop-leaf)">Seu pedido</div>
                <h2 id="cart-title" className="mt-1 text-xl font-black sm:text-2xl">{checkout ? "Entrega e contato" : "Carrinho"} <span className="text-white/40">• {orderCount}</span></h2>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => setOrderOpen(false)} aria-label="Continuar comprando" className="rounded-full border border-white/10 bg-white/5 px-2 py-2.5 text-[10px] font-black text-white/85 sm:px-3.5 sm:text-xs">
                  Continuar comprando
                </button>
                <button type="button" onClick={() => setOrderOpen(false)} aria-label="Fechar carrinho" className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-white/5 text-white/70">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-6 sm:px-7 sm:py-5">
              {!orderItems.length ? (
                <div className="grid min-h-[45vh] place-items-center text-center">
                  <div>
                    <ShoppingCart size={42} className="mx-auto text-(--shop-leaf)" />
                    <h3 className="mt-4 text-xl font-black">Seu carrinho está vazio</h3>
                    <p className="mt-2 max-w-xs text-base sm:text-sm leading-6 text-white/45">Escolha suas marmitas, saladas ou sucos e eles aparecerão aqui.</p>
                    <button type="button" onClick={() => { setOrderOpen(false); reveal("cardapio"); }} aria-label="Voltar ao cardápio" className="mt-5 rounded-full bg-(--shop-leaf) px-5 py-3 font-black text-black">
                      Voltar ao cardápio
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {checkout ? <button className="min-h-11 font-bold text-(--shop-leaf)" onClick={()=>setCheckout(false)}>← Revisar itens</button> : <>
                  {repeatNotice&&<p role="status" className="mb-3 rounded-xl border border-(--shop-olive)/40 p-3 text-sm text-(--shop-leaf)">{repeatNotice}</p>}
                  <div className="space-y-3">
                    {orderItems.map((item) => (
                      <article key={item.name} className="rounded-2xl border border-white/10 bg-white/[.025] p-3.5 sm:p-4">
                        <div className="flex items-start gap-3">
                          <div className="grid h-[76px] w-[76px] shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-white/5 text-2xl">
                            {(() => {
                              const image = catalogProductState.products.find((product) => product.name === item.name)?.image || catalogComboComplements.find((product) => product.name === item.name)?.image;
                              return image ? <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span>{item.line === "SUCOS" ? "🥤" : item.line === "SANDUÍCHES" ? "🥪" : item.line === "FRUTAS" ? "🍓" : "🍱"}</span>;
                            })()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="break-words font-black leading-tight">{item.name}</h3>
                                <div className="mt-1 text-xs text-white/40">{item.line} • {item.weight} • {money(item.price)} cada</div>
                              </div>
                              <button type="button" onClick={() => removeOrderItem(item.name)} aria-label={`Remover ${item.name} do carrinho`} title="Remover do carrinho" className="shrink-0 rounded-full p-2 text-white/40 hover:bg-white/5 hover:text-white">
                                <X size={16} />
                              </button>
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <button type="button" onClick={() => changeOrderQty(item.name, -1)} aria-label={`Diminuir ${item.name}`} title="Diminuir quantidade" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5"><Minus size={14} /></button>
                                <span className="w-6 text-center font-black">{item.quantity}</span>
                                <button type="button" onClick={() => changeOrderQty(item.name, 1)} aria-label={`Aumentar ${item.name}`} title="Aumentar quantidade" className="grid h-9 w-9 place-items-center rounded-full bg-(--shop-leaf) text-black"><Plus size={14} /></button>
                              </div>
                              <div className="text-base font-black text-(--shop-apricot)">{money(item.price * item.quantity)}</div>
                            </div>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>

                  <section className="mt-5 space-y-4 rounded-2xl border border-(--shop-olive)/25 bg-(--shop-olive)/[.055] p-4" aria-label="Progresso do pedido mínimo e frete grátis">
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="font-black">Pedido mínimo de R$ 50,00</span><strong className="text-xs text-(--shop-leaf)">{Math.min(100,Math.round(orderSubtotal / MIN_ORDER_VALUE * 100))}%</strong></div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-(--shop-leaf) transition-all" style={{width:Math.min(100,orderSubtotal / MIN_ORDER_VALUE * 100)+"%"}} /></div>
                      <p className="mt-2 text-xs text-white/80">{orderSubtotal >= MIN_ORDER_VALUE ? "Pedido mínimo atingido." : `Faltam ${money(MIN_ORDER_VALUE-orderSubtotal)} para o pedido mínimo.`}</p>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2 font-black"><Truck size={16} className="text-(--shop-leaf)" /> Frete grátis • 20 itens</span><strong className="text-xs text-(--shop-leaf)">{Math.min(100,Math.round(orderCount / DELIVERY_FREE_FROM * 100))}%</strong></div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-(--shop-leaf) transition-all" style={{width:Math.min(100,orderCount / DELIVERY_FREE_FROM * 100)+"%"}} /></div>
                      <p className="mt-2 text-xs text-white/80">{orderFreeDelivery ? "Frete grátis liberado." : `Faltam ${DELIVERY_FREE_FROM-orderCount} ${DELIVERY_FREE_FROM-orderCount===1?"item":"itens"} para frete grátis.`}</p>
                    </div>
                  </section>

                  {cartSuggestions.length > 0 && (
                    <details className="mt-6" aria-label="Sugestões para completar o pedido">
                      <summary className="min-h-11 cursor-pointer font-bold">Adicionar acompanhamentos</summary>
                      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:-mx-7 sm:px-7">
                        {cartSuggestions.map((suggestion) => (
                          <article key={suggestion.name} className="w-[154px] shrink-0 snap-start overflow-hidden rounded-2xl border border-white/10 bg-white/[.035]">
                            <div className="grid h-24 place-items-center overflow-hidden bg-white/5 text-3xl">
                              {suggestion.image ? <img src={suggestion.image} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span>{suggestion.emoji}</span>}
                            </div>
                            <div className="p-3">
                              <h4 className="line-clamp-2 min-h-10 text-xs font-bold leading-5">{suggestion.name}</h4>
                              <div className="mt-1 text-sm font-black text-(--shop-leaf)">{money(suggestion.price as number)}</div>
                              <button type="button" onClick={() => addComplementToOrder(suggestion)} className="mt-2 flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full bg-(--shop-orange) px-2 py-2 text-xs font-black text-black transition hover:bg-(--shop-orange)">
                                <Plus size={14} /> Adicionar
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </details>
                  )}

                <label className="mb-3 flex cursor-pointer items-start gap-2 rounded-xl border border-(--shop-orange)/45 bg-(--shop-panel) p-3 text-xs shadow-[0_0_0_1px_rgba(250,90,13,.08)]">
                  <input type="checkbox" checked={isOrderPersonalized} disabled={!orderPersonalizationEnabled} onChange={(event) => setIsOrderPersonalized(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[#a7b86a] disabled:opacity-40" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2"><strong className="text-white">Quero adaptar este pedido à minha dieta</strong><strong className="rounded-full bg-(--shop-orange)/15 px-2 py-1 text-(--shop-apricot)">{orderPersonalizationEnabled ? `+ ${orderPersonalizationPercent}%` : "Indisponível"}</strong></span>
                    <span className="mt-1 block leading-4 text-white/70">{orderPersonalizationEnabled ? `Adicional de ${orderPersonalizationPercent}% sobre o valor dos produtos (${money(orderPersonalizationExtra)}). O valor é exibido antes da confirmação.` : "A personalização pelo site está temporariamente desativada."}</span>
                    <span className="mt-1 block text-[11px] font-semibold text-(--shop-leaf)">Opcional — sem marcar, o pedido segue pelo preço normal.</span>
                  </span>
                </label>
                  </>}
                  {checkout && <>
                  <div className="mt-6 rounded-2xl border border-white/10 bg-white/[.025] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-black uppercase tracking-[.18em] text-(--shop-leaf)">Entrega</div>
                        <div className="mt-2 space-y-1.5 text-xs leading-5 text-white/80"><p>📍 Zona 1: R$ 5,00 • Zona 2: R$ 7,00</p><p>📍 Zona 3: R$ 10,00 • Zona 4: R$ 13,00</p><p>🕛 Pedidos até 00h: entrega no dia seguinte</p><p>🕚 Todos os dias, a partir das 11h</p><p>🛒 Pedido mínimo: R$ 50,00</p></div>
                      </div>
                      <Truck size={21} className="shrink-0 text-(--shop-leaf)" />
                    </div>
                    <>
                        <div className="mt-3 flex gap-2">
                          <input value={orderCep} onChange={(event) => handleOrderCepChange(event.target.value)} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" aria-label="CEP para calcular a entrega" className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-base sm:text-sm outline-none focus:border-(--shop-olive)" />
                          <button type="button" onClick={() => void calculateOrderDelivery()} disabled={orderDeliveryStatus === "loading"} aria-busy={orderDeliveryStatus === "loading"} className="shrink-0 rounded-full bg-(--shop-leaf) px-4 py-3 text-xs font-black text-black disabled:opacity-50">
                            {orderDeliveryStatus === "loading" ? "Calculando…" : "Calcular"}
                          </button>
                        </div>
                        {orderDelivery && <div className="mt-3 text-base sm:text-sm text-white/75">{orderDelivery.neighborhood} • {orderDelivery.zone} • <strong className="text-(--shop-apricot)">{orderFreightLabel}</strong></div>}
                        {!orderDeliveryReady && orderDelivery && <div className="mt-2 text-xs text-(--shop-apricot)">Informe o número do endereço para finalizar. Rua, bairro, cidade e UF foram preenchidos pelo CEP.</div>}
                        {orderDeliveryStatus === "error" && <div className="mt-3 text-xs text-(--shop-apricot)">CEP ou bairro não encontrado na área de entrega. Confira os dados ou fale com a Nutrifit.</div>}
                        {orderFreeDelivery && <div className="mt-3 text-base sm:text-sm font-black text-(--shop-leaf)">🚚 Frete grátis aplicado automaticamente após consultar o CEP.</div>}
                      </>
                  </div>


                  <div className="mt-6 grid gap-3" id="cart-customer-details">
                    <div className="text-xs font-black uppercase tracking-[.18em] text-(--shop-leaf)">Seus dados</div>
                    <label className="text-xs font-bold text-white/55">Nome
                      <input value={customerName} onChange={(event) => { setCustomerName(event.target.value); setCustomerNameError(""); }} onBlur={() => { if (!customerName.trim()) setCustomerNameError("Informe seu nome."); }} autoComplete="name" aria-label="Nome para o pedido" placeholder="Seu nome completo" aria-invalid={Boolean(customerNameError)} className="mt-1.5 w-full rounded-2xl border border-white/10 bg-(--shop-panel) px-4 py-3.5 text-base text-white placeholder:text-[#bfc3b8] sm:text-sm font-semibold outline-none focus:border-(--shop-olive)" />
                      {customerNameError && <span role="alert" className="mt-1 block text-xs text-(--shop-apricot)">{customerNameError}</span>}
                    </label>
                    <label className="text-xs font-bold text-white/55">WhatsApp
                      <input value={customerPhone} onChange={(event) => { setCustomerPhone(formatPhoneInput(event.target.value)); setCustomerPhoneError(""); }} onBlur={() => { if (customerPhone.replace(/\D/g, "").length < 10) setCustomerPhoneError("Informe um WhatsApp válido com DDD."); }} inputMode="tel" autoComplete="tel" aria-label="WhatsApp para o pedido" placeholder="(32) 99999-9999" aria-invalid={Boolean(customerPhoneError)} className="mt-1.5 w-full rounded-2xl border border-white/10 bg-(--shop-panel) px-4 py-3.5 text-base text-white placeholder:text-[#bfc3b8] sm:text-sm font-semibold outline-none focus:border-(--shop-olive)" />
                      {customerPhoneError && <span role="alert" className="mt-1 block text-xs text-(--shop-apricot)">{customerPhoneError}</span>}
                    </label>
                  </div>


                                          {orderDelivery && (
                          <div className="mt-4 rounded-2xl border border-(--shop-olive)/25 bg-(--shop-olive)/[.04] p-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="text-xs font-black uppercase tracking-[.16em] text-(--shop-leaf)">Endereço identificado pelo CEP</div>
                              <button type="button" onClick={() => setAddressEditing(value => !value)} className="text-xs font-black text-(--shop-leaf) underline underline-offset-4">{addressEditing ? "Concluir" : "Editar"}</button>
                            </div>
                            {!addressEditing ? <p className="mt-2 text-sm leading-6 text-white/85">{orderStreet || "Rua não informada"} • {orderNeighborhood} • {orderCity}/{orderState}</p> : <div className="mt-3 grid gap-3 sm:grid-cols-2">
                              <label className="text-xs font-bold text-white/75">Rua / avenida<input value={orderStreet} onChange={e => setOrderStreet(e.target.value)} autoComplete="street-address" className="mt-1 w-full rounded-xl border border-white/10 bg-(--shop-panel) px-3 py-3 text-base text-white outline-none focus:border-(--shop-olive)" /></label>
                              <label className="text-xs font-bold text-white/75">Bairro<input value={orderNeighborhood} onChange={e => setOrderNeighborhood(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-(--shop-panel) px-3 py-3 text-base text-white outline-none focus:border-(--shop-olive)" /></label>
                              <label className="text-xs font-bold text-white/75">Cidade<input value={orderCity} onChange={e => setOrderCity(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-(--shop-panel) px-3 py-3 text-base text-white outline-none focus:border-(--shop-olive)" /></label>
                              <label className="text-xs font-bold text-white/75">UF<input value={orderState} onChange={e => setOrderState(e.target.value.toUpperCase().slice(0,2))} maxLength={2} className="mt-1 w-full rounded-xl border border-white/10 bg-(--shop-panel) px-3 py-3 text-base text-white outline-none focus:border-(--shop-olive)" /></label>
                            </div>}
                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                              <label className="text-xs font-bold text-white/75">Número <span className="text-(--shop-apricot)">obrigatório</span><input value={orderNumber} onChange={e => setOrderNumber(e.target.value)} required placeholder="Nº da casa/prédio" className="mt-1 w-full rounded-xl border border-white/10 bg-(--shop-panel) px-3 py-3 text-base text-white placeholder:text-[#bfc3b8] outline-none focus:border-(--shop-olive)" /></label>
                              <label className="text-xs font-bold text-white/75">Complemento (opcional)<input value={orderComplement} onChange={e => setOrderComplement(e.target.value)} placeholder="Apto, bloco, casa..." className="mt-1 w-full rounded-xl border border-white/10 bg-(--shop-panel) px-3 py-3 text-base text-white placeholder:text-[#bfc3b8] outline-none focus:border-(--shop-olive)" /></label>
                              <label className="text-xs font-bold text-white/75 sm:col-span-2">Ponto de referência (opcional)<input value={orderReference} onChange={e => setOrderReference(e.target.value)} placeholder="Próximo a..." className="mt-1 w-full rounded-xl border border-white/10 bg-(--shop-panel) px-3 py-3 text-base text-white placeholder:text-[#bfc3b8] outline-none focus:border-(--shop-olive)" /></label>
                            </div>
                          </div>
                        )}

<div className="mt-4 rounded-2xl border border-white/10 bg-white/[.025] p-4">
                    <button type="button" onClick={() => setCouponExpanded((value) => !value)} aria-expanded={couponExpanded} className="inline-flex items-center gap-2 text-sm font-bold text-white/85"><ChevronDown size={16} className={couponExpanded ? "rotate-180 transition" : "transition"} /> Tenho um cupom</button>
                    {couponExpanded && <>
                    <div className="mt-2 text-xs text-white/80">Digite um cupom criado pela Nutrifit. O sistema verifica validade e pedido mínimo.</div>
                    <div className="mt-3 flex gap-2">
                      <input value={couponCode} onChange={event => { setCouponCode(event.target.value.toUpperCase()); if (couponStatus !== "idle") { setCouponStatus("idle"); setCouponMessage(""); } }} disabled={Boolean(appliedCoupon)} placeholder="Ex.: NUTRI10" aria-label="Código do cupom de desconto" className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-base sm:text-sm font-bold outline-none focus:border-(--shop-olive) disabled:opacity-60" />
                      {appliedCoupon ? (
                        <button type="button" onClick={removeCoupon} className="shrink-0 rounded-full border border-white/10 px-4 py-3 text-xs font-black">Remover</button>
                      ) : (
                        <button type="button" onClick={() => void applyCoupon()} disabled={couponStatus === "loading" || !couponCode.trim()} className="shrink-0 rounded-full bg-(--shop-leaf) px-4 py-3 text-xs font-black text-black transition enabled:bg-(--shop-leaf) enabled:text-black disabled:opacity-35">{couponStatus === "loading" ? "Validando…" : "Aplicar"}</button>
                      )}
                    </div>
                    {couponMessage && <div className={"mt-2 text-xs font-bold " + (couponStatus === "error" ? "text-(--shop-apricot)" : "text-(--shop-leaf)")}>{couponMessage}</div>}
                    {appliedCoupon && couponDiscount > 0 && <div className="mt-2 text-xs font-black text-(--shop-leaf)">Desconto aplicado: -{money(couponDiscount)}</div>}
                    {appliedCoupon && couponDiscount === 0 && <div className="mt-2 text-xs font-bold text-(--shop-apricot)">O pedido ficou abaixo do mínimo deste cupom. Aumente o pedido ou remova o cupom.</div>}
                    </>}
                  </div>

                  <label className="mt-4 block text-xs font-bold text-white/55">Observações do pedido
                    <textarea value={orderNotes} onChange={(event) => setOrderNotes(event.target.value)} rows={3} placeholder="Ex.: preferência de entrega ou observação para o pedido" aria-label="Observações do pedido" className="mt-1.5 w-full resize-none rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-base sm:text-sm outline-none focus:border-(--shop-olive)" />
                  </label>
                <button type="button" onClick={() => void shareVisualOrder()} disabled={!orderItems.length} className="mt-2 inline-flex min-h-9 items-center justify-center gap-2 rounded-full border border-white/15 px-3 py-2 text-xs font-semibold text-white/80 transition hover:border-white/30 disabled:opacity-30"><Share2 size={14} /> Compartilhar resumo visual</button>
                  </>}
                </>
              )}
            </div>

            {orderItems.length > 0 && (
              <div className="sticky bottom-0 z-10 border-t border-white/10 bg-(--shop-base)/[.98] px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] shadow-[0_-12px_35px_rgba(0,0,0,.35)] backdrop-blur sm:px-7 sm:pt-5 sm:pb-7">
                <div className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[.035] px-3 py-2 text-xs">
                  <span className="text-white/55">{orderDiscount > 0 ? (couponDiscount > 0 ? "Cupom aplicado" : "Desconto Nutrifit") : "Descontos"}</span>
                  <strong className={orderDiscount > 0 ? "text-(--shop-leaf)" : "text-white/65"}>{orderDiscount > 0 ? "-" + money(orderDiscount) : appliedCoupon ? "Verifique o mínimo do cupom" : "Nenhum desconto aplicado"}</strong>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                  <span className="text-white/45">Subtotal</span><strong className="text-right">{money(orderSubtotal)}</strong>
                  {isOrderPersonalized && <><span className="text-(--shop-leaf)">Personalização ({orderPersonalizationPercent}%)</span><strong className="text-right text-(--shop-leaf)">{money(orderPersonalizationExtra)}</strong></>}
                  <span className="text-white/70">Frete</span><strong className="text-right">{orderFreightLabel}</strong>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 border-t border-white/10 pt-2">
                  <span className="text-base font-black sm:text-lg">Total</span><strong className="text-2xl font-black text-(--shop-leaf) sm:text-3xl">{money(orderGrandTotal)}</strong>
                </div>
                
                {!checkout ? <button type="button" className="nf-buy mt-3" disabled={orderHasUnverifiedPrices || orderSubtotal < MIN_ORDER_VALUE} onClick={e=>{
                  commerce("begin_checkout",orderItems,orderGrandTotal);
                  setCheckout(true);
                  const dialog=e.currentTarget.closest("aside");
                  requestAnimationFrame(()=>dialog?.querySelector<HTMLInputElement>('input[autocomplete="postal-code"]')?.focus());
                }}>{orderSubtotal<MIN_ORDER_VALUE ? "Faltam "+money(MIN_ORDER_VALUE-orderSubtotal)+" para o mínimo" : "Continuar para entrega"}</button> : <>
                <button type="button" onClick={sendFullOrder} disabled={preview || !canFinalizeOrder || fullOrderSubmitting} aria-busy={fullOrderSubmitting} aria-label="Finalizar pedido no WhatsApp" className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-(--shop-leaf) px-5 py-3 font-black text-black transition disabled:cursor-not-allowed disabled:opacity-30 sm:mt-3 sm:min-h-14 sm:py-4">
                  {preview ? "Prévia • envio desativado" : fullOrderSubmitting ? <><Loader2 size={18} className="animate-spin" /> Enviando pedido...</> : <>Finalizar no WhatsApp <ArrowRight size={18} /></>}
                </button>
                </>}
                {orderHasUnverifiedPrices && <div role="alert" className="mt-3 rounded-xl border border-(--shop-orange)/30 bg-(--shop-orange)/10 p-3 text-center text-xs leading-5 text-(--shop-apricot)">Um ou mais itens do carrinho não têm preço confirmado no catálogo atual. Atualize o cardápio ou remova e adicione novamente o item antes de finalizar.</div>}
                {orderCaptureError && <div role="alert" className="mt-3 rounded-xl border border-(--shop-orange)/30 bg-(--shop-orange)/10 p-3 text-center text-xs leading-5 text-(--shop-apricot)">Não foi possível confirmar o registro do pedido. Seu carrinho foi mantido. Tente novamente ou fale com a equipe antes de pagar.</div>}
                {checkout && !orderCustomerReady && <button type="button" onClick={()=>document.getElementById("cart-customer-details")?.scrollIntoView({behavior:"smooth",block:"center"})} className="mt-2 w-full text-center text-xs font-bold text-(--shop-apricot) underline underline-offset-4">Preencha nome e WhatsApp para finalizar</button>}
                {checkout && orderCustomerReady && !orderDeliveryReady && <div className="mt-2 text-center text-xs text-(--shop-apricot)">Calcule a entrega pelo CEP para continuar.</div>}
              </div>
            )}
          </aside>
        </div>
      )}

      {searchOpen && (
        <div className="fixed inset-0 z-[110]">
          <button type="button" aria-label="Fechar busca" onClick={() => setSearchOpen(false)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
          <section role="dialog" aria-modal="true" aria-label="Buscar produtos" className="absolute left-1/2 top-16 w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 overflow-hidden rounded-3xl border border-white/10 bg-(--shop-panel) shadow-2xl">
            <div className="flex items-center gap-3 border-b border-white/10 p-4 sm:p-5">
              <Search size={21} className="shrink-0 text-(--shop-leaf)" />
              <input autoFocus value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Busque por prato ou suco..." aria-label="Buscar produtos" autoComplete="off" className="min-w-0 flex-1 bg-transparent text-base font-bold outline-none placeholder:text-white/30" />
              <button type="button" onClick={() => setSearchOpen(false)} aria-label="Fechar busca" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/5"><X size={18} /></button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-3 sm:p-4">
              {searchTerm.trim() && !searchResults.length && <div className="p-6 text-center text-sm text-white/45">Nenhum produto encontrado.</div>}
              {!searchTerm.trim() && <div id="search-title" className="p-6 text-center text-sm text-white/40">Digite o nome de uma marmita, salada ou suco.</div>}
              <div className="grid gap-2">
                {searchResults.map((product) => (
                  <button key={product.name} type="button" onClick={() => openSearchResult(product)} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[.025] p-4 text-left hover:border-(--shop-olive)/40">
                    <span className="min-w-0">
                      <span className="block break-words font-black">{product.name}</span>
                      <span className="mt-1 block text-xs text-white/40">{product.line} • {product.weight} • {product.price}</span>
                    </span>
                    <ArrowRight size={18} className="shrink-0 text-(--shop-leaf)" />
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {leadPromptOpen && !profileOpen && (
        <div className="fixed inset-0 z-[115]">
          <button type="button" aria-label="Fechar benefício" onClick={dismissLeadPrompt} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
          <section role="dialog" aria-modal="true" aria-labelledby="lead-title" className="absolute left-1/2 top-1/2 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-(--shop-orange)/25 bg-(--shop-panel) shadow-2xl">
            <div className="p-6 sm:p-7">
              <button type="button" onClick={dismissLeadPrompt} aria-label="Fechar" className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/5 text-white/60"><X size={17} /></button>
              <div className="text-[10px] font-black uppercase tracking-[.2em] text-(--shop-apricot)">Clube Nutrifit</div>
              <h2 id="lead-title" className="mt-2 text-2xl font-black leading-tight">Ganhe R$ 10 de desconto na sua primeira compra! 💚</h2>
              <p className="mt-2 text-sm leading-6 text-white/65">O benefício funciona assim:</p>
              <ul className="mt-3 space-y-2 text-sm leading-5 text-white/60">
                <li>• Válido para quem se cadastra como novo membro do Clube Nutrifit.</li>
                <li>• R$ 10 de desconto na primeira compra, uma única vez.</li>
                <li>• Pedido mínimo de R$ 50,00 em produtos; o frete é calculado e cobrado à parte.</li>
                <li>• Cadastre-se com WhatsApp ou e-mail e use o mesmo contato no Clube; o desconto é conferido no servidor e aplicado automaticamente na finalização.</li>
              </ul>
              <button type="button" onClick={() => { setLeadPromptOpen(false); openProfile(); }} className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-(--shop-leaf) px-5 py-3.5 font-black text-black">🎁 Quero meus R$ 10 de desconto <ArrowRight size={17} /></button>
              <button type="button" onClick={dismissLeadPrompt} className="mt-2 w-full py-2 text-xs font-bold text-white/35">Agora não</button>
            </div>
          </section>
        </div>
      )}

      {profileOpen && (
        <div className="fixed inset-0 z-[120]">
          <button type="button" aria-label="Fechar minha conta" onClick={() => setProfileOpen(false)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
          <section role="dialog" aria-modal="true" aria-labelledby="profile-title" className="absolute left-1/2 top-1/2 w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-white/10 bg-(--shop-panel) shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 p-5">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[.2em] text-(--shop-leaf)">Clube Nutrifit</div>
                <h2 id="profile-title" className="mt-1 text-2xl font-black">Minha conta</h2>
              </div>
              <button type="button" onClick={() => setProfileOpen(false)} aria-label="Fechar minha conta" className="grid h-10 w-10 place-items-center rounded-full bg-white/5"><X size={18} /></button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto p-5 sm:p-6">
              <p className="text-sm leading-6 text-white/60">Informe seu nome e escolha apenas um contato: WhatsApp ou e-mail. Ele será usado para reconhecer seu cadastro e aplicar o desconto de R$ 10 na primeira compra elegível.</p>
              <div className="mt-5 grid gap-3">
                <label className="text-xs font-bold text-white/55">Nome completo
                  <input value={profileName} onChange={(event) => setProfileName(event.target.value)} autoComplete="name" aria-label="Nome do cliente" className="mt-1.5 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm outline-none focus:border-(--shop-olive)" />
                </label>
                <div>
                  <div className="mb-2 text-xs font-bold text-white/55">Como prefere se identificar?</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" aria-pressed={profileContactMethod === "whatsapp"} onClick={() => { setProfileContactMethod("whatsapp"); setProfileStatus("idle"); }} className={`min-h-11 rounded-xl border px-3 text-sm font-bold transition ${profileContactMethod === "whatsapp" ? "border-(--shop-olive) bg-(--shop-olive)/15 text-(--shop-leaf)" : "border-white/10 bg-white/5 text-white/60"}`}>WhatsApp</button>
                    <button type="button" aria-pressed={profileContactMethod === "email"} onClick={() => { setProfileContactMethod("email"); setProfileStatus("idle"); }} className={`min-h-11 rounded-xl border px-3 text-sm font-bold transition ${profileContactMethod === "email" ? "border-(--shop-olive) bg-(--shop-olive)/15 text-(--shop-leaf)" : "border-white/10 bg-white/5 text-white/60"}`}>E-mail</button>
                  </div>
                </div>
                {profileContactMethod === "whatsapp" ? (
                  <label className="text-xs font-bold text-white/55">WhatsApp
                    <input value={profilePhone} onChange={(event) => setProfilePhone(event.target.value)} inputMode="tel" autoComplete="tel" aria-label="WhatsApp do cliente" placeholder="(32) 99999-9999" className="mt-1.5 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm outline-none focus:border-(--shop-olive)" />
                  </label>
                ) : (
                  <label className="text-xs font-bold text-white/55">E-mail
                    <input type="email" value={profileEmail} onChange={(event) => setProfileEmail(event.target.value)} autoComplete="email" inputMode="email" aria-label="E-mail do cliente" placeholder="voce@exemplo.com" className="mt-1.5 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm outline-none focus:border-(--shop-olive)" />
                  </label>
                )}
              </div>

              {profileStatus === "exists" && (
                <div className="mt-4 rounded-2xl border border-(--shop-orange)/30 bg-(--shop-panel) p-4 text-sm leading-6 text-white/70">
                  {profileContactMethod === "whatsapp" ? <>Este WhatsApp já possui cadastro. Para confirmar que o número é seu e consultar a elegibilidade, envie <strong className="text-white">CLUBE</strong> pelo WhatsApp oficial usando este mesmo número.<a href={whatsappOrder("CLUBE")} target="_blank" rel="noreferrer" className="mt-3 flex min-h-11 items-center justify-center rounded-full bg-(--shop-leaf) px-4 py-3 text-center font-black text-black">Continuar pelo WhatsApp</a></> : "Este e-mail já possui cadastro na Nutrifit. Use o e-mail cadastrado ao fazer seu pedido ou fale com a equipe para recuperar seu acesso."}
                </div>
              )}
              {profileStatus === "error" && <div className="mt-4 rounded-2xl border border-(--shop-orange)/30 bg-(--shop-panel) p-4 text-sm text-white/65">Não foi possível concluir o cadastro agora. Tente novamente.</div>}
              {profileStatus === "success" && <div className="mt-4 rounded-2xl border border-(--shop-olive)/30 bg-(--shop-olive)/10 p-4 text-sm text-(--shop-leaf)">Cadastro concluído! Você tem R$ 10 de desconto na sua primeira compra.</div>}

              <button type="button" onClick={() => void saveProfile()} disabled={preview || profileStatus === "saving" || !profileName.trim() || (profileContactMethod === "whatsapp" ? profilePhone.replace(/\D/g, "").length < 10 : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileEmail.trim()))} aria-busy={profileStatus === "saving"} className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-(--shop-leaf) px-5 py-3.5 font-black text-black disabled:opacity-40">
                {preview ? "Prévia • cadastro desativado" : profileStatus === "saving" ? <><Loader2 size={17} className="animate-spin" /> Salvando...</> : "Salvar cadastro"}
              </button>
            </div>
          </section>
        </div>
      )}


      <section id="b2b" className="border-t border-white/10 bg-(--shop-panel)">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 py-8 sm:px-6 md:grid-cols-[1.05fr_.95fr] md:items-center md:px-8 md:py-12">
          <div>
            <p className="text-xs font-black uppercase tracking-[.22em] text-(--shop-apricot)">Nutrifit para empresas</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-black leading-tight sm:text-4xl md:text-5xl">Alimentação prática para sua equipe.</h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-white/65 sm:text-base">Leve marmitas e opções práticas para a rotina da sua empresa. Conte para a gente o tamanho da equipe e a frequência desejada para avaliarmos uma proposta personalizada.</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a href="/b2b" onClick={() => trackClick("b2b_proposal_click", "b2b_section")} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-(--shop-orange) px-6 py-3 text-sm font-black text-black transition hover:brightness-110">Solicitar proposta B2B <Building2 size={17} /></a>
              <a href="#como-pedir" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/15 px-6 py-3 text-sm font-bold text-white/85 transition hover:border-(--shop-olive)">Como funciona o pedido</a>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/[.035] p-3.5"><ChefHat className="text-(--shop-leaf)" size={23} /><h3 className="mt-3 font-black">Opções variadas</h3><p className="mt-2 text-sm leading-5 text-white/55">Consulte as linhas e os pratos disponíveis no cardápio.</p></div>
            <div className="rounded-2xl border border-white/10 bg-white/[.035] p-5"><ClipboardCheck className="text-(--shop-leaf)" size={23} /><h3 className="mt-3 font-black">Proposta sob consulta</h3><p className="mt-2 text-sm leading-5 text-white/55">Condições dependem de volume, frequência e logística.</p></div>
            <div className="rounded-xl border border-white/10 bg-white/[.035] p-3.5 sm:col-span-2"><MessageCircle className="text-(--shop-apricot)" size={23} /><h3 className="mt-3 font-black">Atendimento comercial direto</h3><p className="mt-2 text-sm leading-5 text-white/55">Fale pelo WhatsApp e informe nome da empresa, cidade, quantidade estimada de refeições e quando pretende começar.</p></div>
          </div>
        </div>
      </section>

      <section id="entrega" className="border-t border-white/10 bg-(--shop-base)">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 md:px-8">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-[.18em] text-(--shop-leaf)">Entrega e retirada</p>
            <p className="mt-1 text-sm text-white/75">Taxas cadastradas por região: Zona 1 R$ 5,00 • Zona 2 R$ 7,00 • Zona 3 R$ 10,00 • Zona 4 R$ 13,00. Frete grátis a partir de 20 itens.</p>
            <p className="mt-1 text-xs leading-5 text-white/50">Pedidos realizados até 00h: entrega no dia seguinte.</p>
            <p className="text-xs leading-5 text-white/50">Entregas todos os dias, a partir das 11h.</p>
            <p className="text-xs leading-5 text-white/50">Pedido mínimo: R$ 50,00 em produtos, sem incluir o frete.</p>
            <p className="mt-2 text-xs leading-5 text-white/65">Retirada: Rua Enéas Mascarenhas, nº 94/304 • Monte Castelo • Juiz de Fora/MG.</p>
          </div>
          <button type="button" onClick={() => setOrderOpen(true)} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-(--shop-olive)/40 px-4 py-2 text-xs font-black text-(--shop-leaf)">Calcular pelo CEP <ArrowRight size={14}/></button>
        </div>
      </section>

      <section id="preparo-conservacao" className="border-t border-white/10 bg-(--shop-base)">
        <div className="mx-auto max-w-7xl px-4 py-9 sm:px-6 md:px-8 md:py-14">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-(--shop-olive)/30 bg-(--shop-olive)/10 px-4 py-2 text-xs font-black uppercase tracking-[.16em] text-(--shop-leaf)">❄️ Guia Nutrifit • do freezer à mesa</span>
            <h2 className="mt-4 text-3xl font-black leading-tight sm:text-4xl">Sua rotina mais prática, <span className="text-(--shop-leaf)">do jeitinho certo! 🥗</span></h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-white/65 sm:text-base">Confira dicas para conservar e aquecer suas refeições. Consulte sempre as orientações da etiqueta da sua marmita e respeite a validade indicada.</p>
          </div>
          <div className="mt-7 grid gap-4 lg:grid-cols-2">
            <details className="group overflow-hidden rounded-3xl border border-white/10 bg-(--shop-panel)">
              <summary className="flex min-h-[88px] cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-7 [&::-webkit-details-marker]:hidden"><span className="flex min-w-0 items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-(--shop-olive)/15 text-2xl" aria-hidden="true">🔥</span><span><span className="block text-xs font-black uppercase tracking-[.16em] text-(--shop-leaf)">01 • Na hora de comer</span><span className="mt-1 block text-xl font-black sm:text-2xl">Modo de preparo 🍽️</span></span></span><ChevronDown size={22} className="shrink-0 text-(--shop-leaf) transition-transform duration-200 group-open:rotate-180"/></summary><div className="border-t border-white/10 px-5 pb-5 pt-4 sm:px-7 sm:pb-7">
              <p className="mt-4 text-sm leading-6 text-white/65">Retire a refeição do congelador e siga a orientação de descongelamento e aquecimento indicada na embalagem.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4"><img src="/images/microondas-realista.svg" alt="Forno de micro-ondas" className="h-10 w-12 object-contain" /><h4 className="mt-2 font-black">Micro-ondas</h4><p className="mt-1 text-xs leading-5 text-white/60">Use somente recipiente próprio para micro-ondas. Faça a abertura indicada na embalagem, se aplicável, e aqueça conforme as instruções do produto.</p></div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4"><span className="text-2xl" aria-hidden="true">♨️</span><h4 className="mt-2 font-black">Banho-maria</h4><p className="mt-1 text-xs leading-5 text-white/60">Transfira para recipiente adequado, se a embalagem não for própria para esse método, e aqueça até ficar bem quente por completo.</p></div>
              </div>
              <p className="mt-4 rounded-xl border border-(--shop-orange)/30 bg-(--shop-orange)/10 p-3 text-xs leading-5 text-(--shop-apricot)">⏱️ O tempo de aquecimento varia conforme o peso da marmita, o equipamento e a temperatura inicial. Siga o rótulo do seu produto.</p>
            </div></details>
            <details className="group overflow-hidden rounded-3xl border border-[#4b8dff]/20 bg-(--shop-panel)">
              <summary className="flex min-h-[88px] cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-7 [&::-webkit-details-marker]:hidden"><span className="flex min-w-0 items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#3978ed]/15 text-2xl" aria-hidden="true">🧊</span><span><span className="block text-xs font-black uppercase tracking-[.16em] text-[#8eb6ff]">02 • Para manter a qualidade</span><span className="mt-1 block text-xl font-black sm:text-2xl">Como armazenar ❄️</span></span></span><ChevronDown size={22} className="shrink-0 text-[#8eb6ff] transition-transform duration-200 group-open:rotate-180"/></summary><div className="border-t border-white/10 px-5 pb-5 pt-4 sm:px-7 sm:pb-7">
              <div className="mt-5 space-y-3">
                <div className="flex gap-3 rounded-2xl border border-white/10 bg-white/[.04] p-4"><span className="text-2xl" aria-hidden="true">🥶</span><div><h4 className="font-black">Mantenha congelada</h4><p className="mt-1 text-xs leading-5 text-white/65">Guarde no freezer assim que receber, mantendo a embalagem bem fechada e identificada.</p></div></div>
                <div className="flex gap-3 rounded-2xl border border-white/10 bg-white/[.04] p-4"><span className="text-2xl" aria-hidden="true">🏷️</span><div><h4 className="font-black">Confira a etiqueta</h4><p className="mt-1 text-xs leading-5 text-white/65">Observe a data de fabricação, a validade e as orientações específicas do seu pedido.</p></div></div>
                <div className="flex gap-3 rounded-2xl border border-white/10 bg-white/[.04] p-4"><span className="text-2xl" aria-hidden="true">🚫</span><div><h4 className="font-black">Não recongele</h4><p className="mt-1 text-xs leading-5 text-white/65">Depois de descongelar, não volte a congelar a refeição.</p></div></div>
              </div>
              <p className="mt-4 rounded-xl border border-(--shop-orange)/30 bg-(--shop-orange)/10 p-3 text-xs leading-5 text-(--shop-apricot)">⚠️ Evite deixar a marmita por tempo prolongado em temperatura ambiente. Em caso de dúvida, fale com a Nutrifit antes de consumir.</p>
            </div></details>
          </div>
          <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-2xl border border-(--shop-olive)/25 bg-(--shop-olive)/[.07] p-4 text-center sm:flex-row sm:px-6 sm:text-left"><p className="text-sm font-semibold text-white/80">💚 Nutrifit: praticidade para sua rotina, cuidado em cada refeição!</p><a href={whatsappOrder("Olá, Nutrifit! Tenho uma dúvida sobre o preparo ou a conservação das marmitas.")} onClick={() => trackClick("storage_guide_whatsapp", "preparo_conservacao")} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-(--shop-leaf) px-5 py-3 text-xs font-black text-black transition hover:brightness-110">Falar com a equipe <MessageCircle size={16}/></a></div>
        </div>
      </section>

      <section id="faq" className="border-t border-white/10 bg-(--shop-panel)">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 md:px-8 md:py-10">
          <p className="text-[11px] font-black uppercase tracking-[.18em] text-(--shop-apricot) sm:text-xs sm:tracking-[.22em]">Dúvidas frequentes</p><h2 className="mt-2 max-w-full break-words text-2xl font-black leading-tight sm:text-4xl">Antes de fazer seu pedido</h2>
          <div className="mt-5 divide-y divide-white/10 rounded-xl border border-white/10 bg-black/20 px-4 sm:px-5">
            <details className="group py-3.5"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold">Onde encontro as informações nutricionais? <ChevronDown size={18} className="shrink-0 text-(--shop-leaf) transition group-open:rotate-180" /></summary><p className="mt-2 text-xs leading-5 text-white/60">Abra o prato para consultar a ficha nutricional quando disponível. Os valores apresentados são referências da Nutrifit por porção e podem variar conforme ingredientes e preparo.</p></details>
            <details className="group py-3.5"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold">Quero pedir para uma empresa. Como funciona? <ChevronDown size={18} className="shrink-0 text-(--shop-leaf) transition group-open:rotate-180" /></summary><p className="mt-2 text-xs leading-5 text-white/60">Acesse a seção Nutrifit para empresas e solicite uma proposta pelo WhatsApp. Informe quantidade estimada, frequência e local de entrega para avaliação comercial.</p></details>
            <details className="group py-3.5"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold">Preciso de ajuda com meu pedido. Com quem falo? <ChevronDown size={18} className="shrink-0 text-(--shop-leaf) transition group-open:rotate-180" /></summary><p className="mt-2 text-xs leading-5 text-white/60">Use o botão de WhatsApp no site e envie os detalhes do pedido para a equipe poder orientar você.</p></details>
          </div>
        </div>
      </section>

      {!orderOpen && orderCount>0 && !searchOpen && (
        <div className="fixed inset-x-0 bottom-16 z-[91] border-t border-(--shop-olive)/40 bg-(--shop-base)/95 px-3 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:inset-x-auto sm:left-6 sm:bottom-6 sm:rounded-2xl sm:border sm:p-2">
          <button type="button" onClick={()=>{setOrderOpen(true);setContactMenuOpen(false);trackClick("cart_open","growth_cart_bar");}} data-nf-cart-target className="mx-auto flex min-h-11 w-full max-w-lg items-center justify-between gap-3 rounded-xl bg-[#FA5A0D] px-3 py-1.5 text-left text-black sm:min-w-[280px]"><ShoppingBag key={cartFeedback} className={cartFeedback?"nf-cart-pulse":""} size={22}/><span className="flex-1"><span className="block text-xs font-bold">{orderCount} {orderCount===1?"item":"itens"} no carrinho</span><strong className="block text-lg">{orderHasUnverifiedPrices?"Conferir valores":money(orderSubtotal)}</strong></span><span className="text-sm font-black">Ver carrinho <ArrowRight size={16} className="inline"/></span></button>
        </div>
      )}
      {!orderOpen && (
        <div className={`nf-help fixed right-4 z-[90] flex flex-col items-end sm:bottom-6 sm:right-6 ${orderCount>0?"bottom-24":"bottom-5"}`}>
          {contactMenuOpen && (
            <div className="mb-3 w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/15 bg-(--shop-panel)/[.98] p-2.5 shadow-[0_16px_48px_rgba(0,0,0,.6)] backdrop-blur-xl" role="dialog" aria-label="Opções de atendimento">
              <div className="flex items-center justify-between px-2 pb-2.5 pt-1">
                <div>
                  <p className="text-sm font-black text-white">Como podemos ajudar?</p>
                  <p className="mt-0.5 text-[11px] text-white/55">Escolha seu canal de atendimento.</p>
                </div>
                <button type="button" onClick={() => setContactMenuOpen(false)} aria-label="Fechar opções de atendimento" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white">
                  <X size={17} />
                </button>
              </div>
              <a
                href={whatsappOrder("Olá, Nutrifit! Gostaria de falar com a equipe.")}
                target="_blank"
                rel="noreferrer"
                onClick={() => { trackClick("whatsapp_contact_opened", "floating_menu"); setContactMenuOpen(false); }}
                className="flex min-h-[58px] items-center gap-3 rounded-xl bg-(--shop-olive) px-3.5 py-3 text-white transition hover:brightness-105"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/10"><MessageCircle size={22} strokeWidth={2.5} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-black">WhatsApp</span>
                  <span className="mt-0.5 block text-[11px] font-semibold text-white/75">Fale diretamente com nossa equipe</span>
                </span>
                <ArrowRight size={17} />
              </a>
              <a
                href="/assistente"
                onClick={() => { trackClick("assistant_open", "floating_menu"); setContactMenuOpen(false); }}
                className="mt-2 flex min-h-[58px] items-center gap-3 rounded-xl border border-(--shop-orange)/35 bg-(--shop-orange)/10 px-3.5 py-3 text-white transition hover:bg-(--shop-orange)/15"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-(--shop-orange)/35 bg-black/35">
                  <img src="/images/nf-loja.svg" alt="" className="h-8 w-8 object-contain" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-black">Assistente Nutrifit</span>
                  <span className="mt-0.5 block text-[11px] font-semibold text-white/55">Tire dúvidas pelo atendimento virtual</span>
                </span>
                <ArrowRight size={17} className="text-(--shop-apricot)" />
              </a>
            </div>
          )}
          <button
            type="button"
            onClick={() => setContactMenuOpen((open) => !open)}
            aria-label={contactMenuOpen ? "Fechar opções de atendimento" : "Abrir opções de atendimento"}
            aria-expanded={contactMenuOpen}
            aria-haspopup="dialog"
            className="group hidden sm:inline-flex h-12 w-12 items-center justify-center gap-2.5 rounded-full border border-(--shop-olive)/65 bg-(--shop-base)/95 p-1 sm:h-auto sm:w-auto sm:min-h-14 sm:px-3.5 sm:py-2 text-white shadow-[0_10px_35px_rgba(0,0,0,.5)] backdrop-blur-md transition hover:border-(--shop-orange) hover:brightness-110 active:scale-[.98]"
          >
            <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-(--shop-orange)/70 bg-black">
              <img src="/images/nf-loja.svg" alt="" className="h-8 w-8 object-contain" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-black bg-(--shop-leaf)" aria-hidden="true" />
            </span>
            <span className="hidden pr-1 text-left leading-tight sm:block">
              <span className="block text-sm font-black">Fale com a Nutrifit</span>
              <span className="mt-0.5 block text-[10px] font-bold text-white/55">{contactMenuOpen ? "Escolha uma opção" : "WhatsApp ou assistente"}</span>
            </span>
            <span className="hidden sm:block">{contactMenuOpen ? <X size={18} className="text-(--shop-apricot)" /> : <MessageCircle size={19} className="text-(--shop-leaf)" />}</span>
          </button>
        </div>
      )}


      <CustomerReviews />
      <footer className="border-t border-white/10 bg-(--shop-panel) text-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:px-8 md:py-12">
          <section className="mb-7" aria-labelledby="nutrifit-categories-heading">
            <h2 id="nutrifit-categories-heading" className="mb-3 text-sm font-black uppercase tracking-[.16em] text-white/55">Explore nosso cardápio</h2>
            <div className="flex flex-wrap gap-2.5">
              <a href="#cardapio" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold text-white/80 transition hover:border-(--shop-olive)/60"><span aria-hidden="true" className="text-base">🍱</span> Fit 350 g</a>
              <a href="#performance" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold text-white/80 transition hover:border-(--shop-olive)/60"><span aria-hidden="true" className="text-base">🥘</span> Performance</a>
              <a href="#tradicional" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold text-white/80 transition hover:border-(--shop-olive)/60"><span aria-hidden="true" className="text-base">🍛</span> Tradicional</a>
              <a href="#saladas" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold text-white/80 transition hover:border-(--shop-olive)/60"><span aria-hidden="true" className="text-base">🥗</span> Saladas</a>
              <a href="#sucos" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold text-white/80 transition hover:border-(--shop-olive)/60"><span aria-hidden="true" className="text-base">🧃</span> Sucos</a>
              <a href="#sanduiches" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold text-white/80 transition hover:border-(--shop-olive)/60"><span aria-hidden="true" className="text-base">🥪</span> Sanduíches</a>
              <a href="#combos" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold text-white/80 transition hover:border-(--shop-olive)/60"><span aria-hidden="true" className="text-base">🍽️</span> Combos</a>
              <a href="#b2b" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold text-white/80 transition hover:border-(--shop-olive)/60"><span aria-hidden="true" className="text-base">🏢</span> Empresas</a>
            </div>
          </section>
          <div className="grid gap-7 md:grid-cols-[1.15fr_.85fr] md:gap-12">
            <div>
              <a href="#" className="inline-flex items-center gap-3" aria-label="Nutrifit - início">
                <img src="/images/nf-loja.svg" alt="" className="h-12 w-12 object-contain" />
                <span>
                  <span className="block text-2xl font-black tracking-tight">NUTRIFIT</span>
                  <span className="block text-[10px] font-semibold uppercase tracking-[.22em] text-white/45">Marmitas, saladas e sucos</span>
                </span>
              </a>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/65 sm:text-base">Marmitas fitness saudáveis e saborosas para facilitar sua rotina em Juiz de Fora e região.</p>
              <div className="mt-5 flex flex-wrap gap-3" aria-label="Redes sociais e contato">
                <a href={whatsapp} onClick={() => trackClick("whatsapp_click", "footer_social")} aria-label="WhatsApp Nutrifit" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[.07] text-white transition hover:bg-(--shop-leaf) hover:text-black"><svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.87 9.87 0 0 0-8.45 14.98L2.2 22l5.18-1.36A9.96 9.96 0 1 0 12.04 2Zm0 18.18a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3.08.81.82-3-.2-.31a8.18 8.18 0 1 1 6.94 3.82Zm4.5-6.13c-.25-.13-1.48-.73-1.71-.81-.23-.08-.4-.13-.57.13-.17.25-.65.81-.8.98-.15.17-.3.19-.55.06-.25-.13-1.06-.39-2.02-1.24-.75-.67-1.25-1.49-1.4-1.74-.15-.25-.02-.39.11-.52.11-.11.25-.3.38-.44.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.57-1.37-.78-1.88-.2-.49-.41-.42-.57-.43h-.49c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.44 1.03 2.61c.13.17 1.77 2.7 4.29 3.79.6.26 1.07.42 1.44.54.61.19 1.16.16 1.6.1.49-.07 1.48-.61 1.69-1.2.21-.59.21-1.1.15-1.2-.06-.1-.23-.17-.48-.3Z"/></svg></a>
                <a href={instagram} target="_blank" rel="noreferrer" onClick={() => trackClick("social_click", "footer_instagram")} aria-label="Instagram Nutrifit" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[.07] text-white transition hover:bg-(--shop-leaf) hover:text-black"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/></svg></a>
                <a href={pinterest} target="_blank" rel="noreferrer" onClick={() => trackClick("social_click", "footer_pinterest")} aria-label="Pinterest Nutrifit" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[.07] text-white transition hover:bg-(--shop-leaf) hover:text-black"><svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C5.37 0 0 5.37 0 12c0 4.93 2.98 9.16 7.24 10.99-.03-.84-.01-1.85.21-2.77L9 13.66s-.38-.76-.38-1.88c0-1.76 1.02-3.08 2.29-3.08 1.08 0 1.6.81 1.6 1.78 0 1.08-.69 2.69-1.05 4.18-.3 1.25.63 2.27 1.86 2.27 2.23 0 3.95-2.35 3.95-5.74 0-3-2.15-5.1-5.22-5.1-3.56 0-5.65 2.67-5.65 5.43 0 1.08.42 2.24.94 2.87.1.12.11.23.08.35l-.35 1.43c-.06.23-.18.28-.42.17-1.57-.73-2.55-3.02-2.55-4.86 0-3.96 2.88-7.59 8.3-7.59 4.36 0 7.75 3.11 7.75 7.27 0 4.34-2.74 7.83-6.54 7.83-1.28 0-2.48-.67-2.89-1.46l-.79 3.01c-.29 1.1-1.08 2.47-1.61 3.31A12 12 0 1 0 12 0Z"/></svg></a>
              </div>
            </div>
            <div className="divide-y divide-white/10 border-y border-white/10">
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-bold">Links rápidos <ChevronDown size={19} className="text-white/55 transition group-open:rotate-180"/></summary>
                <nav className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm text-white/65">
                  <a href="#cardapio" className="hover:text-white">Fit 350 g</a><a href="#performance" className="hover:text-white">Performance</a>
                  <a href="#saladas" className="hover:text-white">Saladas</a><a href="#tradicional" className="hover:text-white">Tradicional</a>
                  <a href="#sucos" className="hover:text-white">Sucos</a><a href="#combos" className="hover:text-white">Combos</a>
                  <a href="#como-pedir" className="hover:text-white">Como pedir</a><a href="#entrega" className="hover:text-white">Entrega</a>
                  <a href="#faq" className="hover:text-white">Dúvidas frequentes</a><a href="#b2b" className="hover:text-white">Para empresas</a>
                </nav>
              </details>
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-bold">Contato <ChevronDown size={19} className="text-white/55 transition group-open:rotate-180"/></summary>
                <div className="mt-3 space-y-2 text-sm text-white/65"><a className="block hover:text-white" href={whatsapp}>WhatsApp: (32) 99803-0038</a><a className="block hover:text-white" href={instagram} target="_blank" rel="noreferrer">@nutrifit_jf no Instagram</a><span className="block">Juiz de Fora/MG</span></div>
              </details>
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-bold">Segurança e informações <ChevronDown size={19} className="text-white/55 transition group-open:rotate-180"/></summary>
                <div className="mt-3 space-y-2 text-sm text-white/65"><a className="block hover:text-white" href="/privacidade">Política de Privacidade</a><a className="block hover:text-white" href="/privacidade">Tratamento de dados e privacidade</a><span className="block">CNPJ: 64.776.469/0001-08</span></div>
              </details>
            </div>
          </div>
          <section className="mt-5 border-t border-white/10 pt-4" aria-labelledby="nutrifit-payment-heading"><div className="max-w-md sm:max-w-lg"><div className="flex items-center gap-3"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="#86a51d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 10h20"/></svg><h2 id="nutrifit-payment-heading" className="text-lg font-black sm:text-xl">Formas de pagamento</h2></div><div className="mt-3"><div className="mb-2 flex items-center gap-2"><h3 className="shrink-0 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#a4c64a]">Pagamento</h3><div aria-hidden="true" className="h-px flex-1 bg-[#86a51d]/65"/></div><div className="grid grid-cols-4 gap-2 sm:gap-3"><div className="flex aspect-[1.72/1] min-w-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-[#fafafa] p-1.5 shadow-sm sm:p-2 [&>svg]:h-auto [&>svg]:max-h-9 [&>svg]:w-full" aria-label="Pix"><svg viewBox="0 0 64 24" width="64" height="24" role="img" aria-label="Pix"><g fill="none" stroke="#32BCAD" strokeWidth="2.2"><path d="M9 1 16 8 9 15 2 8Z" transform="translate(0 3)"/><path d="M9 8 16 15 9 22 2 15Z" transform="translate(0 -3)"/></g><text x="22" y="17" fontSize="15" fontWeight="700" fill="#263238">Pix</text></svg></div>
<div className="flex aspect-[1.72/1] min-w-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-[#fafafa] p-1.5 shadow-sm sm:p-2 [&>svg]:h-auto [&>svg]:max-h-9 [&>svg]:w-full" aria-label="Visa"><svg viewBox="0 0 70 30" width="70" height="30" role="img" aria-label="Visa"><text x="4" y="23" fontSize="25" fontWeight="900" fontStyle="italic" fill="#1A1F71">VISA</text></svg></div>
<div className="flex aspect-[1.72/1] min-w-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-[#fafafa] p-1.5 shadow-sm sm:p-2 [&>svg]:h-auto [&>svg]:max-h-9 [&>svg]:w-full" aria-label="Mastercard"><svg viewBox="0 0 70 30" width="70" height="30" role="img" aria-label="Mastercard"><circle cx="29" cy="13" r="11" fill="#EB001B"/><circle cx="43" cy="13" r="11" fill="#F79E1B"/><path d="M36 4a11 11 0 0 1 0 18 11 11 0 0 1 0-18" fill="#FF5F00"/><text x="17" y="29" fontSize="6.5" fontWeight="700" fill="#222">mastercard</text></svg></div>
<div className="flex aspect-[1.72/1] min-w-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-[#fafafa] p-1.5 shadow-sm sm:p-2 [&>svg]:h-auto [&>svg]:max-h-9 [&>svg]:w-full" aria-label="Elo"><svg viewBox="0 0 70 30" width="70" height="30" role="img" aria-label="Elo"><text x="5" y="22" fontSize="23" fontWeight="900" fontStyle="italic" fill="#111">elo</text><circle cx="51" cy="7" r="3" fill="#F5C400"/><circle cx="57" cy="14" r="3" fill="#00A4E0"/><circle cx="50" cy="21" r="3" fill="#E53238"/></svg></div></div></div><div className="mt-3"><div className="mb-2 flex items-center gap-2"><h3 className="shrink-0 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#a4c64a]">Benefícios</h3><div aria-hidden="true" className="h-px flex-1 bg-[#86a51d]/65"/></div><div className="grid grid-cols-4 gap-2 sm:gap-3"><div className="flex aspect-[1.72/1] min-w-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-[#fafafa] p-1.5 shadow-sm sm:p-2 [&>svg]:h-auto [&>svg]:max-h-9 [&>svg]:w-full" aria-label="Alelo"><span className="rounded-[45%] bg-[#006b54] px-2 py-1 text-sm font-black text-white">alelo</span></div>
<div className="flex aspect-[1.72/1] min-w-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-[#fafafa] p-1.5 shadow-sm sm:p-2 [&>svg]:h-auto [&>svg]:max-h-9 [&>svg]:w-full" aria-label="Ticket"><span className="rounded-full bg-[#dc1523] px-2 py-2 text-xs font-black text-white">Ticket</span></div>
<div className="flex aspect-[1.72/1] min-w-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-[#fafafa] p-1.5 shadow-sm sm:p-2 [&>svg]:h-auto [&>svg]:max-h-9 [&>svg]:w-full" aria-label="Pluxee"><span className="text-sm font-black tracking-tight text-[#32116b]">pluxee</span></div>
<div className="flex aspect-[1.72/1] min-w-0 items-center justify-center overflow-hidden rounded-lg border border-black/5 bg-[#fafafa] p-1.5 shadow-sm sm:p-2 [&>svg]:h-auto [&>svg]:max-h-9 [&>svg]:w-full" aria-label="Sodexo"><span className="text-sm font-black italic text-[#17358c]">sodexo</span></div></div></div><p className="mt-3 text-xs leading-5 text-white/75">Aceitamos Pix, cartões de crédito e débito e benefícios, conforme a modalidade habilitada. Em caso de dúvida, <a href={whatsapp} onClick={()=>trackClick("whatsapp_click","footer_payment")} className="font-bold text-[#f47b0b] hover:underline">fale com nossa equipe.</a></p></div></section>
          <div className="mt-7 border-t border-white/10 pt-5 text-center text-xs leading-6 text-white/55">
            <p>© {new Date().getFullYear()} Nutrifit. Todos os direitos reservados.</p>
            <p className="font-semibold text-white/75">CNPJ: 64.776.469/0001-08</p>
            <p>Juiz de Fora/MG</p>
            <div className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2"><a href="/privacidade" className="hover:text-white">Política de Privacidade</a><a href="/termos" className="hover:text-white">Termos de Uso</a><a href="/exclusao-de-dados" className="hover:text-white">Exclusão de Dados</a></div>
            <p className="mt-3">Escolha sua linha • monte seu pedido • receba com praticidade.</p>
          </div>
        </div>
      </footer>
    </main>
  );
}