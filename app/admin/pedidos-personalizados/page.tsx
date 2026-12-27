"use client";
import { orderPackagingAndCosts } from "../packaging-plan";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Save, Trash2, RefreshCw, Printer, ClipboardList } from "lucide-react";

const PAGE_SIZE = 50;
const URL=process.env.NEXT_PUBLIC_SUPABASE_URL||"https://xdllpyqrbofszvallzxf.supabase.co";
const KEY=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||"sb_publishable_txHW3n6PyIFEw7P4uLzETA_A4wSJHSJ";
type OrderItem={name:string;line:string;weight:string;quantity:number;raw:any};
type Order={id:string;order_code:string;customer_name:string|null;created_at:string;status:string;items:any};
type InventoryItem={id:string;name:string;unit:string;category:string;active:boolean};
type Recipe={id:string;name:string;product_name:string|null;yield_unit:string;active:boolean};
type ComponentDraft={key:string;source:"item"|"recipe"|"manual";source_id:string;name:string;quantity:string;unit:string;notes:string};
type MealDraft={lineId:string|null;displayName:string;quantity:string;mealPeriod:string;validationStatus:"pendente"|"validada"|"bloqueada";components:ComponentDraft[];notes:string;orderItem:OrderItem};

async function api(path:string,token:string,init:RequestInit={}){
 const headers:Record<string,string>={apikey:KEY,"Content-Type":"application/json",Authorization:"Bearer "+token,...((init.headers as Record<string,string>)||{})};
 const response=await fetch(URL+"/rest/v1/"+path,{...init,headers});const body=await response.text();
 if(!response.ok){let message=body;try{const parsed=JSON.parse(body);message=parsed.message||parsed.details||parsed.hint||body}catch{}throw new Error(message||"Falha ao acessar o banco.")}
 return body?JSON.parse(body):null;
}
const newKey=()=>typeof crypto!=="undefined"&&"randomUUID" in crypto?crypto.randomUUID():String(Date.now())+Math.random();
const blankComponent=():ComponentDraft=>({key:newKey(),source:"manual",source_id:"",name:"",quantity:"",unit:"g",notes:""});
const normalize=(v:string)=>v.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
function parseOrderItems(value:any):OrderItem[]{
 let data=value;if(typeof data==="string"){try{data=JSON.parse(data)}catch{return []}}
 if(data&&!Array.isArray(data)&&Array.isArray(data.items))data=data.items;if(!Array.isArray(data))return [];
 return data.flatMap((x:any)=>!x||typeof x!=="object"?[]:[{name:String(x.name||x.product_name||x.title||"Item sem nome"),line:String(x.line||x.category||""),weight:String(x.weight||x.size||""),quantity:Math.max(1,Number(x.quantity)||1),raw:x}]);
}
function seedFabrício(item:OrderItem):ComponentDraft[]{
 const name=normalize(item.name);
 const row=(source:"item"|"manual",source_id:string,label:string,quantity:number,unit="g",notes=""):ComponentDraft=>({key:newKey(),source,source_id,name:label,quantity:String(quantity),unit,notes});
 if(name.includes("carne de panela"))return [row("item","7f21756a-63eb-49fd-9ee7-b11d068b10df","Carne de panela",120),row("manual","","Batata inglesa e cenoura — peso combinado",140,"g","140 g no total; divisão entre batata e cenoura não informada. Vincular ao estoque após definir a divisão ou o insumo de mix.")];
 if(name.includes("cupim"))return [row("item","7011cb95-e5c9-4ce7-a61c-6642f4de332b","Cupim",120),row("item","f32f768f-e346-4753-93b2-14b65b16dd7d","Mandioca",140)];
 if(name.includes("frango empanado"))return [row("item","f6b9590c-f24d-40d0-a337-24779efa0419","Frango empanado",120),row("item","bb7f72fa-32c7-43b3-a856-894622b0b754","Arroz branco",70),row("item","bd98b937-8bcc-405d-b7da-dce9732e1399","Feijão",60),row("item","33e3acdf-2a84-4fe6-a2cc-43dbe4e6b15f","Legumes",60)];
 if(name.includes("patinho"))return [row("item","b2dcb2da-3144-4254-9ffd-df64d2d72977","Patinho",120),row("item","e0e28502-5e84-4303-8981-cd48269fcd6f","Abóbora",140)];
 if(name.includes("pernil"))return [row("item","4c251a0b-b0cb-44e0-bc7b-f6c12cb6200b","Pernil suíno desfiado",120),row("item","bb7f72fa-32c7-43b3-a856-894622b0b754","Arroz branco",70),row("item","33e3acdf-2a84-4fe6-a2cc-43dbe4e6b15f","Legumes",60),row("manual","","Molho",15,"ml","15 ml por marmita; preparar vínculo de estoque para o molho antes da baixa.")];
 return [];
}
function seedNotes(item:OrderItem):string{
 const name=normalize(item.name);
 if(name.includes("carne de panela"))return "120 g de carne + 140 g combinados de batata inglesa e cenoura. Divisão ainda não informada; manter pendente para baixa individual de estoque.";
 if(name.includes("pernil"))return "120 g pernil desfiado + 70 g arroz + 60 g legumes + 15 ml molho. O molho ainda precisa de vínculo de estoque para baixa.";
 if(name.includes("frango empanado"))return "120 g frango empanado + 70 g arroz + 60 g feijão + 60 g legumes. Pesos prontos.";
 if(name.includes("patinho"))return "120 g patinho + 140 g abóbora. Pesos prontos.";
 return "";
}

export default function PersonalizedOrdersPage(){
 const [token,setToken]=useState("");const [orders,setOrders]=useState<Order[]>([]);const [items,setItems]=useState<InventoryItem[]>([]);const [recipes,setRecipes]=useState<Recipe[]>([]);
 const [selectedOrderId,setSelectedOrderId]=useState("");const [meals,setMeals]=useState<MealDraft[]>([]);const [loading,setLoading]=useState(false);const [savingId,setSavingId]=useState("");const [error,setError]=useState("");const [message,setMessage]=useState("");
 const mealRequest = useRef(0);
 const [printOrder,setPrintOrder]=useState("");
 const [printedCosts,setPrintedCosts]=useState<{orderId:string;packaging:string;finance:string}|null>(null);
 const [printingCosts,setPrintingCosts]=useState(false);
 const [loadedOrderId, setLoadedOrderId] = useState("");
 const sheetReady = Boolean(selectedOrderId) && loadedOrderId === selectedOrderId && !loading;
 useEffect(()=>{
  const order=orders.find(o=>o.id===selectedOrderId);
  if(!token||!order){setPrintedCosts(null);setPrintingCosts(false);return}
  let cancelled=false;setPrintedCosts(null);setPrintingCosts(true);
  orderPackagingAndCosts(order,path=>api(path,token)).then(result=>{if(!cancelled)setPrintedCosts({orderId:order.id,...result})}).finally(()=>{if(!cancelled)setPrintingCosts(false)});
  return ()=>{cancelled=true};
 },[selectedOrderId,token,orders]);
 function selectOrder(orderId: string) {
  mealRequest.current++;
  setLoadedOrderId("");
  setMeals([]);
  setError("");
  setMessage("");
  setLoading(Boolean(orderId));
  setSelectedOrderId(orderId);
 }
 useEffect(()=>{setToken(sessionStorage.getItem("nutrifit_admin_token")||"")},[]);
 const [searchText, setSearchText] = useState("");
 const [query, setQuery] = useState("");
 const [page, setPage] = useState(0);
 const [hasNext, setHasNext] = useState(false);
 const [listing, setListing] = useState(false);
 const [listError, setListError] = useState("");
 const [inventoryRevision, setInventoryRevision] = useState(0);
 const [revision, setRevision] = useState(0);

 useEffect(()=>{
  if(!token)return;
  const controller = new AbortController();
  const options = {signal: controller.signal};
  Promise.all([
   api("inventory_items?select=id,name,unit,category,active&active=eq.true&order=name.asc&limit=600",token,options),
   api("inventory_recipes?select=id,name,product_name,yield_unit,active&active=eq.true&order=name.asc&limit=400",token,options)
  ]).then(([inventory, recipes])=>{
   if(!controller.signal.aborted){setItems(inventory);setRecipes(recipes)}
  }).catch(e=>{if(!controller.signal.aborted)setError(e.message)});
  return ()=>controller.abort();
 },[token,inventoryRevision]);

 useEffect(()=>{
  if(!token)return;
  const controller = new AbortController();
  const params = new URLSearchParams({
   select:"id,order_code,customer_name,created_at,status,items",
   status:"neq.cancelado", order:"created_at.desc,id.desc",
   limit:String(PAGE_SIZE + 1), offset:String(page * PAGE_SIZE)
  });
  if(query){
   const escaped = query.replace(/[\\%_]/g, "\\$&");
   const pattern = JSON.stringify("%" + escaped + "%");
   params.set("or", "(customer_name.ilike." + pattern + ",order_code.ilike." + pattern + ")");
  }
  setListing(true);
  setListError("");
  api("customer_orders?" + params,token,{signal:controller.signal})
   .then((rows:Order[])=>{
    if(controller.signal.aborted)return;
    const visibleOrders = rows.slice(0,PAGE_SIZE);
    setOrders(visibleOrders);
    const requested=new URLSearchParams(location.search).get("pedido")
    setSelectedOrderId(current => visibleOrders.some(order => order.id === current) ? current : visibleOrders.find(order=>order.id===requested)?.id||"");
    setHasNext(rows.length > PAGE_SIZE);
   })
   .catch(()=>{if(!controller.signal.aborted){setSelectedOrderId("");setOrders([]);setHasNext(false);setListError("Não foi possível carregar os pedidos. Tente atualizar novamente.");}})
   .finally(()=>{if(!controller.signal.aborted)setListing(false)});
  return ()=>controller.abort();
 },[query,page,token,revision]);

 function showOrders(term:string, nextPage:number){
  selectOrder("");
  setOrders([]);
  setHasNext(false);
  setListing(true);
  setListError("");
  setQuery(term.trim());
  setPage(nextPage);
  setRevision(value=>value+1);
 }

 const loadOrderMeals=useCallback(async(orderId:string)=>{
  if(!token||!orderId)return;
  const request = ++mealRequest.current;
  setLoadedOrderId("");
  setMeals([]);
  setLoading(true);
  setError("");
  try{
   const order=orders.find(o=>o.id===orderId);if(!order){setSelectedOrderId("");setMeals([]);return}
   const lines=await api("customer_order_meal_lines?select=id,display_name,quantity,meal_period,validation_status,validation_notes,order_item_snapshot,composition_snapshot&order_id=eq."+orderId+"&order=created_at.asc",token);
   const ids=(lines||[]).map((x:any)=>x.id);
   const componentRows=ids.length?await api("customer_order_meal_components?select=id,meal_line_id,sort_order,item_id,recipe_id,component_name_snapshot,quantity_per_portion,unit,notes&meal_line_id=in.("+ids.join(",")+")&order=sort_order.asc",token):[];
   const drafts=parseOrderItems(order.items).map(orderItem=>{
    const line=(lines||[]).find((x:any)=>normalize(x.display_name)===normalize(orderItem.name)||normalize(String(x.order_item_snapshot?.name||""))===normalize(orderItem.name));
    const linked=(componentRows||[]).filter((x:any)=>x.meal_line_id===line?.id);
    const components:ComponentDraft[]=line?linked.map((x:any)=>({key:x.id||newKey(),source:x.item_id?"item":x.recipe_id?"recipe":"manual",source_id:x.item_id||x.recipe_id||"",name:x.component_name_snapshot,quantity:String(x.quantity_per_portion),unit:x.unit,notes:x.notes||""})):order.order_code==="NF-534B60"?seedFabrício(orderItem):[];
    return {lineId:line?.id||null,displayName:orderItem.name,quantity:String(line?.quantity??orderItem.quantity),mealPeriod:line?.meal_period||"outro",validationStatus:line?.validation_status||"pendente",components,notes:line?.validation_notes||(!line&&order.order_code==="NF-534B60"?seedNotes(orderItem):""),orderItem};
   });
   if(request !== mealRequest.current)return;
   setMeals(drafts);
   setLoadedOrderId(orderId);
   return drafts.length>0 && drafts.length===lines.length &&
    new Set(drafts.map(meal=>meal.lineId)).size===drafts.length &&
    drafts.every(meal=>meal.lineId && meal.validationStatus==="validada" &&
     Number(meal.quantity)===meal.orderItem.quantity && meal.components.length>0 &&
     meal.components.every((component:ComponentDraft)=>component.source_id && Number(component.quantity)>0));
  }catch(e){if(request === mealRequest.current)setError(e instanceof Error?e.message:"Não foi possível carregar as refeições do pedido.")}
  finally{if(request === mealRequest.current)setLoading(false)}
 },[token,orders]);
 useEffect(()=>{if(selectedOrderId&&orders.length)void loadOrderMeals(selectedOrderId);return ()=>{mealRequest.current++}},[selectedOrderId,orders,loadOrderMeals]);

 const selectedOrder=orders.find(o=>o.id===selectedOrderId)||null;
 const totalFor=(meal:MealDraft)=>{const valid=meal.components.filter(c=>c.quantity.trim()&&Number(c.quantity)>0&&c.unit.trim().toLocaleLowerCase("pt-BR")==="g");if(!valid.length)return null;return {quantity:valid.reduce((sum,c)=>sum+Number(c.quantity),0),unit:"g"}};
 const volumeFor=(meal:MealDraft)=>{const valid=meal.components.filter(c=>c.quantity.trim()&&Number(c.quantity)>0&&c.unit.trim().toLocaleLowerCase("pt-BR")==="ml");if(!valid.length)return null;return {quantity:valid.reduce((sum,c)=>sum+Number(c.quantity),0),unit:"ml"}};
 const updateMeal=(index:number,patch:Partial<MealDraft>)=>setMeals(prev=>prev.map((m,i)=>i===index?{...m,...patch}:m));
 const updateComponent=(mi:number,ci:number,patch:Partial<ComponentDraft>)=>setMeals(prev=>prev.map((m,i)=>i===mi?{...m,components:m.components.map((c,j)=>j===ci?{...c,...patch}:c)}:m));
 const addComponent=(mi:number)=>setMeals(prev=>prev.map((m,i)=>i===mi?{...m,components:[...m.components,blankComponent()]}:m));
 const removeComponent=(mi:number,ci:number)=>setMeals(prev=>prev.map((m,i)=>i===mi?{...m,components:m.components.filter((_,j)=>j!==ci)}:m));
 function chooseSource(mi:number,ci:number,source:"item"|"recipe"|"manual"){updateComponent(mi,ci,{source,source_id:"",name:"",unit:"g"})}
 function chooseInventorySource(mi:number,ci:number,id:string){
  const component=meals[mi]?.components[ci];if(!component)return;
  if(component.source==="item"){const found=items.find(x=>x.id===id);updateComponent(mi,ci,{source_id:id,name:found?.name||"",unit:found?.unit||"g"})}
  else if(component.source==="recipe"){const found=recipes.find(x=>x.id===id);updateComponent(mi,ci,{source_id:id,name:found?.product_name||found?.name||"",unit:found?.yield_unit||"g"})}
 }
 async function saveMeal(meal:MealDraft){
  if(!sheetReady||!token||!selectedOrder){setError("Sessão administrativa ou pedido não identificado.");return}
  if(!meal.displayName.trim()||!meal.components.length){setError("Cada refeição precisa ter nome e ao menos um componente.");return}
  if(meal.components.some(c=>!c.name.trim()||!c.quantity.trim()||!Number.isFinite(Number(c.quantity))||Number(c.quantity)<=0||!c.unit.trim())){setError("Preencha nome, quantidade positiva e unidade em todos os componentes.");return}
  if(meal.components.some(c=>c.source!=="manual"&&!c.source_id)){setError("Selecione o insumo ou preparação de cada componente vinculado.");return}
  if(meal.validationStatus==="validada"&&meal.components.some(c=>c.source==="manual"||!c.source_id)){setError("Não é possível validar: todos os componentes precisam estar vinculados ao estoque ou a uma preparação.");return}
  setSavingId(meal.displayName);setError("");setMessage("");
  try{
   await api("rpc/save_customer_order_meal_composition",token,{method:"POST",body:JSON.stringify({
    p_order_id:selectedOrder.id,p_line_id:meal.lineId,p_display_name:meal.displayName.trim(),p_quantity:Number(meal.quantity),p_meal_period:meal.mealPeriod,
    p_validation_status:meal.validationStatus,p_validation_notes:meal.notes.trim()||null,
    p_order_item_snapshot:{order_code:selectedOrder.order_code,name:meal.orderItem.name,line:"Dieta individual",weight:(totalFor(meal)?String(totalFor(meal)?.quantity)+" "+String(totalFor(meal)?.unit):"Composição parcial"),catalog_line:meal.orderItem.line,catalog_weight:meal.orderItem.weight,quantity:meal.orderItem.quantity},
    p_components:meal.components.map(c=>({item_id:c.source==="item"?c.source_id:null,recipe_id:c.source==="recipe"?c.source_id:null,component_name_snapshot:c.name.trim(),quantity_per_portion:Number(c.quantity),unit:c.unit.trim(),notes:c.notes.trim()||null}))
   })});
   setMessage("Composição de "+meal.displayName+" salva no pedido "+selectedOrder.order_code+". Status "+meal.validationStatus+"; os requisitos de estoque serão recalculados e a baixa só ocorrerá ao iniciar o preparo. Nenhuma alteração comercial foi realizada.");
   const complete=await loadOrderMeals(selectedOrder.id);
   if(complete && meal.validationStatus==="validada")setPrintOrder(selectedOrder.id);
  }catch(e){setError(e instanceof Error?e.message:"Não foi possível salvar a composição.")}
  finally{setSavingId("")}
 }
 useEffect(()=>{
  if(!printOrder || savingId || printingCosts)return;
  if(sheetReady && selectedOrderId===printOrder && printedCosts?.orderId===selectedOrderId){setPrintOrder("");window.print();}
 },[printOrder,savingId,sheetReady,selectedOrderId,printedCosts,printingCosts]);
 const input="mt-1 w-full min-w-0 rounded-xl border border-white/10 bg-[#0a0e09] px-3 py-3 text-sm text-white outline-none focus:border-[#a7b86a]";
 const formatWeight=(value:number)=>Number(value.toFixed(3)).toLocaleString("pt-BR",{maximumFractionDigits:3});

 return <main className="min-h-screen bg-[#090d09] px-4 py-6 text-white sm:px-8 print:bg-white print:p-0 print:text-black">
  {sheetReady && selectedOrder && <div className="hidden print:block">
   <style>{"@media print { @page { size: A4 portrait; margin: 12mm } }"}</style>
   <header className="mb-4 flex items-center gap-3 border-b pb-3">
    <img src="/nutrifit-logo-oficial.webp" width="54" height="54" alt="NutriFit"/>
    <div><h1 className="text-lg font-bold">Ficha de produção · {selectedOrder.order_code}</h1>
    <p>{selectedOrder.customer_name} · {meals.reduce((sum,m)=>sum+Number(m.quantity),0)} unidades</p></div>
   </header>
   {meals.map((meal,index)=><section key={index} className="mb-5 break-inside-avoid">
    <h2 className="font-bold">□ {meal.quantity} × {meal.displayName} · {meal.mealPeriod} · {meal.validationStatus}</h2>
    <table className="w-full text-left text-sm">
     <thead><tr><th>Componente</th><th>Por unidade</th><th>Total pronto</th></tr></thead>
     <tbody>{meal.components.map(c=><tr key={c.key} className="border-b">
      <td>{c.name}{c.notes && " — "+c.notes}</td>
      <td>{formatWeight(Number(c.quantity))} {c.unit}</td>
      <td>{formatWeight(Number(c.quantity)*Number(meal.quantity))} {c.unit}</td>
     </tr>)}</tbody>
    </table>
    {meal.notes && <p className="text-sm">{meal.notes}</p>}
   </section>)}
   {printedCosts?.orderId===selectedOrder.id&&<div dangerouslySetInnerHTML={{__html:printedCosts.packaging+printedCosts.finance}}/>}
  </div>}
  <div className="mx-auto max-w-6xl print:hidden">
   <div className="mb-6">
    <Link href="/admin" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#b4c276]"><ArrowLeft size={16}/> Voltar ao painel</Link>
    <header>
     <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[.2em] text-[#a7b86a]"><ClipboardList size={15}/> Nutrifit · Administração e produção</div>
     <h1 className="mt-2 text-3xl font-black">Dietas e refeições personalizadas</h1>
     <p className="mt-2 max-w-3xl text-sm text-white/55">Use esta tela quando a composição for definida pela dieta individual do cliente. Registre cada componente pelo peso pronto. O sistema não completa a marmita até 350 g, 450 g ou 500 g. Para itens escolhidos diretamente do cardápio, mantenha a ficha técnica padrão.</p>
     <div className="mt-4 rounded-xl border border-[#ef9b55]/25 bg-[#ef9b55]/[.06] p-3 text-xs leading-5 text-[#f1c18e]">As quantidades são por marmita e em alimento pronto. Componentes manuais ficam registrados, mas não são associados automaticamente a um insumo de estoque. Nenhum registro nesta tela baixa estoque ou cria lote.</div>
    </header>
   </div>
   {(error||message)&&<div role="alert" className={"mb-4 rounded-xl border p-3 text-sm "+(error?"border-red-500/30 bg-red-500/10 text-red-200":"border-[#a7b86a]/30 bg-[#a7b86a]/10 text-[#d8e5a2]")}>{error||message}</div>}
   {!token?<div className="rounded-2xl border border-white/10 bg-[#111710] p-5 text-sm text-white/60">Entre no painel administrativo para acessar as fichas personalizadas.</div>:<>
    <section className="mb-6 rounded-2xl border border-white/10 bg-[#111710] p-4 sm:p-5">
     <form className="mb-4 flex flex-wrap items-end gap-3 print:hidden" onSubmit={event=>{event.preventDefault();showOrders(searchText,0)}}>
      <label className="min-w-48 flex-1 text-sm font-bold">Buscar por cliente ou código do pedido
       <input type="search" value={searchText} onChange={e=>setSearchText(e.target.value)} placeholder="Nome ou código NF" className={input}/>
      </label>
      <button disabled={!!savingId} className="min-h-11 rounded-xl bg-[#a7b86a] px-4 text-sm font-bold text-black">Buscar</button>
      {(query||searchText)&&<button type="button" disabled={!!savingId} onClick={()=>{setSearchText("");showOrders("",0)}} className="min-h-11 px-3 text-sm underline">Limpar</button>}
     </form>
     <p role="status" className="mb-2 text-sm text-white/70 print:hidden">{listing?"Buscando pedidos…":listError||(orders.length ? (query?"Resultados para “"+query+"”":"Pedidos mais recentes")+" · Página "+(page+1) : "Nenhum pedido encontrado.")}</p>
     <div className="flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-1 text-xs font-bold text-white/60">Selecionar pedido<select value={selectedOrderId} disabled={listing||!!savingId} onChange={e=>selectOrder(e.target.value)} className={input}><option value="">Selecione um pedido</option>{orders.map(o=><option key={o.id} value={o.id}>{o.customer_name||"Cliente"} · {o.order_code} · {new Date(o.created_at).toLocaleDateString("pt-BR")} · {o.status}</option>)}</select></label>
      <button type="button" onClick={()=>{setInventoryRevision(v=>v+1);setRevision(v=>v+1)}} disabled={listing||loading||!!savingId} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 px-4 text-xs font-black text-white/75 disabled:opacity-50"><RefreshCw size={15} className={loading?"animate-spin":""}/> Atualizar</button>
      {selectedOrder&&<button type="button" disabled={!sheetReady||!meals.length||!!savingId||printingCosts||printedCosts?.orderId!==selectedOrderId} onClick={()=>window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#ef7d18] px-4 text-xs font-black text-black"><Printer size={15}/> Imprimir fichas</button>}
     </div>
     {(page>0||hasNext)&&<div className="mt-2 flex gap-4 print:hidden">
      <button type="button" disabled={listing||!!savingId||page===0} onClick={()=>showOrders(query,page-1)} className="min-h-11 text-sm underline disabled:opacity-40">Página anterior</button>
      <button type="button" disabled={listing||!!savingId||!hasNext} onClick={()=>showOrders(query,page+1)} className="min-h-11 text-sm underline disabled:opacity-40">Próxima página</button>
     </div>}
     {selectedOrder&&<div className="mt-3 grid gap-2 text-xs text-white/45 sm:grid-cols-3"><div>Cliente: <b className="text-white">{selectedOrder.customer_name||"—"}</b></div><div>Pedido: <b className="text-white">{selectedOrder.order_code}</b></div><div>Status comercial: <b className="text-white">{selectedOrder.status}</b> (não alterado)</div></div>}
    </section>
    {loading?<div className="rounded-2xl border border-white/10 bg-[#111710] p-5 text-sm text-white/60">Carregando refeições...</div>:!sheetReady?null:<div className="space-y-4">
     {meals.map((meal,index)=>{
      const total=totalFor(meal);const volume=volumeFor(meal);const manualCount=meal.components.filter(c=>c.source==="manual").length;
      return <section key={meal.lineId||meal.displayName} className="rounded-2xl border border-white/10 bg-[#111710] p-4 sm:p-5 print:border-black print:bg-white print:text-black">
       <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="text-[10px] font-black uppercase tracking-[.15em] text-[#a7b86a]">Refeição {index+1} · {meal.lineId?"Composição cadastrada":"Ainda sem ficha vinculada"}</div><h2 className="mt-1 break-words text-xl font-black">{meal.displayName}</h2><div className="mt-1 text-xs text-white/45">Composição e peso definidos pela dieta individual; a gramatura comercial do cardápio não é aplicada nesta ficha.</div></div><div className="rounded-xl border border-[#ef9b55]/25 bg-[#ef9b55]/[.06] px-3 py-2 text-right"><div className="text-[9px] font-black uppercase tracking-wider text-[#f1b06e]">Total calculado</div><div className="text-xl font-black text-[#ffb36b]">{total?formatWeight(total.quantity)+" "+total.unit:"—"}{volume?" + "+formatWeight(volume.quantity)+" "+volume.unit:""}</div></div></div>
       <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-xs text-white/55">Quantidade de marmitas<input type="number" min="1" step="1" value={meal.quantity} onChange={e=>updateMeal(index,{quantity:e.target.value})} className={input+" w-28"}/></label>
        <label className="text-xs text-white/55">Refeição<select value={meal.mealPeriod} onChange={e=>updateMeal(index,{mealPeriod:e.target.value})} className={input+" w-36"}><option value="almoco">Almoço</option><option value="jantar">Jantar</option><option value="outro">Outro</option></select></label>
        <label className="text-xs text-white/55">Validação<select value={meal.validationStatus} onChange={e=>updateMeal(index,{validationStatus:e.target.value as "pendente"|"validada"|"bloqueada"})} className={input+" w-36"}><option value="pendente">Pendente</option><option value="validada">Validada</option><option value="bloqueada">Bloqueada</option></select></label><span className="text-xs text-white/40">A baixa exige todas as fichas validadas e todos os componentes vinculados ao estoque.</span>
       </div>
       <div className="mt-4 space-y-2">
        {meal.components.map((c,ci)=><div key={c.key} className="grid gap-2 rounded-xl border border-white/10 bg-black/20 p-3 sm:grid-cols-[115px_minmax(160px,1fr)_110px_75px_36px] sm:items-end">
         <label className="text-[10px] text-white/55">Origem<select value={c.source} onChange={e=>chooseSource(index,ci,e.target.value as "item"|"recipe"|"manual")} className={input}><option value="item">Insumo</option><option value="recipe">Preparação</option><option value="manual">Manual</option></select></label>
         {c.source==="manual"?<label className="text-[10px] text-white/55">Componente<input value={c.name} onChange={e=>updateComponent(index,ci,{name:e.target.value})} placeholder="Nome do componente" className={input}/></label>:<label className="text-[10px] text-white/55">Componente<select value={c.source_id} onChange={e=>chooseInventorySource(index,ci,e.target.value)} className={input}><option value="">Selecione...</option>{(c.source==="item"?items:recipes).map(x=><option key={x.id} value={x.id}>{c.source==="item"?(x as InventoryItem).name:((x as Recipe).product_name||(x as Recipe).name)}</option>)}</select></label>}
         <label className="text-[10px] text-white/55">Peso pronto<input type="number" min="0" step="0.001" value={c.quantity} onChange={e=>updateComponent(index,ci,{quantity:e.target.value})} className={input}/></label>
         <label className="text-[10px] text-white/55">Unidade<input value={c.unit} onChange={e=>updateComponent(index,ci,{unit:e.target.value})} className={input}/></label>
         <button type="button" aria-label="Remover componente" onClick={()=>removeComponent(index,ci)} className="rounded-lg p-2 text-red-300 hover:bg-red-500/10"><Trash2 size={16}/></button>
         {c.notes&&<div className="sm:col-span-5 text-[10px] text-white/40">{c.notes}</div>}
        </div>)}
       </div>
       <button type="button" onClick={()=>addComponent(index)} className="mt-3 inline-flex items-center gap-1 rounded-full border border-[#a7b86a]/35 px-3 py-2 text-xs font-bold text-[#c6d88c]"><Plus size={14}/> Adicionar componente</button>
       <label className="mt-4 block text-xs text-white/55">Pendências e instruções da dieta<textarea rows={2} value={meal.notes} onChange={e=>updateMeal(index,{notes:e.target.value})} placeholder="Registre componentes ainda sem gramatura confirmada. Não estime." className={input}/></label>
       <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3"><div className="text-xs text-white/45">{meal.components.length} componente(s) · {manualCount?manualCount+" manual(is), sem vínculo automático com estoque":"componentes vinculados a insumos/preparações"}</div><button type="button" disabled={!!savingId||!meal.components.length} onClick={()=>void saveMeal(meal)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#a7b86a] px-4 text-xs font-black text-black disabled:opacity-50"><Save size={15}/>{savingId===meal.displayName?"Salvando...":meal.validationStatus==="validada"?"Salvar ficha validada":"Salvar ficha"}</button></div>
      </section>
     })}
     {meals.length===0&&<div className="rounded-2xl border border-white/10 bg-[#111710] p-5 text-sm text-white/55">Este pedido não tem itens reconhecidos para montar fichas.</div>}
    </div>}
   </>}
  </div>
 </main>;
}
