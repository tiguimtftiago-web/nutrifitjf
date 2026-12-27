type Alert = {
  item_id:string; name:string; unit:string; status:string;
  current_quantity:number|string; required_quantity:number|string;
  shortage_quantity:number|string; estimated_cost:number|string|null;
  order_codes?:string[]; pending_confirmation?:boolean;
};
type Review = { order_code:string; item_count:number; requires_review:boolean; review_reason:string|null; pending_confirmation:boolean; standard_meal_packaging:boolean };
const money=(amount:number)=>amount.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const num=(v:unknown)=>Number(v ?? 0);

export function summarizePurchaseAlerts(alerts:Alert[], orders:Review[]) {
  const shortages=alerts.filter(a=>num(a.shortage_quantity)>0).sort((a,b)=>a.item_id.localeCompare(b.item_id));
  const reviews=orders.filter(o=>o.requires_review||!o.standard_meal_packaging).sort((a,b)=>a.order_code.localeCompare(b.order_code));
  const codes=new Set(shortages.flatMap(a=>a.order_codes||[]));
  reviews.forEach(o=>codes.add(o.order_code));
  const involved=orders.filter(o=>codes.has(o.order_code));
  const count=shortages.length, reviewCount=reviews.length;
  const sum=shortages.reduce((s,a)=>s+num(a.estimated_cost),0);
  const unpriced=shortages.filter(a=>a.estimated_cost==null||!Number.isFinite(Number(a.estimated_cost))).length;
  const partial=reviewCount>0||unpriced>0||count>0; // modelo do pote e preços efetivos precisam de conferência
  const pending=involved.some(o=>o.pending_confirmation);
  const scope=involved.length===1?`${involved[0].order_code} • ${involved[0].item_count} itens`:`${involved.length} pedidos`;
  const title=count?(involved.length>0&&involved.every(o=>o.pending_confirmation)?"NUTRIFIT | Planejamento de compra":"NUTRIFIT | Compra necessária"):"NUTRIFIT | Conferir ficha";
  const body=[scope,count?`${count} itens em falta`:"", count&&sum>0?`${partial?"Orçamento parcial":"Orçamento estimado"}: ${money(sum)}`:"",reviewCount?`${reviewCount} ficha(s) pendente(s)`:"",unpriced?`${unpriced} sem preço`:"",pending?"Pedido a confirmar":""].filter(Boolean).join(" • ");
  const fingerprint=JSON.stringify({version:2,items:shortages.map(a=>[a.item_id,num(a.shortage_quantity).toFixed(3),a.estimated_cost==null?null:num(a.estimated_cost).toFixed(2),[...(a.order_codes||[])].sort(),!!a.pending_confirmation]),reviews:reviews.map(o=>[o.order_code,o.review_reason,o.standard_meal_packaging,o.pending_confirmation])});
  return {active:count>0||reviewCount>0,fingerprint,title,body,shortageCount:count,reviewCount,estimate:sum,partial,unpriced,pending};
}
