// Internal forecast only: the customer order and inventory are never mutated by printing.
export type Material = {id:string;name:string;unit:string;average_cost:number|string|null;current_quantity:number|string|null;purchase_pack_size?:number|string|null;purchase_pack_cost?:number|string|null};
export type PlannedItem = {name:string;line?:string;weight?:string;quantity:number};
export type PackagingRow = {label:string;materialId:string;units:number;quantityLabel:string;unitCost:number|null;cost:number|null;stockRequirement:number;purchaseQuantity:number|null;purchaseCost:number|null;isSuggested:boolean};
export const PACKAGING_SELECT="id,name,unit,average_cost,current_quantity,purchase_pack_size,purchase_pack_cost";
const IDS={
 fit:"5182e793-bc88-4a5a-8e7c-34c995ee3e39",
 ultra:"05a286bf-1c9c-4f99-9ca7-dd5ba870b415",
 label:"495aa132-d943-4866-a638-6183d404b545",
 seal:"40ba3feb-303d-4d73-94b2-c1abe3326728",
 box3:"7e587dc2-123d-40dd-b225-da07fea5e517",
 box7:"f4fd302e-1c4d-40df-9a03-ea77e4126fdc",
 outer:"21790dcc-eda5-47a4-99ab-76b593f56696",
 round:"8dbe8a2c-2a61-4e29-a95c-13d083cc70af",
} as const;
const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
const positive=(n:unknown)=>Number.isFinite(Number(n))&&Number(n)>0?Number(n):null;
const count=(v:unknown)=>Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):0;
const qty=(n:number)=>n.toLocaleString("pt-BR",{maximumFractionDigits:3});
const money=(n:number|null)=>n===null?"A confirmar":n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export const PACKAGING_MATERIAL_IDS=Object.values(IDS);
export function packagingPlan(items:PlannedItem[],materials:Material[]){
 const warnings:string[]=[];
 let fit=0,large=0,otherMeals=0;
 for(const item of items){
   const n=count(item.quantity); const line=normalize(item.line||"");const name=normalize(item.name||"");const weight=normalize(item.weight||"");
   if(!n){warnings.push("Quantidade inválida: "+item.name);continue;}
   if(name.includes("five plus")){fit+=n*2;warnings.push("Five Plus: 2 marmitas por combo. Confirmar também as embalagens do suco, sanduíche e fruta.");continue;}
   if(/suco|bebida|salada|sandu|snack|fruta/.test(line)||/\bml\b/.test(weight)){warnings.push("Embalagem específica a confirmar: "+item.name);continue;}
   if(/\bfit\b/.test(line)||/^350\s*g\b/.test(weight)){fit+=n;continue;}
   if(/performance|tradicional/.test(line)||/^(450|500)\s*g\b/.test(weight)){large+=n;continue;}
   if(/personaliz|marmita|refeic|b2b/.test(line)||/^\d+\s*g\b/.test(weight)){otherMeals+=n;warnings.push("Modelo de pote a confirmar: "+item.name);continue;}
   warnings.push("Material/quantidade do item a confirmar: "+item.name);
 }
 const meals=fit+large+otherMeals;
 const rows:PackagingRow[]=[];
 const material=(id:string)=>materials.find(x=>x.id===id);
 function add(label:string,id:string,n:number,perStock=1,suggested=false,singleBox=false){
   if(!n)return;
   const m=material(id);
   const stockCost=positive(m?.average_cost);
   const req=n/perStock;
   const unitCost=stockCost===null?null:stockCost/perStock;
   const expectedStock=m?.current_quantity===null||!m?null:Number(m.current_quantity);
   const short=expectedStock===null||!Number.isFinite(expectedStock)?null:Math.max(0,req-expectedStock);
   // Boxes from current purchases can be bought individually. Label sheets
   // always round to whole sheets; no unused label becomes consumed.
   const packSize=singleBox||perStock>1?1:(positive(m?.purchase_pack_size)||1);
   const packCost=singleBox||perStock>1?stockCost:positive(m?.purchase_pack_cost)??(stockCost===null?null:stockCost*packSize);
   const purchaseQuantity=short===null?null:Math.ceil(Math.max(0,short-1e-9)/packSize)*packSize;
   const purchaseCost=purchaseQuantity===null||packCost===null?null:purchaseQuantity/packSize*packCost;
   if(unitCost===null)warnings.push("Preço cadastrado a confirmar: "+label);
   rows.push({label,materialId:id,units:n,quantityLabel:qty(n)+" un."+(perStock>1?" ("+qty(req)+" folha(s) de consumo; "+Math.ceil(req)+" inteira(s))":""),unitCost,cost:unitCost===null?null:n*unitCost,stockRequirement:req,purchaseQuantity,purchaseCost,isSuggested:suggested});
 }
 add("Embalagem de marmita Fit 350 g",IDS.fit,fit);
 add("Pote Ultra 700 ml (sugestão a conferir)",IDS.ultra,large,1,true);
 if(large)warnings.push("Confirmar se o pote Ultra 700 ml acomoda todas as marmitas Performance/Tradicional.");
 if(otherMeals)rows.push({label:"Potes personalizados, modelo a confirmar",materialId:"",units:otherMeals,quantityLabel:qty(otherMeals)+" un.",unitCost:null,cost:null,stockRequirement:otherMeals,purchaseQuantity:null,purchaseCost:null,isSuggested:true});
 add("Etiqueta de identificação da marmita",IDS.label,meals,12);
 add("Lacre pequeno da marmita",IDS.seal,meals,16);
 // Capacity convention confirmed by owner: CX03 holds 15, CX07 holds 5.
 let b3=Math.floor(meals/15);const rem=meals%15;
 if(rem>5)b3++;
 const b7=rem>0&&rem<=5?1:0;
 add("Caixa nº 03 (até 15 marmitas)",IDS.box3,b3,1,true,true);
 add("Caixa nº 07 (até 5 marmitas)",IDS.box7,b7,1,true,true);
 const boxes=b3+b7;
 add("Adesivo grande da caixa",IDS.outer,boxes,6);
 add("Etiqueta redonda externa da caixa",IDS.round,boxes,6);
 if(boxes)warnings.push("Caixas previstas pelo número de marmitas; confirmar encaixe físico e demais itens antes de embalar.");
 return {rows,warnings:[...new Set(warnings)],meals,cost:rows.reduce((s,r)=>s+(r.cost??0),0),purchaseCost:rows.reduce((s,r)=>s+(r.purchaseCost??0),0),partial:rows.some(r=>r.cost===null)||otherMeals>0||warnings.some(w=>w.includes("a confirmar:")||w.includes("Five Plus")||w.includes("inválida"))};
}
const esc=(v:unknown)=>String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]||ch));
export function packagingBlock(items:PlannedItem[],materials:Material[],extraWarning?:string){
 const p=packagingPlan(items,materials);
 if(extraWarning)p.warnings.push(extraWarning);
 const rows=p.rows.map(r=>"<tr><td>□ "+esc(r.label)+"</td><td>"+esc(r.quantityLabel)+"</td><td>"+esc(money(r.unitCost))+"</td><td>"+esc(money(r.cost))+"</td><td>"+esc(r.purchaseQuantity===null?"A confirmar":qty(r.purchaseQuantity)+(r.stockRequirement<r.units?" folha(s)":" un."))+" · "+esc(money(r.purchaseCost))+"</td></tr>").join("");
 return '<section style="margin:12px 0;padding:8px;border:1px solid #6c722d;color:inherit"><h2 style="font-size:13px;margin:0 0 5px">Embalagens, etiquetas e custos previstos (uso interno)</h2><table style="width:100%;border-collapse:collapse;font-size:10px;color:inherit"><thead><tr><th>Material / caixa</th><th>Quantidade</th><th>Preço/un.</th><th>Custo rateado</th><th>Comprar se faltar</th></tr></thead><tbody>'+ (rows||'<tr><td colspan="5">Materiais pendentes de identificação; conferir o pedido.</td></tr>')+'</tbody></table><p><b>'+ (p.partial?"Subtotal parcial previsto: ":"Total previsto de materiais: ")+esc(money(p.rows.some(r=>r.cost!==null)?p.cost:null))+'</b> · Compra prevista: '+esc(money(p.rows.some(r=>r.purchaseCost!==null)?p.purchaseCost:null))+' (somente materiais com preço e saldo; pode faltar item não cotado).</p><p style="font-size:9px">Rateio exato por folha (12 etiquetas, 16 lacres pequenos, 6 adesivos grandes e 6 redondos). A previsão não é despesa, custo efetivo ou baixa de estoque. Arredondamento pode diferir em R$ 0,01; contar sobras e lançar apenas o consumo confirmado.</p>'+p.warnings.map(x=>'<p style="font-size:9px">Atenção: '+esc(x)+'</p>').join("")+'</section>';
}
export type RecordedCost={item_name:string;quantity:number|string;unit:string;total_cost:number|string;is_estimate:boolean};
export function recordedCostBlock(items:RecordedCost[],total?:number,freight?:number,unavailable=false){
 const rows=items.map(i=>"<tr><td>"+esc(i.item_name)+"</td><td>"+esc(qty(Number(i.quantity)))+" "+esc(i.unit)+"</td><td>"+esc(money(Number(i.total_cost)))+"</td><td>"+(i.is_estimate?"Estimativa":"Registrado")+"</td></tr>").join("");
 const actual=items.filter(i=>!i.is_estimate);const estimates=items.filter(i=>i.is_estimate);
 const sum=(xs:RecordedCost[])=>xs.length?money(xs.reduce((s,i)=>s+Number(i.total_cost||0),0)):"Não lançado";
 return '<section style="margin:12px 0;padding:8px;border:1px solid #6c722d"><h2 style="font-size:13px;margin:0 0 5px">Financeiro do pedido (uso interno)</h2>'+(Number.isFinite(total)?'<p><b>Valor contratado:</b> '+esc(money(total!))+(Number.isFinite(freight)?' · Frete cobrado: '+esc(money(freight!)):'')+'</p>':'')+(unavailable?'<p>Consulta de custos indisponível; conferir no financeiro.</p>':rows?'<table style="width:100%;border-collapse:collapse;font-size:10px"><thead><tr><th>Item</th><th>Quantidade</th><th>Valor</th><th>Tipo</th></tr></thead><tbody>'+rows+'</tbody></table>':'<p>Nenhum custo efetivo ou estimado vinculado.</p>')+'<p>Custos registrados não estimados: '+esc(unavailable?"Indisponível":sum(actual))+' · Estimativas registradas: '+esc(unavailable?"Indisponível":sum(estimates))+'</p><p style="font-size:9px">A previsão de embalagem acima é separada dos custos já registrados: não somar novamente os materiais consumidos; confirmar alimentos, frete real, taxas e demais custos antes de apurar lucro.</p></section>';
}
export function parsePackagingItems(value:unknown):PlannedItem[]{
 if(typeof value==="string"){try{value=JSON.parse(value)}catch{return []}}
 if(value&&typeof value==="object"&&!Array.isArray(value)&&"items" in value)value=(value as {items:unknown}).items;
 if(!Array.isArray(value))return [];
 return value.flatMap((entry:unknown)=>{
   if(!entry||typeof entry!=="object")return [];
   const item=entry as Record<string,unknown>;
   const name=String(item.name||item.product_name||item.title||"Item sem identificação");
   if(Array.isArray(item.items)){
      const nested=parsePackagingItems(item.items);
      if(count(item.quantity)>1)return [{name:"Confirmar quantidades dos componentes de "+name,quantity:0},...nested];
      return nested;
   }
   return [{name,line:String(item.line||item.category||""),weight:String(item.weight||item.size||""),quantity:count(item.quantity)||1}];
 });
}
export async function orderPackagingAndCosts(order:{id:string;items:unknown;total?:number;delivery_fee?:number},read:(path:string)=>Promise<unknown>){
 const [materials,costRecords]=await Promise.allSettled([
  read("inventory_items?select="+PACKAGING_SELECT+"&active=eq.true&id=in.("+PACKAGING_MATERIAL_IDS.join(",")+")"),
  read("customer_order_costs?select=id&order_id=eq."+encodeURIComponent(order.id))]);
 const mat=materials.status==="fulfilled"&&Array.isArray(materials.value)?materials.value as Material[]:[];
 const ids=costRecords.status==="fulfilled"&&Array.isArray(costRecords.value)?costRecords.value.map(x=>String(x.id)).filter(Boolean):[];
 let costs:RecordedCost[]=[];let missing=costRecords.status!=="fulfilled"||!Array.isArray(costRecords.value);
 if(ids.length){try{const rows=await read("customer_order_cost_items?select=item_name,quantity,unit,total_cost,is_estimate&cost_record_id=in.("+ids.map(encodeURIComponent).join(",")+")&order=sort_order.asc");if(!Array.isArray(rows))throw Error("Invalid costs");costs=rows as RecordedCost[]}catch{missing=true}}
 return {packaging:packagingBlock(parsePackagingItems(order.items),mat,materials.status!=="fulfilled"||!Array.isArray(materials.value)?"Consulta de preços dos materiais indisponível.":undefined),finance:recordedCostBlock(costs,order.total,order.delivery_fee,missing)};
}
