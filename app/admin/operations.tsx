"use client";

import {start,end,financeTotals,cashKind,cashObligations} from "./metrics";
import { useEffect, useState, type ReactNode } from "react";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://xdllpyqrbofszvallzxf.supabase.co";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_txHW3n6PyIFEw7P4uLzETA_A4wSJHSJ";

type Product = { id:string; name:string; category:string; line:string|null; size_grams:number|null; price:number; premium_surcharge:number; active:boolean; sku:string|null; description:string|null; image_url:string|null; };
type ComboPrice = { id:string; name:string; quantity:number; price:number; active:boolean; notes:string|null; };
type Finance = { id:string; created_at:string; type:string; category:string; description:string; amount:number; payment_method:string|null; status:string; paid_at:string|null; notes?:string|null; };
type Delivery = { id:string; order_id?:string|null; created_at:string; customer_name:string|null; whatsapp:string|null; neighborhood:string|null; delivery_date:string|null; delivery_window:string|null; fee:number; status:string; driver_name:string|null; meal_quantity?:number; notes?:string|null; };
type Production = { id:string; created_at:string; product_id:string|null; recipe_id:string|null; order_id:string|null; quantity:number; produced_at:string; status:string; notes:string|null; stock_consumed:boolean; };
type CustomerOrder = { id:string; order_code?:string; created_at:string; customer_name:string|null; whatsapp:string|null; items:Array<{name?:string;line?:string;weight?:string;quantity?:number}>; item_count:number; subtotal:number; total:number; status:string; notes:string|null; is_personalized?:boolean; personalization_percent?:number; personalization_amount?:number; };
type Coupon = { id:string; created_at:string; code:string; description:string|null; discount_type:string; discount_value:number; minimum_order_value:number; max_uses:number|null; uses_count:number; starts_at:string|null; expires_at:string|null; active:boolean; };
type InventoryItem = { id:string; name:string; category:string; unit:string; current_quantity:number; minimum_quantity:number; average_cost:number; supplier:string|null; active:boolean; notes:string|null; image_path?:string|null; purchase_pack_size?:number|null; purchase_pack_cost?:number|null; };
type StockAuditRow = { item_id:string; name:string; unit:string; displayed_stock:number; ledger_expected_stock:number; difference:number; audit_status:string; };
type Movement = { id:string; created_at:string; item_id:string; movement_type:string; quantity:number; unit_cost:number|null; reason:string|null; };
type Recipe = { id:string; name:string; product_name:string|null; yield_quantity:number; yield_unit:string; active:boolean; };
type RecipeItem = { id:string; recipe_id:string; item_id:string; quantity:number; };
type PurchaseAlert = { item_id:string; name:string; category:string; unit:string; current_quantity:number; minimum_quantity:number; required_quantity:number; shortage_quantity:number; order_count:number; status:string; };
type Supplier = { id:string; name:string; active:boolean; };
type InventoryPurchase = { id:string; created_at:string; total_cost:number; status:string; invoice_number:string|null; notes:string|null; supplier_id:string|null; order_id:string|null; financial_transaction_id:string|null; suppliers?:{name:string}|null; inventory_purchase_items?:{id:string;item_id:string;quantity:number;unit_cost:number;inventory_items?:{name:string;unit:string}|null}[]; };

async function req(path:string, token:string, init:RequestInit={}) {
  const headers:Record<string,string>={apikey:KEY,"Content-Type":"application/json",...((init.headers as Record<string,string>)||{})};
  headers.Authorization="Bearer "+token;
  const r=await fetch(path,{...init,headers});
  const text=await r.text();
  if(r.status===401){
    window.dispatchEvent(new Event("nutrifit-admin-auth-expired"));
    throw new Error("Sessão administrativa expirada.");
  }
  if(!r.ok) throw new Error(text||"Erro");
  return text?JSON.parse(text):null;
}
const money=(v:number)=>"R$ "+Number(v||0).toFixed(2).replace(".",",");
const input="min-w-0 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3 outline-none";

type InventoryVisual = { column:number; row:number; label:string };
function inventoryImage(item:InventoryItem):InventoryVisual {
  const normalize=(value:string)=>value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const n=normalize(item.name+" "+item.category);
  const has=(...terms:string[])=>terms.some(term=>n.includes(normalize(term)));
  // Cada família visual aponta para um produto específico no sprite, sem reutilizar foto de prato pronto.
  if(has("oleo","azeite")) return {column:0,row:0,label:"Garrafa de óleo"};
  if(has("caixa de envio","caixa papelao","caixa de papelão","caixa transporte")) return {column:1,row:3,label:"Caixa de papelão"};
  if(has("marmita","pote","embalagem","bandeja","retangular","descartavel","descartável")) return {column:1,row:0,label:"Marmita plástica vazia"};
  if(has("mussarela","muçarela","mucarela","queijo")) return {column:2,row:0,label:"Queijo muçarela"};
  if(has("alho")) return {column:3,row:0,label:"Alho"};
  if(has("patinho","acem","acém","carne moida","carne moída","moida","moída")) return {column:1,row:1,label:"Carne moída"};
  if(has("carne","bovina","boi","acém","acem")) return {column:0,row:1,label:"Carne bovina"};
  if(has("frango","galinha","peito")) return {column:0,row:3,label:"Peito de frango"};
  if(has("tilapia","tilápia","peixe","salmao","salmão")) return {column:2,row:3,label:"Peixe"};
  if(has("lombo","pernil","suino","suíno","porco")) return {column:0,row:1,label:"Carne suína"};
  if(has("brocolis","brócolis")) return {column:2,row:1,label:"Brócolis"};
  if(has("arroz")) return {column:3,row:1,label:"Arroz"};
  if(has("batata doce","batata-doce")) return {column:1,row:2,label:"Batata-doce"};
  if(has("batata","pure","purê")) return {column:0,row:2,label:"Batata inglesa"};
  if(has("cenoura")) return {column:2,row:2,label:"Cenoura"};
  if(has("ervilha","grao de bico","grão de bico","milho")) return {column:3,row:2,label:"Ervilhas"};
  if(has("macarrao","macarrão","massa","penne")) return {column:2,row:3,label:"Macarrão"};
  if(has("tomate")) return {column:2,row:2,label:"Tomate"};
  if(has("cebola")) return {column:3,row:3,label:"Cebola"};
  if(has("beterraba","chuchu","couve","hortalica","hortaliça","legume","verdura")) return {column:2,row:1,label:"Hortaliças frescas"};
  if(has("leite","laticinio","laticínio")) return {column:3,row:0,label:"Ingrediente lácteo"};
  if(has("tempero","caldo","sal","pimenta","oregano","orégano","colorau","paprica","páprica")) return {column:3,row:3,label:"Temperos e aromáticos"};
  if(has("proteina","proteína")) return {column:0,row:1,label:"Proteína"};
  if(has("acompanhamento")) return {column:3,row:1,label:"Acompanhamento"};
  if(has("embalagem")) return {column:1,row:0,label:"Embalagem vazia"};
  // Fallback neutro: ingrediente in natura, nunca uma marmita pronta.
  return {column:3,row:3,label:"Ingrediente"};
}

export default function Operations({section,token,initialCategory,shortcut}:{shortcut?:string;section:"estoque"|"produtos"|"financeiro"|"entregas"|"producao"|"cupons";token:string;initialCategory?:string}) {
  const [products,setProducts]=useState<Product[]>([]);
  const [comboPrices,setComboPrices]=useState<ComboPrice[]>([]);
  const [editingCombo,setEditingCombo]=useState<ComboPrice|null>(null);
  const [comboPriceInput,setComboPriceInput]=useState("");
  const [finance,setFinance]=useState<Finance[]>([]);
  const [inventoryPurchases,setInventoryPurchases]=useState<InventoryPurchase[]>([]);
  const [financeSearch,setFinanceSearch]=useState("");
  const [financePeriod,setFinancePeriod]=useState("dec26");
  const [deliveries,setDeliveries]=useState<Delivery[]>([]);
  const [production,setProduction]=useState<Production[]>([]);
  const [customerOrders,setCustomerOrders]=useState<CustomerOrder[]>([]);
  const [productionFilter,setProductionFilter]=useState<string>("todas");
  const [productionDate,setProductionDate]=useState(()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");});
  const [personalizedByOrder,setPersonalizedByOrder]=useState<Record<string,any[]>>({});
  const [selectedProduction,setSelectedProduction]=useState<Production|null>(null);
  const [expandedProductionOrder,setExpandedProductionOrder]=useState<string|null>(null);
  const [coupons,setCoupons]=useState<Coupon[]>([]);
  const [inventory,setInventory]=useState<InventoryItem[]>([]);
  const [needs,setNeeds]=useState<{item_id:string;remaining_quantity:number;consumed_quantity:number}[]|null>(null);
  const [loaded,setLoaded]=useState(false)
  useEffect(()=>{
    if(!loaded||section!=="estoque"||!shortcut)return
    const el=document.getElementById("nf360-"+shortcut)
    el?.focus({preventScroll:true});el?.scrollIntoView({block:"start"})
  },[loaded,section,shortcut])
  const [stockAudit,setStockAudit]=useState<StockAuditRow[]>([]);
  const [movements,setMovements]=useState<Movement[]>([]);
  const [recipes,setRecipes]=useState<Recipe[]>([]);
  const [recipeItems,setRecipeItems]=useState<RecipeItem[]>([]);
  const [purchaseAlerts,setPurchaseAlerts]=useState<PurchaseAlert[]>([]);
  const [suppliers,setSuppliers]=useState<Supplier[]>([]);
  const [supplierForm,setSupplierForm]=useState({name:"",contact_name:"",whatsapp:"",email:""});
  const [purchaseSupplier,setPurchaseSupplier]=useState<string>("Todos os fornecedores");
  const [inventorySearch,setInventorySearch]=useState("");
  const [priceLookupSearch,setPriceLookupSearch]=useState("");
  const [productSearch,setProductSearch]=useState("");
  const [inventoryCategory,setInventoryCategory]=useState(initialCategory||"Todas as categorias");
  const [recipeSearch,setRecipeSearch]=useState("");
  const [stockForm,setStockForm]=useState({name:"",category:"insumo",unit:"kg",minimum_quantity:"0",average_cost:"0",supplier:""});
  const [movementForm,setMovementForm]=useState({item_id:"",movement_type:"entrada",quantity:"",unit_cost:"",reason:"",order_id:""});
  const [purchaseForm,setPurchaseForm]=useState({item_id:"",quantity:"",purchase_unit:"kg",unit_cost:"",supplier_id:"",order_id:"",invoice_number:"",is_promotion:false,notes:""});
  const [productionForm,setProductionForm]=useState({recipe_id:"",quantity:"",status:"planejada",notes:""});
  const [recipeForm,setRecipeForm]=useState({name:"",product_name:"",yield_quantity:"350",yield_unit:"g"});
  const [recipeItemForm,setRecipeItemForm]=useState({recipe_id:"",item_id:"",quantity:""});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [product,setProduct]=useState({name:"",category:"marmita",line:"Fit",size_grams:"350",price:"",premium_surcharge:"0",description:"",image_url:"",sku:""});
  const [editingProduct,setEditingProduct]=useState<Product|null>(null);
  const [expense,setExpense]=useState({type:"despesa",category:"insumos",description:"",amount:"",payment_method:"Pix"});
  const [coupon,setCoupon]=useState({code:"",description:"",discount_type:"percent",discount_value:"",minimum_order_value:"0"});
  const [personalizationPercent,setPersonalizationPercent]=useState("40");
  const [personalizationEnabled,setPersonalizationEnabled]=useState(true);
  const [personalizationSaved,setPersonalizationSaved]=useState(false);

  async function load(background=false){
    if(!background){setBusy(true);setError("");}
    try{
      const [p,f,ip,d,b,c,i,m,r,ri,a,s,orders,comboData,audit,personalizationData]=await Promise.all([
        req(URL+"/rest/v1/catalog_products?select=id,name,category,line,size_grams,price,premium_surcharge,active,sku,description,image_url&order=sort_order.asc,name.asc&limit=500",token),
        req(URL+"/rest/v1/financial_transactions?select=*&order=created_at.desc&limit=500",token),
        req(URL+"/rest/v1/inventory_purchases?select=id,created_at,total_cost,status,invoice_number,notes,supplier_id,order_id,financial_transaction_id,suppliers(name),inventory_purchase_items(id,item_id,quantity,unit_cost,inventory_items(name,unit))&order=created_at.desc&limit=500",token),
        req(URL+"/rest/v1/delivery_orders?select=*&order=delivery_date.asc,created_at.desc&limit=200",token),
        req(URL+"/rest/v1/production_batches?select=*&order=produced_at.desc&limit=200",token),
        req(URL+"/rest/v1/coupons?select=*&order=created_at.desc&limit=200",token),
        req(URL+"/rest/v1/inventory_items?select=*&order=name.asc&limit=500",token),
        req(URL+"/rest/v1/inventory_movements?select=id,created_at,item_id,movement_type,quantity,unit_cost,reason&order=created_at.desc&limit=100",token),
        req(URL+"/rest/v1/inventory_recipes?select=id,name,product_name,yield_quantity,yield_unit,active&order=name.asc&limit=200",token),
        req(URL+"/rest/v1/inventory_recipe_items?select=id,recipe_id,item_id,quantity&limit=1000",token),
        req(URL+"/rest/v1/inventory_purchase_alerts?select=*&limit=500",token),
        req(URL+"/rest/v1/suppliers?select=id,name,active&active=eq.true&order=name.asc&limit=200",token),
        req(URL+"/rest/v1/customer_orders?select=id,order_code,created_at,customer_name,whatsapp,items,item_count,subtotal,total,status,notes,is_personalized,personalization_percent,personalization_amount&order=created_at.desc&limit=200",token),
        req(URL+"/rest/v1/catalog_combos?select=id,name,quantity,price,active,notes&order=name.asc,quantity.asc&limit=200",token),
        req(URL+"/rest/v1/inventory_stock_ledger_audit?select=item_id,name,unit,displayed_stock,ledger_expected_stock,difference,audit_status&limit=500",token),
        req(URL+"/rest/v1/business_settings?select=setting_value&setting_key=eq.personalization_surcharge_percent&limit=1",token)
      ]);
      const orderIds=(orders||[]).map((order:any)=>order.id).filter(Boolean);
      let mealLines:any[]=[];
      let mealComponents:any[]=[];
      if(orderIds.length){
        mealLines=await req(URL+"/rest/v1/customer_order_meal_lines?select=id,order_id,display_name,meal_period,quantity,portion_total_quantity,portion_unit,validation_status,validation_notes&order_id=in.("+orderIds.join(",")+")&order=created_at.asc",token);
        const lineIds=(mealLines||[]).map((line:any)=>line.id).filter(Boolean);
        if(lineIds.length)mealComponents=await req(URL+"/rest/v1/customer_order_meal_components?select=meal_line_id,sort_order,component_name_snapshot,quantity_per_portion,total_quantity,unit,item_id,recipe_id,notes&meal_line_id=in.("+lineIds.join(",")+")&order=sort_order.asc",token);
      }
      const customMap:Record<string,any[]>={};
      (mealLines||[]).forEach((line:any)=>{const entry={...line,components:(mealComponents||[]).filter((component:any)=>component.meal_line_id===line.id)};(customMap[line.order_id]||(customMap[line.order_id]=[])).push(entry);});
      if(section==="estoque"){
        const required=await req(URL+"/rest/v1/order_inventory_requirements?select=item_id,remaining_quantity,consumed_quantity,customer_orders!inner(status)&customer_orders.status=in.(confirmado,pago_recebido,em_preparo,saiu_entrega)&limit=1000",token).catch(()=>null);
        setNeeds(Array.isArray(required)&&required.length<1000?required:null)
      }
      setLoaded(true)
      setPersonalizedByOrder(customMap);
      setProducts(p||[]);setFinance(f||[]);setInventoryPurchases(ip||[]);setDeliveries(d||[]);setProduction(b||[]);setCustomerOrders(orders||[]);setCoupons(c||[]);setInventory(i||[]);setMovements(m||[]);setRecipes(r||[]);setRecipeItems(ri||[]);setPurchaseAlerts(a||[]);setSuppliers(s||[]);setComboPrices(comboData||[]);setStockAudit(audit||[]);
      const personalizationConfig=Array.isArray(personalizationData)?personalizationData[0]?.setting_value:null;
      if(personalizationConfig){setPersonalizationPercent(String(Number(personalizationConfig.percent??40)));setPersonalizationEnabled(personalizationConfig.enabled!==false);}
    }catch{
      if(!background)setError("Não foi possível carregar esta área. Tente atualizar novamente.");
    }finally{
      if(!background)setBusy(false);
    }
  }
  useEffect(()=>{
    void load();
    const interval=window.setInterval(()=>{void load(true);},30000);
    return ()=>window.clearInterval(interval);
  },[section]);

  async function markOrderAsDelivered(order:CustomerOrder){
    if(["entregue","concluido","concluida"].includes(order.status))return;
    setBusy(true);setError("");
    try{
      const records:Delivery[]=await req(URL+"/rest/v1/delivery_orders?select=status,meal_quantity&order_id=eq."+order.id,token);
      if(records.some(record=>record.status==="pendente"||record.status==="em_rota")){
        throw new Error("Confirme as entregas agendadas ou em rota antes de finalizar o pedido.");
      }
      const delivered=records.filter(record=>record.status==="entregue")
        .reduce((sum,record)=>sum+Number(record.meal_quantity||0),0);
      const remaining=Math.max(0,Number(order.item_count||0)-delivered);
      if(remaining>0){
        const localDate=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
        await req(URL+"/rest/v1/delivery_orders",token,{
          method:"POST",
          headers:{Prefer:"return=minimal"},
          body:JSON.stringify({
            order_id:order.id,
            customer_name:order.customer_name,
            city:"Juiz de Fora",
            delivery_date:localDate,
            status:"entregue",
            meal_quantity:remaining,
            notes:"Entrega confirmada diretamente na Central de Pedidos e Preparo."
          })
        });
      }
      const updated=await req(URL+"/rest/v1/customer_orders?id=eq."+order.id+"&status=eq."+encodeURIComponent(order.status)+"&item_count=eq."+order.item_count,token,{
        method:"PATCH",
        headers:{Prefer:"return=representation"},
        body:JSON.stringify({status:"entregue"})
      });
      if(updated?.length!==1)throw new Error("Atualize o painel e confira a situação do pedido.");
      await load();
    }catch(e){
      setError("Não foi possível finalizar este pedido. "+(e instanceof Error?e.message:"Tente novamente."));
    }finally{setBusy(false);}
  }

  async function createProductionPlan(order:CustomerOrder){
    setBusy(true);setError("");
    try{
      const personalizedLines=await req(URL+"/rest/v1/customer_order_meal_lines?select=id,display_name,validation_status&order_id=eq."+order.id,token);
      if(order.is_personalized===true&&Array.isArray(personalizedLines)&&personalizedLines.length){
        setError("Plano padrão bloqueado: este pedido possui dieta personalizada. Confira a ficha em Dietas por pedido. O cálculo de matéria-prima e a baixa só podem ser liberados após validar todos os componentes e rendimentos.");
        return;
      }
      const result=await req(URL+"/rest/v1/rpc/create_production_from_order",token,{
        method:"POST",
        body:JSON.stringify({p_order_id:order.id})
      });
      const count=Number(result||0);
      await load();
      setError(count>0
        ? "Foram vinculados "+count+" novo(s) lote(s). Os lotes existentes foram preservados e não houve baixa duplicada."
        : "Os lotes deste pedido já estavam vinculados. A conferência foi atualizada sem criar duplicidades.");
    }catch(e){
      setError(readableError(e,"Não foi possível vincular a produção. Confira as fichas técnicas, o estoque e o status do pedido."));
      await load(true);
    }finally{setBusy(false);}
  }

  async function printOrderProductionSheet(order:CustomerOrder){
    const w=window.open("","_blank");
    if(!w){setError("O navegador bloqueou a ficha. Permita janelas pop-up para imprimir.");return;}
    w.document.write("<p style='font:14px Arial;padding:24px'>Carregando a conferência oficial de estoque e rendimento...</p>");
    const esc=(v:unknown)=>String(v??"").replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]||ch));
    try{
      const personalizedLines=await req(URL+"/rest/v1/customer_order_meal_lines?select=id,display_name,quantity,portion_total_quantity,portion_unit,validation_status,validation_notes,order_item_snapshot&order_id=eq."+order.id+"&order=created_at.asc",token);
      if(order.is_personalized===true&&Array.isArray(personalizedLines)&&personalizedLines.length){
        const ids=personalizedLines.map((x:any)=>x.id);
        const components=await req(URL+"/rest/v1/customer_order_meal_components?select=meal_line_id,sort_order,item_id,recipe_id,component_name_snapshot,quantity_per_portion,total_quantity,unit,notes&meal_line_id=in.("+ids.join(",")+")&order=sort_order.asc",token);
        const totalMeals=personalizedLines.reduce((sum:number,line:any)=>sum+Number(line.quantity||0),0);
        const mealBlocks='<div style="border:1px solid #a7b86a;padding:9px;margin:10px 0;background:#f5f7ef"><b>LOTE DESTA PRODUÇÃO:</b> '+totalMeals+' marmitas · '+personalizedLines.length+' pratos diferentes</div>'+personalizedLines.map((line:any)=>{
          const rows=(components||[]).filter((x:any)=>x.meal_line_id===line.id).map((x:any)=>{
            const source=x.unit==="un"?"Embalagem":x.item_id?"Insumo vinculado":x.recipe_id?"Preparação vinculada":"Manual — sem vínculo automático com estoque";
            return '<tr><td>'+esc(x.component_name_snapshot)+'</td><td>'+esc(Number(x.quantity_per_portion).toLocaleString("pt-BR")+" "+x.unit)+'</td><td>'+esc(Number(x.total_quantity).toLocaleString("pt-BR")+" "+x.unit)+'</td><td>'+esc(source)+'</td></tr>';
          }).join("");
          const total=line.portion_total_quantity===null?"A confirmar":Number(line.portion_total_quantity).toLocaleString("pt-BR")+" "+line.portion_unit;
          const notes=line.validation_notes?'<div class="note"><b>Pendências:</b> '+esc(line.validation_notes)+'</div>':"";
          return '<section class="meal"><h2>'+esc(line.display_name)+'</h2><p>Quantidade: '+Number(line.quantity)+' · Total dos componentes registrados por marmita: <b>'+esc(total)+'</b> · Validação: '+esc(line.validation_status)+'</p><table><thead><tr><th>Componente</th><th>Por marmita</th><th>Total do pedido</th><th>Vínculo</th></tr></thead><tbody>'+rows+'</tbody></table>'+notes+'</section>';
        }).join("");
        const orderItems=Array.isArray(order.items)?order.items:[];
        const missing=orderItems.filter((item:any)=>!personalizedLines.some((line:any)=>String(line.display_name||"").trim().toLocaleLowerCase("pt-BR")===String(item.name||"").trim().toLocaleLowerCase("pt-BR")));
        const missingBlock=missing.length?'<div class="warning"><b>Itens ainda sem ficha personalizada:</b> '+missing.map((x:any)=>esc(x.name||"Item")).join(", ")+'</div>':"";
        w.document.open();
        w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ficha personalizada Nutrifit</title><style>@page{size:A4 portrait;margin:12mm}body{font:11px Arial,sans-serif;color:#111;padding:6px}.brand{display:flex;align-items:center;gap:12px;border-bottom:3px solid #a7b86a;padding-bottom:10px}.brand img{width:52px;height:52px;object-fit:contain}.brand h1{margin:0;font-size:19px}.meta{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:12px 0}.box{border:1px solid #bbb;padding:7px}.meal{break-inside:avoid;border:1px solid #aaa;padding:9px;margin:9px 0}.meal h2{font-size:14px;margin:0 0 5px}.meal p{margin:4px 0 7px}.meal table{width:100%;border-collapse:collapse}.meal th,.meal td{border:1px solid #bbb;padding:5px;text-align:left}.meal th{background:#eee}.note,.warning{margin-top:7px;padding:7px;border:1px solid #e87922;background:#fff7ed}.foot{margin-top:12px;border-top:1px solid #aaa;padding-top:7px;font-size:10px}</style></head><body><header class="brand"><img src="'+window.location.origin+'/images/nutrifit-logo-icon.svg" alt="Nutrifit"><h1>NUTRIFIT — Ficha de dieta personalizada</h1></header><div class="meta"><div class="box"><b>Cliente:</b> '+esc(order.customer_name||"Não informado")+'</div><div class="box"><b>Pedido:</b> '+esc(order.order_code||order.id)+'</div><div class="box"><b>Recebido em:</b> '+new Date(order.created_at).toLocaleString("pt-BR")+'</div><div class="box"><b>Status comercial:</b> '+esc(order.status||"—")+'</div></div>'+missingBlock+mealBlocks+'<div class="foot"><b>Regra de montagem:</b> pesos prontos conforme dieta individual. O total é a soma dos componentes registrados; não completar até peso padrão do cardápio. Esta ficha não calcula matéria-prima nem autoriza baixa de estoque. Iniciar produção permanece bloqueado enquanto houver validação pendente.</div><script>window.onload=()=>setTimeout(()=>window.print(),150);</script></body></html>');
        w.document.close();
        return;
      }
      const [requirements,exceptions]=await Promise.all([
        req(URL+"/rest/v1/order_inventory_requirements?select=item_id,required_quantity,finished_quantity,consumed_quantity,remaining_quantity,yield_rate,inventory_items(name,unit,current_quantity)&order_id=eq."+order.id,token),
        req(URL+"/rest/v1/order_inventory_exceptions?select=order_item_snapshot,issue&order_id=eq."+order.id,token)
      ]);
      const items=Array.isArray(order.items)?order.items:[];
      const rows=items.map(item=>'<tr><td>'+esc(item.name||"Item")+'</td><td>'+esc(item.line||"—")+'</td><td>'+esc(item.weight||"—")+'</td><td>'+Number(item.quantity||0)+'</td><td>☐</td><td>☐</td></tr>').join("");
      const ingredientRows=(requirements||[]).map((x:any)=>{
        const name=x.inventory_items?.name||"Insumo";
        const unit=x.inventory_items?.unit||"";
        const ready=Number(x.finished_quantity||0);
        const raw=Number(x.required_quantity||0);
        const consumed=Number(x.consumed_quantity||0);
        const remaining=Number(x.remaining_quantity??Math.max(0,raw-consumed));
        const stock=Number(x.inventory_items?.current_quantity||0);
        const projected=stock-remaining;
        const shortage=projected<0;
        return '<tr><td>'+esc(name)+'</td><td>'+esc(ready.toLocaleString("pt-BR")+" "+unit)+'</td><td>'+esc(raw.toLocaleString("pt-BR")+" "+unit)+(Number(x.yield_rate||1)<1?'<small> · rendimento '+esc((Number(x.yield_rate)*100).toLocaleString("pt-BR"))+'%</small>':'')+'</td><td>'+esc(consumed.toLocaleString("pt-BR")+" "+unit)+'</td><td>'+esc(remaining.toLocaleString("pt-BR")+" "+unit)+'</td><td>'+esc(stock.toLocaleString("pt-BR")+" "+unit)+'</td><td style="font-weight:bold;color:'+(shortage?'#c2410c':'#3f6212')+'">'+esc(projected.toLocaleString("pt-BR")+" "+unit)+'</td><td>'+esc(shortage?"Comprar "+Math.abs(projected).toLocaleString("pt-BR")+" "+unit:"Saldo suficiente")+'</td></tr>';
      }).join("");
      const exceptionRows=(exceptions||[]).map((x:any)=>'<li>'+esc(x.order_item_snapshot?.name||"Item do pedido")+' '+esc(x.order_item_snapshot?.weight||"")+' — '+esc(x.issue)+'</li>').join("");
      const exceptionBlock=exceptionRows?'<div class="warning"><b>Itens sem ficha técnica — produção bloqueada</b><ul>'+exceptionRows+'</ul></div>':'';
      w.document.open();
      w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ficha de produção Nutrifit</title><style>@page{size:A4 portrait;margin:12mm}body{font:12px Arial,sans-serif;color:#111;padding:8px}.brand{display:flex;align-items:center;gap:14px;padding-bottom:12px;border-bottom:3px solid #a7b86a;margin-bottom:12px}.brand img{width:58px;height:58px;object-fit:contain;display:block}.brand-copy h1{margin:0 0 4px;font-size:20px}.brand-copy small{font-size:11px;color:#444}.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0}.box{border:1px solid #bbb;padding:8px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #bbb;padding:4px;text-align:left;overflow-wrap:anywhere}tr{break-inside:avoid}th{background:#eee}small{display:block;color:#666;font-size:9px}.warning{margin-top:12px;padding:9px;border:1px solid #e87922;background:#fff7ed}.warning ul{margin:6px 0 0;padding-left:18px}.checks{margin-top:16px;line-height:2}</style></head><body><header class="brand"><img src="'+window.location.origin+'/images/nutrifit-logo-icon.svg" alt="Logo Nutrifit"><div class="brand-copy"><h1>NUTRIFIT — Ficha de produção</h1><small>Conferência oficial de pedido, matéria-prima e rendimento</small></div></header><div class="meta"><div class="box"><b>Cliente</b><br>'+esc(order.customer_name||"Não informado")+'</div><div class="box"><b>Pedido</b><br>'+esc(order.order_code||order.id)+'</div><div class="box"><b>Recebido em</b><br>'+new Date(order.created_at).toLocaleString("pt-BR")+'</div><div class="box"><b>Status do pedido</b><br>'+esc(order.status||"—")+'</div></div><b>Itens solicitados</b><table><thead><tr><th>Prato</th><th>Linha</th><th>Peso/Composição</th><th>Qtd.</th><th>Preparado</th><th>Conferido</th></tr></thead><tbody>'+rows+'</tbody></table>'+exceptionBlock+'<h2 style="margin-top:20px">Conferência de insumos e saldo projetado</h2><table><thead><tr><th>Insumo</th><th>Peso pronto previsto</th><th>Matéria-prima total</th><th>Já baixado</th><th>Falta consumir</th><th>Estoque agora</th><th>Saldo após pedido</th><th>Conferência</th></tr></thead><tbody>'+ingredientRows+'</tbody></table><div class="checks"><b>Conferência final</b><br>☐ Quantidades conferidas<br>☐ Etiquetas conferidas<br>☐ Pedido completo<br>☐ Baixa automática registrada ao iniciar o preparo</div><p><small>Valores consultados diretamente dos requisitos do pedido no banco. O estoque atual já considera as baixas anteriores. A impressão não altera o estoque; a baixa automática ocorre quando o pedido entra em "em preparo".</small></p><script>window.onload=()=>{const logo=document.querySelector(".brand img");let didPrint=false;const print=()=>{if(didPrint)return;didPrint=true;setTimeout(()=>window.print(),120);};if(!logo||logo.complete){print();}else{logo.onload=print;logo.onerror=print;setTimeout(print,1800);}}</script></body></html>');
      w.document.close();
    }catch(e){
      w.close();
      setError(readableError(e,"Não foi possível carregar a conferência oficial do pedido. Atualize os requisitos e tente novamente."));
    }
  }

  async function printDailyProductionSheet(){
    const pad=(n:number)=>String(n).padStart(2,"0");
    const todayKey=productionDate||(()=>{const now=new Date();return now.getFullYear()+"-"+pad(now.getMonth()+1)+"-"+pad(now.getDate());})();
    const localDateKey=(value:string)=>{const d=new Date(value);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());};
    const cancelled=(status:string)=>["cancelado","cancelada","cancelled"].includes(String(status||"").toLowerCase());
    const dailyOrders=customerOrders.filter(order=>!cancelled(order.status)&&(
      localDateKey(order.created_at)===todayKey ||
      deliveries.some(d=>d.order_id===order.id&&String(d.delivery_date||"").slice(0,10)===todayKey)
    )).sort((a,b)=>(a.customer_name||"").localeCompare(b.customer_name||"","pt-BR"));
    if(!dailyOrders.length){
      setError("Não há pedidos cadastrados ou entregas programadas para hoje na Central de Produção.");
      return;
    }
    const w=window.open("","_blank");
    if(!w){setError("O navegador bloqueou a impressão. Permita janelas pop-up para imprimir a produção do dia.");return;}
    w.document.write("<p style='font:14px Arial;padding:24px'>Consolidando fichas técnicas, rendimentos, baixas e saldos...</p>");
    const esc=(v:unknown)=>String(v??"").replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]||ch));
    const norm=(v:string)=>v.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    try{
      const ids=dailyOrders.map(o=>o.id).join(",");
      const [requirements,exceptions,personalizedLines]=await Promise.all([
        req(URL+"/rest/v1/order_inventory_requirements?select=order_id,item_id,required_quantity,finished_quantity,consumed_quantity,remaining_quantity,yield_rate,inventory_items(name,unit,current_quantity)&order_id=in.("+ids+")",token),
        req(URL+"/rest/v1/order_inventory_exceptions?select=order_id,order_item_snapshot,issue&order_id=in.("+ids+")",token),
        req(URL+"/rest/v1/customer_order_meal_lines?select=id,order_id,display_name,quantity,portion_total_quantity,portion_unit,validation_status,validation_notes&order_id=in.("+ids+")&order=created_at.asc",token)
      ]);
      const allPersonalizedLines=(personalizedLines||[]) as any[];
      const productionEligibleLines=allPersonalizedLines.filter((line:any)=>String(line.validation_status||"").toLowerCase()==="validada");
      const blockedPersonalizedLines=allPersonalizedLines.filter((line:any)=>!["validada","produzida"].includes(String(line.validation_status||"").toLowerCase()));
      const producedPersonalizedLines=allPersonalizedLines.filter((line:any)=>String(line.validation_status||"").toLowerCase()==="produzida");
      const productionLineIds=productionEligibleLines.map((line:any)=>line.id);
      const personalizedComponents=productionLineIds.length?await req(URL+"/rest/v1/customer_order_meal_components?select=meal_line_id,component_name_snapshot,quantity_per_portion,total_quantity,unit,item_id,recipe_id&meal_line_id=in.("+productionLineIds.join(",")+")",token):[];
      const personalizedOrderIds=new Set(allPersonalizedLines.map((line:any)=>line.order_id));
      const personalizedByOrder=new Map<string,any[]>();
      productionEligibleLines.forEach((line:any)=>{const list=personalizedByOrder.get(line.order_id)||[];list.push(line);personalizedByOrder.set(line.order_id,list);});
      const dishTotals=new Map<string,{name:string;line:string;weight:string;quantity:number}>();
      dailyOrders.forEach(order=>{
        const customLines=personalizedByOrder.get(order.id)||[];
        if(personalizedOrderIds.has(order.id)){
          customLines.forEach((line:any)=>{
            const name=String(line.display_name||"Refeição personalizada").trim();
            const lineLabel="Dieta individual";
            const weight=line.portion_total_quantity===null?"Peso parcial — conferir componentes":Number(line.portion_total_quantity).toLocaleString("pt-BR")+" "+line.portion_unit+" (soma dos componentes)";
            const quantity=Number(line.quantity||0);
            const key=[norm(name),norm(lineLabel),norm(weight)].join("|");
            const previous=dishTotals.get(key)||{name,line:lineLabel,weight,quantity:0};
            previous.quantity+=quantity;dishTotals.set(key,previous);
          });
        }else{
          const items=Array.isArray(order.items)?order.items:[];
          items.forEach(item=>{
            const name=String(item.name||"Item sem nome").trim();
            const line=String(item.line||"—").trim();
            const weight=String(item.weight||"—").trim();
            const quantity=Number(item.quantity||0);
            const key=[norm(name),norm(line),norm(weight)].join("|");
            const previous=dishTotals.get(key)||{name,line,weight,quantity:0};
            previous.quantity+=quantity;dishTotals.set(key,previous);
          });
        }
      });
      const personalizedComponentTotals=new Map<string,{name:string;unit:string;total:number;source:string}>();
      (personalizedComponents||[]).forEach((component:any)=>{
        const name=String(component.component_name_snapshot||"Componente").trim();
        const unit=String(component.unit||"");
        const key=norm(name)+"|"+norm(unit);
        const source=component.item_id?"Insumo vinculado":component.recipe_id?"Preparação vinculada":"Manual — sem vínculo de estoque";
        const previous=personalizedComponentTotals.get(key)||{name,unit,total:0,source};
        previous.total+=Number(component.total_quantity||0);
        if(previous.source!==source)previous.source="Com vínculo misto";
        personalizedComponentTotals.set(key,previous);
      });
      const ingredientTotals=new Map<string,{name:string;unit:string;ready:number;required:number;consumed:number;remaining:number;stock:number;yieldRate:number}>();
      (requirements||[]).forEach((x:any)=>{
        const itemId=String(x.item_id);
        const previous=ingredientTotals.get(itemId)||{
          name:x.inventory_items?.name||"Insumo",
          unit:x.inventory_items?.unit||"",
          ready:0,required:0,consumed:0,remaining:0,
          stock:Number(x.inventory_items?.current_quantity||0),
          yieldRate:Number(x.yield_rate||1)
        };
        previous.ready+=Number(x.finished_quantity||0);
        previous.required+=Number(x.required_quantity||0);
        previous.consumed+=Number(x.consumed_quantity||0);
        previous.remaining+=Number(x.remaining_quantity??Math.max(0,Number(x.required_quantity||0)-Number(x.consumed_quantity||0)));
        previous.stock=Number(x.inventory_items?.current_quantity??previous.stock);
        previous.yieldRate=Math.min(previous.yieldRate,Number(x.yield_rate||1));
        ingredientTotals.set(itemId,previous);
      });
      const orderRows=dailyOrders.map(order=>{
        const items=Array.isArray(order.items)?order.items:[];
        const notes=personalizedOrderIds.has(order.id)?"Dieta personalizada — somente linhas validadas entram nos totais de produção.":(order.notes||"—");
        const quantity=personalizedOrderIds.has(order.id)?(personalizedByOrder.get(order.id)||[]).reduce((n,x)=>n+Number(x.quantity||0),0):items.reduce((n,x)=>n+Number(x.quantity||0),0);
        return '<tr><td>'+esc(order.customer_name||"Cliente sem nome")+'</td><td>'+esc(order.order_code||order.id.slice(0,8))+'</td><td>'+quantity+'</td><td>'+esc(order.status||"Recebido")+'</td><td>'+esc(notes)+'</td></tr>';
      }).join("");
      const dishRows=[...dishTotals.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")).map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.line)+'</td><td>'+esc(x.weight)+'</td><td>'+x.quantity+'</td><td>☐</td></tr>').join("");
      const personalizedRows=[...personalizedComponentTotals.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")).map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.total.toLocaleString("pt-BR")+" "+x.unit)+'</td><td>'+esc(x.source)+'</td></tr>').join("");
      const personalizedBlock=personalizedRows?'<section class="section"><h2>3. Componentes prontos das dietas personalizadas — sem estimativa de matéria-prima</h2><table><thead><tr><th>Componente</th><th>Total pronto solicitado</th><th>Vínculo</th></tr></thead><tbody>'+personalizedRows+'</tbody></table></section>':"";
      const ingredientRows=[...ingredientTotals.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")).map(x=>{
        const projected=x.stock-x.remaining;
        const shortage=projected<0;
        return '<tr><td>'+esc(x.name)+'</td><td>'+esc(x.ready.toLocaleString("pt-BR")+" "+x.unit)+'</td><td>'+esc(x.required.toLocaleString("pt-BR")+" "+x.unit)+(x.yieldRate<1?'<small>Rendimento '+esc((x.yieldRate*100).toLocaleString("pt-BR"))+'%</small>':'')+'</td><td>'+esc(x.consumed.toLocaleString("pt-BR")+" "+x.unit)+'</td><td>'+esc(x.remaining.toLocaleString("pt-BR")+" "+x.unit)+'</td><td>'+esc(x.stock.toLocaleString("pt-BR")+" "+x.unit)+'</td><td style="font-weight:bold;color:'+(shortage?'#c2410c':'#3f6212')+'">'+esc(projected.toLocaleString("pt-BR")+" "+x.unit)+'</td><td>'+esc(shortage?"Comprar "+Math.abs(projected).toLocaleString("pt-BR")+" "+x.unit:"Saldo suficiente")+'</td></tr>';
      }).join("");
      const blockedPersonalizedRows=blockedPersonalizedLines.map((line:any)=>'<li><b>'+esc(line.display_name||"Refeição personalizada")+'</b> — '+Number(line.quantity||0)+' unidade(s) · '+esc(String(line.validation_status||"pendente").toLowerCase()==="pendente"?"Pendente de validação":"Bloqueada")+': '+esc(line.validation_notes||"Ficha não validada para produção.")+'</li>').join("");
      const blockedPersonalizedBlock=blockedPersonalizedRows?'<div class="note"><b>Dietas personalizadas pendentes/bloqueadas — excluídas dos totais e da lista de produção</b><ul>'+blockedPersonalizedRows+'</ul></div>':'';
      const producedPersonalizedRows=producedPersonalizedLines.map((line:any)=>'<li><b>'+esc(line.display_name||"Refeição personalizada")+'</b> — '+Number(line.quantity||0)+' unidade(s) já produzidas</li>').join("");
      const producedPersonalizedBlock=producedPersonalizedRows?'<div class="note"><b>Dietas personalizadas já produzidas — fora dos totais pendentes</b><ul>'+producedPersonalizedRows+'</ul></div>':'';
      const exceptionRows=(exceptions||[]).map((x:any)=>'<li>'+esc(x.order_item_snapshot?.name||"Item do pedido")+(personalizedOrderIds.has(x.order_id)?" — ":" "+esc(x.order_item_snapshot?.weight||"")+" — ")+esc(x.issue)+'</li>').join("");
      const exceptionBlock=exceptionRows?'<div class="note"><b>Itens sem ficha técnica vinculada — produção bloqueada</b><ul>'+exceptionRows+'</ul></div>':'';
      const totalMeals=[...dishTotals.values()].reduce((n,x)=>n+x.quantity,0);
      w.document.open();
      w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Produção diária Nutrifit</title><style>@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font:10px Arial,sans-serif;color:#171717;margin:0}.brand{display:flex;align-items:center;gap:12px;border-bottom:3px solid #a7b83f;padding:0 0 10px;margin-bottom:12px}.brand img{width:54px;height:54px;object-fit:contain}.brand h1{font-size:19px;margin:0 0 4px}.brand small{color:#555}.summary{display:flex;gap:8px;margin:12px 0}.metric{border:1px solid #bbb;border-radius:6px;padding:8px;flex:1}.metric b{display:block;font-size:17px;margin-top:3px}.section{margin-top:14px}h2{font-size:12px;margin:0 0 7px;color:#333}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #bbb;padding:5px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#edf0e4;font-size:9px}tr{break-inside:avoid}.note{margin-top:12px;padding:8px;border-left:3px solid #ef5a00;background:#f7f7f7;font-size:9px}.note ul{margin:5px 0 0;padding-left:16px}.footer{margin-top:12px;border-top:1px solid #bbb;padding-top:6px;color:#555;font-size:8px}small{display:block;color:#666;font-size:8px}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><header class="brand"><img src="'+window.location.origin+'/images/nutrifit-logo-icon.svg" alt="Logo oficial Nutrifit"><div><h1>NUTRIFIT — Ordem geral de produção</h1><small>Produção e conferência diária · '+todayKey.split("-").reverse().join("/")+'</small></div></header><div class="summary"><div class="metric">Pedidos do dia<b>'+dailyOrders.length+'</b></div><div class="metric">Marmitas previstas<b>'+totalMeals+'</b></div><div class="metric">Pratos diferentes<b>'+dishTotals.size+'</b></div></div><section class="section"><h2>1. Pedidos por cliente</h2><table><thead><tr><th style="width:22%">Cliente</th><th style="width:12%">Pedido</th><th style="width:9%">Qtd.</th><th style="width:17%">Status</th><th>Observações</th></tr></thead><tbody>'+orderRows+'</tbody></table></section><section class="section"><h2>2. Produção consolidada por prato</h2><table><thead><tr><th>Prato</th><th style="width:17%">Linha</th><th style="width:15%">Peso</th><th style="width:10%">Total</th><th style="width:13%">Conferido</th></tr></thead><tbody>'+dishRows+'</tbody></table></section>'+blockedPersonalizedBlock+producedPersonalizedBlock+personalizedBlock+'<section class="section"><h2>4. Insumos, rendimento e saldo projetado — somente pedidos padrão com ficha válida</h2><table><thead><tr><th>Insumo</th><th>Peso pronto previsto</th><th>Matéria-prima total</th><th>Já baixado</th><th>Falta consumir</th><th>Estoque agora</th><th>Saldo após pedidos</th><th>Conferência</th></tr></thead><tbody>'+ingredientRows+'</tbody></table></section>'+exceptionBlock+'<div class="note"><b>Atenção:</b> os requisitos são lidos diretamente do banco e já aplicam os rendimentos cadastrados. O estoque atual já reflete as baixas anteriores; o saldo projetado desconta somente o que ainda falta consumir. Itens sem ficha técnica são sinalizados e não recebem baixa estimada. Esta impressão não altera o estoque.</div><div class="footer">Nutrifit · Documento operacional para impressão e conferência interna.</div><script>window.onload=()=>{const logo=document.querySelector(".brand img");let done=false;const go=()=>{if(done)return;done=true;setTimeout(()=>window.print(),150);};if(!logo||logo.complete)go();else{logo.onload=go;logo.onerror=go;setTimeout(go,1800);}}</script></body></html>');
      w.document.close();
    }catch(e){
      w.close();
      setError(readableError(e,"Não foi possível carregar os requisitos oficiais dos pedidos do dia. Atualize a Central de Produção e tente novamente."));
    }
  }

  async function addSupplier(){
    if(!supplierForm.name.trim())return;
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/suppliers",token,{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({name:supplierForm.name.trim(),contact_name:supplierForm.contact_name.trim()||null,whatsapp:supplierForm.whatsapp.trim()||null,email:supplierForm.email.trim()||null,active:true})});
      setSupplierForm({name:"",contact_name:"",whatsapp:"",email:""});await load();
    }catch{setError("Não foi possível cadastrar o fornecedor. Confira se o nome já existe.");}
    finally{setBusy(false);}
  }
  async function toggleSupplier(s:Supplier){
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/suppliers?id=eq."+s.id,token,{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({active:!s.active})});
      if(purchaseSupplier===s.name&&s.active)setPurchaseSupplier("Todos os fornecedores");
      await load();
    }catch{setError("Não foi possível alterar o fornecedor.");}
    finally{setBusy(false);}
  }

  async function addStockItem(){
    if(!stockForm.name.trim())return;
    setBusy(true);
    try{
      await req(URL+"/rest/v1/inventory_items",token,{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({name:stockForm.name.trim(),category:stockForm.category,unit:stockForm.unit,minimum_quantity:Number(stockForm.minimum_quantity||0),average_cost:Number(stockForm.average_cost||0),supplier:stockForm.supplier||null})});
      setStockForm({name:"",category:"insumo",unit:"kg",minimum_quantity:"0",average_cost:"0",supplier:""});await load();
    }catch{setError("Não foi possível cadastrar o insumo.");}finally{setBusy(false);}
  }
  async function deleteStockItem(item:InventoryItem){
    if(!window.confirm('Excluir o insumo "'+item.name+'"? Esta ação só deve ser usada para um cadastro inserido por engano e não pode ser desfeita.'))return;
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/inventory_items?id=eq."+item.id,token,{method:"DELETE",headers:{Prefer:"return=minimal"}});
      await load();
    }catch{
      setError('Não foi possível excluir "'+item.name+'". Este insumo provavelmente já possui histórico ou está vinculado a uma ficha técnica, compra, inventário ou produção. Nesse caso, use "Desativar".');
    }finally{setBusy(false);}
  }
  async function toggleStockItem(item:InventoryItem){
    const action=item.active?"desativar":"reativar";
    if(!window.confirm((item.active?'Desativar':'Reativar')+' o insumo "'+item.name+'"?'))return;
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/inventory_items?id=eq."+item.id,token,{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({active:!item.active})});
      await load();
    }catch{
      setError('Não foi possível '+action+' o insumo.');
    }finally{setBusy(false);}
  }

  async function addPurchase(){
    if(!purchaseForm.item_id||!purchaseForm.quantity||!purchaseForm.unit_cost)return;
    setBusy(true);setError("");
    try{
      const stockUnit=inventory.find(x=>x.id===purchaseForm.item_id)?.unit||purchaseForm.purchase_unit;
      let stockQuantity=Number(purchaseForm.quantity);
      let stockUnitCost=Number(purchaseForm.unit_cost);
      if(stockUnit==="g"&&purchaseForm.purchase_unit==="kg"){stockQuantity*=1000;stockUnitCost/=1000;}
      else if(stockUnit==="kg"&&purchaseForm.purchase_unit==="g"){stockQuantity/=1000;stockUnitCost*=1000;}
      else if(stockUnit!==purchaseForm.purchase_unit){throw new Error("Unidade de compra incompatível com a unidade cadastrada no estoque.");}
      const purchaseNote=[purchaseForm.notes.trim(),`Informado na compra: ${purchaseForm.quantity} ${purchaseForm.purchase_unit} a ${money(Number(purchaseForm.unit_cost))}/${purchaseForm.purchase_unit}. Conversão registrada em ${stockQuantity} ${stockUnit}.`].filter(Boolean).join(" · ");
      await req(URL+"/rest/v1/rpc/register_inventory_purchase",token,{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({
        p_item_id:purchaseForm.item_id,
        p_quantity:stockQuantity,
        p_unit_cost:stockUnitCost,
        p_supplier_id:purchaseForm.supplier_id||null,
        p_is_promotion:purchaseForm.is_promotion,
        p_notes:purchaseNote||null,
        p_order_id:purchaseForm.order_id||null,
        p_invoice_number:purchaseForm.invoice_number.trim()||null
      })});
      setPurchaseForm({item_id:"",quantity:"",purchase_unit:"kg",unit_cost:"",supplier_id:"",order_id:"",invoice_number:"",is_promotion:false,notes:""});
      await load();
    }catch(e){setError(readableError(e,"Não foi possível registrar a compra e vincular a entrada ao pedido/nota."));}
    finally{setBusy(false);}
  }
  async function addMovement(){
    if(!movementForm.item_id||!Number.isFinite(Number(movementForm.quantity))||Number(movementForm.quantity)<=0){setError("Selecione um insumo e informe uma quantidade positiva.");return;}
    if(movementForm.movement_type==="entrada"&&!confirm("Registrar entrada sem compra? Se houver nota, use Registrar compra para evitar duplicidade."))return;
    if(!movementForm.reason.trim()){setError("Informe o motivo da movimentação para manter o histórico auditável.");return;}
    setBusy(true);setError("");
    try{
      const referenceType=movementForm.order_id?"customer_order":movementForm.movement_type==="consumo"?"general_consumption":movementForm.movement_type==="perda"?"loss":movementForm.movement_type==="ajuste"?"adjustment":null;
      await req(URL+"/rest/v1/inventory_movements",token,{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({
        item_id:movementForm.item_id,
        movement_type:movementForm.movement_type,
        quantity:Number(movementForm.quantity),
        unit_cost:movementForm.unit_cost?Number(movementForm.unit_cost):null,
        reason:movementForm.reason||null,
        reference_type:referenceType,
        reference_id:movementForm.order_id||null
      })});
      setMovementForm({item_id:"",movement_type:"entrada",quantity:"",unit_cost:"",reason:"",order_id:""});await load();
    }catch(e){setError(readableError(e,"Não foi possível registrar a movimentação. Verifique o estoque e o vínculo com o pedido."));}finally{setBusy(false);}
  }
  function readableError(e:unknown,fallback:string){
    const raw=e instanceof Error?e.message:String(e||"");
    try{
      const parsed=JSON.parse(raw);
      const detail=parsed.message||parsed.details||parsed.hint||parsed.error_description;
      return detail?fallback+" Detalhe: "+String(detail):fallback+" Detalhe: "+raw;
    }catch{
      return raw?fallback+" Detalhe: "+raw:fallback;
    }
  }
  async function addRecipe(){
    const name=recipeForm.name.trim();
    const yieldQuantity=Number(recipeForm.yield_quantity);
    if(!name){setError("Informe o nome da ficha técnica.");return;}
    if(!Number.isFinite(yieldQuantity)||yieldQuantity<=0){setError("Informe um rendimento maior que zero.");return;}
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/inventory_recipes",token,{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({name,product_name:recipeForm.product_name.trim()||null,yield_quantity:yieldQuantity,yield_unit:recipeForm.yield_unit||"g"})});
      setRecipeForm({name:"",product_name:"",yield_quantity:"350",yield_unit:"g"});
      await load();
      setError("");
    }catch(e){setError(readableError(e,"Não foi possível salvar a ficha técnica."));}
    finally{setBusy(false);}
  }
  async function addRecipeItem(){
    const quantity=Number(recipeItemForm.quantity);
    if(!recipeItemForm.recipe_id){setError("Selecione a ficha técnica.");return;}
    if(!recipeItemForm.item_id){setError("Selecione o insumo.");return;}
    if(!Number.isFinite(quantity)||quantity<=0){setError("Informe uma quantidade do insumo maior que zero.");return;}
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/inventory_recipe_items",token,{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({recipe_id:recipeItemForm.recipe_id,item_id:recipeItemForm.item_id,quantity})});
      setRecipeItemForm({...recipeItemForm,item_id:"",quantity:""});
      await load();
      setError("");
    }catch(e){setError(readableError(e,"Não foi possível salvar o insumo na ficha técnica."));}
    finally{setBusy(false);}
  }
  function printRecipe(recipe:Recipe){
    const ingredients=recipeItems.filter(x=>x.recipe_id===recipe.id).map(ri=>{
      const item=inventory.find(i=>i.id===ri.item_id);
      return item?{name:item.name,quantity:Number(ri.quantity),unit:item.unit,cost:Number(ri.quantity)*Number(item.average_cost||0)}:null;
    }).filter((x):x is {name:string;quantity:number;unit:string;cost:number}=>Boolean(x));
    const missingCostItems=recipeItems.filter(x=>x.recipe_id===recipe.id).filter(ri=>{const item=inventory.find(i=>i.id===ri.item_id);return !item||!Number.isFinite(Number(item.average_cost))||Number(item.average_cost)<=0;}).map(ri=>inventory.find(i=>i.id===ri.item_id)?.name||"Insumo não encontrado");
    const total=ingredients.reduce((sum,item)=>sum+item.cost,0);
    const fmt=(n:number)=>n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
    const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
    const w=window.open("","_blank");
    if(!w){setError("O navegador bloqueou a impressão. Permita pop-ups para este site e tente novamente.");return;}
    w.document.write("<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'><title>Ficha técnica Nutrifit</title><style>body{font:14px Arial,sans-serif;color:#111;margin:24mm}h1{font-size:22px;margin-bottom:4px}p{color:#444}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border:1px solid #bbb;padding:9px;text-align:left}th{background:#eee}.total{font-weight:bold;margin-top:18px}.warning{border:1px solid #b45309;background:#fff7ed;padding:10px;color:#9a3412}.note{margin-top:28px;font-size:11px;color:#555}</style></head><body><h1>Nutrifit — Ficha técnica</h1><p><b>"+esc(recipe.name)+"</b></p><p>Produto: "+esc(recipe.product_name||"Não informado")+" · Rendimento: "+recipe.yield_quantity+" "+esc(recipe.yield_unit)+"</p><table><thead><tr><th>Insumo</th><th>Quantidade</th><th>Custo estimado</th></tr></thead><tbody>"+ingredients.map(i=>"<tr><td>"+esc(i.name)+"</td><td>"+i.quantity.toLocaleString("pt-BR")+" "+esc(i.unit)+"</td><td>"+fmt(i.cost)+"</td></tr>").join("")+"</tbody></table><p class='total'>Custo estimado dos insumos: "+fmt(total)+"</p>"+(missingCostItems.length?"<p class='warning'><b>Atenção:</b> custo ausente ou zerado para: "+esc(missingCostItems.join(", "))+". O total pode estar subestimado.</p>":"")+"<p class='note'>Estimativa com base no custo médio cadastrado no estoque. Não inclui embalagem, mão de obra, energia, perdas ou outros custos indiretos. Confirme se as unidades de medida são compatíveis.</p><script>window.onload=()=>window.print()</script></body></html>");
    w.document.close();
  }
  async function addProduction(){
    if(!productionForm.recipe_id||!productionForm.quantity)return;
    const qty=Number(productionForm.quantity);
    const recipe=recipes.find(r=>r.id===productionForm.recipe_id);
    const ingredients=recipeItems.filter(x=>x.recipe_id===productionForm.recipe_id);
    if(!recipe||!recipe.active){setError("Não é possível produzir: selecione uma ficha técnica ativa.");return;}
    if(!Number.isFinite(qty)||qty<=0){setError("Informe uma quantidade de produção maior que zero.");return;}
    if(ingredients.length===0){setError("Produção bloqueada: esta ficha técnica não possui insumos cadastrados.");return;}
    // O banco aplica rendimento e valida o estoque real no momento da conclusão.
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/production_batches",token,{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({recipe_id:productionForm.recipe_id,quantity:qty,status:productionForm.status,notes:productionForm.notes||null})});
      setProductionForm({recipe_id:"",quantity:"",status:"planejada",notes:""});await load();
    }catch(e){let detail=e instanceof Error?e.message:"";try{const parsed=JSON.parse(detail);detail=parsed.message||parsed.details||detail;}catch{}setError(detail||"Não foi possível criar a produção.");}finally{setBusy(false);}
  }
  async function updateProductionStatus(id:string,status:string){
    // O banco calcula a matéria-prima com rendimento e bloqueia a conclusão se faltar estoque.
    // A interface não repete uma validação simplificada que poderia ignorar as perdas de preparo.
    setBusy(true);setError("");
    try{await req(URL+"/rest/v1/production_batches?id=eq."+id,token,{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({status})});await load();}
    catch(e){setError(readableError(e,"Não foi possível atualizar a produção. O banco validou o saldo e o rendimento dos insumos."));}
    finally{setBusy(false);}
  }

  async function addProduct(){
    if(!product.name.trim()||!product.price)return;
    setBusy(true);
    try{
      await req(URL+"/rest/v1/catalog_products",token,{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({name:product.name.trim(),category:product.category,line:product.line||null,size_grams:product.size_grams?Number(product.size_grams):null,price:Number(product.price),premium_surcharge:Math.max(0,Number(product.premium_surcharge||0)),description:product.description.trim()||null,image_url:product.image_url.trim()||null,sku:product.sku.trim()||null})});
      setProduct({name:"",category:"marmita",line:"Fit",size_grams:"350",price:"",premium_surcharge:"0",description:"",image_url:"",sku:""});await load();
    }catch{setError("Não foi possível cadastrar o produto.");}finally{setBusy(false);}
  }
  function startProductEdit(p:Product){
    setEditingProduct(p);
    setProduct({name:p.name,category:p.category,line:p.line||"",size_grams:p.size_grams?String(p.size_grams):"",price:String(p.price),premium_surcharge:String(p.premium_surcharge||0),description:p.description||"",image_url:p.image_url||"",sku:p.sku||""});
  }
  function cancelProductEdit(){
    setEditingProduct(null);
    setProduct({name:"",category:"marmita",line:"Fit",size_grams:"350",price:"",premium_surcharge:"0",description:"",image_url:"",sku:""});
  }
  async function saveProduct(){
    if(!editingProduct||!product.name.trim()||!product.price)return;
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/catalog_products?id=eq."+editingProduct.id,token,{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({name:product.name.trim(),category:product.category,line:product.line||null,size_grams:product.size_grams?Number(product.size_grams):null,price:Number(product.price),premium_surcharge:Math.max(0,Number(product.premium_surcharge||0))})});
      cancelProductEdit();await load();
    }catch{setError("Não foi possível atualizar o produto.");}finally{setBusy(false);}
  }
  async function toggleProduct(p:Product){
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/catalog_products?id=eq."+p.id,token,{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({active:!p.active})});
      await load();
    }catch{setError("Não foi possível alterar o status do produto.");}finally{setBusy(false);}
  }
  function startComboEdit(combo:ComboPrice){
    setEditingCombo(combo);
    setComboPriceInput(String(combo.price));
  }
  function cancelComboEdit(){
    setEditingCombo(null);
    setComboPriceInput("");
  }
  async function saveComboPrice(){
    if(!editingCombo||!comboPriceInput.trim())return;
    const price=Number(comboPriceInput.replace(",","."));
    if(!Number.isFinite(price)||price<=0){setError("Informe um preço válido para o combo.");return;}
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/catalog_combos?id=eq."+editingCombo.id,token,{
        method:"PATCH",
        headers:{Prefer:"return=minimal"},
        body:JSON.stringify({price})
      });
      cancelComboEdit();
      await load();
    }catch{setError("Não foi possível atualizar o preço do combo.");}
    finally{setBusy(false);}
  }
  async function toggleComboPrice(combo:ComboPrice){
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/catalog_combos?id=eq."+combo.id,token,{
        method:"PATCH",
        headers:{Prefer:"return=minimal"},
        body:JSON.stringify({active:!combo.active})
      });
      await load();
    }catch{setError("Não foi possível alterar o status do preço.");}
    finally{setBusy(false);}
  }

  async function addFinance(){
    if(!expense.description.trim()||!expense.amount)return;
    setBusy(true);
    try{
      await req(URL+"/rest/v1/financial_transactions",token,{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({type:expense.type,category:expense.category,description:expense.description.trim(),amount:Number(expense.amount),payment_method:expense.payment_method,status:"pago",paid_at:new Date().toISOString()})});
      setExpense({type:"despesa",category:"insumos",description:"",amount:"",payment_method:"Pix"});await load();
    }catch{setError("Não foi possível registrar o lançamento.");}finally{setBusy(false);}
  }
  async function toggleCoupon(c:Coupon){
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/coupons?id=eq."+c.id,token,{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({active:!c.active})});
      await load();
    }catch{setError("Não foi possível alterar o status do cupom.");}finally{setBusy(false);}
  }
  async function deleteCoupon(c:Coupon){
    if(c.uses_count>0){
      if(!window.confirm("Este cupom já foi usado. Ele será desativado para preservar o histórico. Continuar?")) return;
      await toggleCoupon(c);
      return;
    }
    if(!window.confirm("Excluir o cupom "+c.code+" definitivamente?")) return;
    setBusy(true);setError("");
    try{
      await req(URL+"/rest/v1/coupons?id=eq."+c.id,token,{method:"DELETE",headers:{Prefer:"return=minimal"}});
      await load();
    }catch{setError("Não foi possível excluir o cupom.");}finally{setBusy(false);}
  }

  async function savePersonalizationConfig(){
    const percent=Number(personalizationPercent.replace(",","."));
    if(!Number.isFinite(percent)||percent<0||percent>200){setError("Informe um percentual entre 0% e 200%.");return;}
    setBusy(true);setError("");setPersonalizationSaved(false);
    try{
      await req(URL+"/rest/v1/business_settings?on_conflict=setting_key",token,{
        method:"POST",
        headers:{Prefer:"resolution=merge-duplicates,return=minimal"},
        body:JSON.stringify({setting_key:"personalization_surcharge_percent",setting_value:{percent,enabled:personalizationEnabled},updated_at:new Date().toISOString()})
      });
      setPersonalizationPercent(String(percent));setPersonalizationSaved(true);
    }catch(e){setError("Não foi possível salvar a regra de personalização. "+(e instanceof Error?e.message:""));}
    finally{setBusy(false);}
  }

  async function addCoupon(){
    if(!coupon.code.trim()||!coupon.discount_value)return;
    setBusy(true);
    try{
      await req(URL+"/rest/v1/coupons",token,{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({code:coupon.code.trim().toUpperCase(),description:coupon.description||null,discount_type:coupon.discount_type,discount_value:Number(coupon.discount_value),minimum_order_value:Number(coupon.minimum_order_value||0)})});
      setCoupon({code:"",description:"",discount_type:"percent",discount_value:"",minimum_order_value:"0"});await load();
    }catch{setError("Não foi possível criar o cupom.");}finally{setBusy(false);}
  }

  if(section==="produtos")return <div>
    {error&&<div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-[#ef7d18]/30 bg-[#1b120a] p-4 text-sm text-[#f1b06e]" role="alert"><span>{error}</span><button onClick={()=>setError("")} className="shrink-0 rounded-full bg-white/5 px-2 py-1 text-xs font-black">Fechar</button></div>}
    <Panel title="Personalização de pedidos">
      <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <div className="text-sm font-bold text-white/80">Adicional único para pedidos personalizados</div>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-white/45">O percentual é aplicado somente quando o pedido for identificado como personalizado. O preço do cardápio e os adicionais de proteínas especiais continuam separados.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={personalizationEnabled} onChange={e=>{setPersonalizationEnabled(e.target.checked);setPersonalizationSaved(false);}} className="accent-[#a7b86a]"/> Regra ativa</label>
            <div className="w-36">
              <label className="mb-1 block text-xs text-white/45">Percentual (%)</label>
              <input type="number" min="0" max="200" step="0.5" value={personalizationPercent} onChange={e=>{setPersonalizationPercent(e.target.value);setPersonalizationSaved(false);}} className={input}/>
            </div>
          </div>
        </div>
        <button onClick={()=>void savePersonalizationConfig()} disabled={busy} className="rounded-full bg-[#a7b86a] px-5 py-3 text-sm font-black text-black disabled:opacity-50">Salvar regra</button>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        {([{name:"Fit",size:"350 g"},{name:"Performance",size:"450 g"},{name:"Tradicional",size:"500 g"}]).map(line=>{
          const combo=comboPrices.find(c=>c.name.toLocaleUpperCase("pt-BR")===line.name.toLocaleUpperCase("pt-BR")&&Number(c.quantity)===5);
          const base=Number(combo?.price||0);
          const extra=personalizationEnabled?Math.round(base*100*(Number(personalizationPercent)||0)/100)/100:0;
          return <div key={line.name} className="rounded-2xl border border-white/10 bg-white/[.025] p-3">
            <div className="text-xs text-white/45">{line.size}</div>
            <div className="mt-1 flex items-center justify-between gap-2"><b>{line.name}</b><span className="rounded-full bg-white/10 px-3 py-1 text-sm font-black">{personalizationEnabled?((Number(personalizationPercent)||0).toLocaleString("pt-BR")+"%"):"Desativado"}</span></div>
            {combo?<div className="mt-3 text-xs leading-5 text-white/55">Combo de 5: {money(base)}{personalizationEnabled?<><br/>Com personalização: <b className="text-[#b6d76a]">{money(base+extra)}</b></>:<><br/><span className="text-white/35">Adicional desativado</span></>}</div>:<div className="mt-3 text-xs text-white/40">Preço do combo de 5 não cadastrado</div>}
          </div>;
        })}
      </div>
      {personalizationSaved&&<p className="mt-3 text-xs font-bold text-[#a7b86a]" role="status">Regra salva no banco de dados.</p>}
    </Panel>
    <Panel title="Produtos / Cardápio">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <input value={product.name} onChange={e=>setProduct({...product,name:e.target.value})} placeholder="Nome do produto" className={input}/>
      <input value={product.category} onChange={e=>setProduct({...product,category:e.target.value})} placeholder="Categoria" className={input}/>
      <input value={product.line} onChange={e=>setProduct({...product,line:e.target.value})} placeholder="Linha" className={input}/>
      <input value={product.size_grams} onChange={e=>setProduct({...product,size_grams:e.target.value})} placeholder="Gramas / ml" className={input}/>
      <input type="number" step="0.01" value={product.price} onChange={e=>setProduct({...product,price:e.target.value})} placeholder="Preço de venda (R$)" className={input}/>
      <input type="number" min="0" step="0.01" value={product.premium_surcharge} onChange={e=>setProduct({...product,premium_surcharge:e.target.value})} placeholder="Adicional especial por unidade (R$)" className={input}/>
      <input value={product.sku} onChange={e=>setProduct({...product,sku:e.target.value})} placeholder="SKU (opcional)" className={input}/>
      <input value={product.image_url} onChange={e=>setProduct({...product,image_url:e.target.value})} placeholder="Caminho da imagem (ex.: /images/prato.jpg)" className={input}/>
      <textarea value={product.description} onChange={e=>setProduct({...product,description:e.target.value})} placeholder="Descrição exibida no cardápio" rows={2} className={input+" sm:col-span-2"}/>
    </div>
    <div className="mt-3 flex flex-wrap gap-2">
      <button onClick={()=>void (editingProduct?saveProduct():addProduct())} disabled={busy} className="rounded-full bg-[#a7b86a] px-5 py-3 text-sm font-black text-black">{editingProduct?"Salvar alterações":"Cadastrar produto"}</button>
      {editingProduct&&<button onClick={cancelProductEdit} disabled={busy} className="rounded-full border border-white/10 px-5 py-3 text-sm font-bold">Cancelar</button>}
    </div>
    <div className="mt-5 mb-3 rounded-2xl border border-white/10 bg-white/[.025] p-3">
      <label className="mb-2 block text-xs font-black uppercase tracking-wider text-white/45">Pesquisa rápida de produtos e preços</label>
      <div className="relative"><span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40">⌕</span><input value={productSearch} onChange={e=>setProductSearch(e.target.value)} placeholder="Digite o nome do produto..." aria-label="Pesquisar produto e preço" className="w-full rounded-xl border border-white/10 bg-black/20 py-3 pl-10 pr-10 outline-none focus:border-[#a7b86a]/60"/>{productSearch&&<button type="button" onClick={()=>setProductSearch("")} aria-label="Limpar pesquisa" className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-xs text-white/55">×</button>}</div>
      <div className="mt-2 text-xs text-white/40">{products.filter(p=>!productSearch.trim()||[p.name,p.category,p.line||"",p.sku||""].join(" ").toLocaleLowerCase("pt-BR").includes(productSearch.trim().toLocaleLowerCase("pt-BR"))).length} produto(s) encontrado(s)</div>
    </div>
    <Table><thead><tr><Th>Produto</Th><Th>Linha</Th><Th>Tamanho</Th><Th>Preço</Th><Th>Adicional especial</Th><Th>Status</Th><Th>Ações</Th></tr></thead><tbody>{products.filter(p=>!productSearch.trim()||[p.name,p.category,p.line||"",p.sku||""].join(" ").toLocaleLowerCase("pt-BR").includes(productSearch.trim().toLocaleLowerCase("pt-BR"))).map(p=><tr key={p.id} className="border-t border-white/5">
      <Td><b>{p.name}</b><div className="text-xs text-white/35">{p.category}</div></Td>
      <Td>{p.line||"—"}</Td><Td>{p.size_grams?p.size_grams+" g":"—"}</Td><Td>{money(p.price)}</Td>
      <Td>{p.premium_surcharge>0?money(p.premium_surcharge):"—"}</Td>
      <Td>{p.active?"Ativo":"Inativo"}</Td>
      <Td><div className="flex gap-2 whitespace-nowrap">
        <button onClick={()=>startProductEdit(p)} disabled={busy} className="rounded-full border border-white/10 px-3 py-2 text-xs font-bold">Editar</button>
        <button onClick={()=>void toggleProduct(p)} disabled={busy} className="rounded-full border border-[#ef7d18]/30 px-3 py-2 text-xs font-bold text-[#ef7d18]">{p.active?"Desativar":"Ativar"}</button>
      </div></Td>
    </tr>)}</tbody></Table>
  </Panel>
  <Panel title="Preços dos combos e planos">
    <p className="mb-4 text-sm text-white/55">Os valores abaixo alimentam o montador e são conferidos novamente pelo servidor no fechamento do pedido. Alterações são aplicadas ao cardápio após a atualização da página.</p>
    {editingCombo&&<div className="mb-4 rounded-2xl border border-[#f47b0b]/30 bg-[#f47b0b]/[.06] p-4">
      <div className="font-black">Editar {editingCombo.name} • {editingCombo.quantity} marmitas</div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input type="number" min="0.01" step="0.01" value={comboPriceInput} onChange={e=>setComboPriceInput(e.target.value)} placeholder="Novo preço" className={input}/>
        <button onClick={()=>void saveComboPrice()} disabled={busy} className="rounded-full bg-[#a7b86a] px-5 py-3 text-sm font-black text-black">Salvar preço</button>
        <button onClick={cancelComboEdit} disabled={busy} className="rounded-full border border-white/10 px-5 py-3 text-sm font-bold">Cancelar</button>
      </div>
    </div>}
    <Table><thead><tr><Th>Linha</Th><Th>Quantidade</Th><Th>Preço</Th><Th>Tipo</Th><Th>Status</Th><Th>Ações</Th></tr></thead><tbody>{comboPrices.map(combo=><tr key={combo.id} className="border-t border-white/5">
      <Td><b>{combo.name}</b></Td>
      <Td>{combo.quantity} marmitas</Td>
      <Td>{money(combo.price)}</Td>
      <Td>{combo.notes?.startsWith("Plano mensal")?"Plano mensal":"Combo"}</Td>
      <Td>{combo.active?"Ativo":"Inativo"}</Td>
      <Td><div className="flex gap-2 whitespace-nowrap">
        <button onClick={()=>startComboEdit(combo)} disabled={busy} className="rounded-full border border-white/10 px-3 py-2 text-xs font-bold">Editar preço</button>
        <button onClick={()=>void toggleComboPrice(combo)} disabled={busy} className="rounded-full border border-[#ef7d18]/30 px-3 py-2 text-xs font-bold text-[#ef7d18]">{combo.active?"Desativar":"Ativar"}</button>
      </div></Td>
    </tr>)}</tbody></Table>
    {!comboPrices.length&&<p className="mt-3 text-sm text-white/40">Nenhum preço cadastrado.</p>}
  </Panel></div>;
  if(section==="financeiro") {
    const now=new Date(financePeriod==="dec26"?Math.min(Date.now(),end-1):Date.now());
    const cutoff=new Date(now);
    const businessMonth=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit"}).formatToParts(now);
    const year=businessMonth.find(p=>p.type==="year")!.value;
    const month=businessMonth.find(p=>p.type==="month")!.value;
    const monthStart=new Date(`${year}-${month}-01T00:00:00-03:00`);
    if(financePeriod==="dec26")cutoff.setTime(start);else if(financePeriod==="month")cutoff.setTime(monthStart.getTime());
    else cutoff.setDate(cutoff.getDate()-(financePeriod==="all"?36500:Number(financePeriod)));
    const inPeriod=(date:string)=>{const time=new Date(date).getTime();return Number.isFinite(time)&&time<=now.getTime()&&(financePeriod==="all"||time>=cutoff.getTime());};
    const monthLabel=now.toLocaleDateString("pt-BR",{month:"long",year:"numeric",timeZone:"America/Sao_Paulo"});
    // Para lançamentos pagos, o período deve considerar a data efetiva do pagamento.
    // Lançamentos ainda pendentes continuam usando a data em que foram registrados.
    const financeDate=(x:Finance)=>x.status==="pago"?(x.paid_at||x.created_at):x.created_at;
    const inFinancePeriod=(x:Finance)=>inPeriod(financeDate(x));
    const visibleFinance=finance.filter(x=>inFinancePeriod(x)&&[x.description,x.category,x.type,x.status].join(" ").toLowerCase().includes(financeSearch.toLowerCase()));
    const visiblePurchases=inventoryPurchases.filter(x=>inPeriod(x.created_at)&&[x.invoice_number||"",x.notes||"",x.suppliers?.name||"",x.status].join(" ").toLowerCase().includes(financeSearch.toLowerCase()));
    const periodPurchases=inventoryPurchases.filter(x=>inPeriod(x.created_at));
    const sum=(rows:Finance[],type:string)=>rows.filter(x=>x.type===type&&x.status!=="cancelado").reduce((v,x)=>v+Number(x.amount||0),0);
    const revenue=sum(finance.filter(inFinancePeriod), "receita");
    const expenses=sum(finance.filter(inFinancePeriod), "despesa");
    const fees=sum(finance.filter(inFinancePeriod), "taxa");
    const orderTotal=customerOrders.filter(x=>inPeriod(x.created_at)&&x.status!=="cancelado").reduce((v,x)=>v+Number(x.total||0),0);
    const paidOrderTotal=customerOrders.filter(x=>inPeriod(x.created_at)&&x.status==="pago_recebido").reduce((v,x)=>v+Number(x.total||0),0);
    const confirmedReceipts=finance.filter(x=>inFinancePeriod(x)&&x.type==="receita"&&x.status==="pago").reduce((v,x)=>v+Number(x.amount||0),0);
    const paidExpenses=finance.filter(x=>inFinancePeriod(x)&&x.type==="despesa"&&x.status==="pago").reduce((v,x)=>v+Number(x.amount||0),0);
    const purchasesTotal=periodPurchases.filter(x=>x.status==="recebida").reduce((v,x)=>v+Number(x.total_cost||0),0);
    const purchaseCount=periodPurchases.filter(x=>x.status==="recebida").length;
    const pending=finance.filter(x=>inPeriod(x.created_at)&&x.status==="pendente"&&x.type!=="receita").reduce((v,x)=>v+Number(x.amount||0),0);
    const paidFinance=finance.filter(x=>inFinancePeriod(x)&&x.status==="pago");
    const paidRevenue=sum(paidFinance,"receita");
    const paidExpenseTotal=sum(paidFinance,"despesa");
    const paidFeeTotal=sum(paidFinance,"taxa");
    const paidRefunds=sum(paidFinance,"estorno");
    // Estornos reduzem o caixa, independentemente do sinal usado no lançamento.
    const balance=financeTotals(paidFinance).cashBalance;
    const cashLabels = { pessoal: "Pago com dinheiro pessoal", retirada: "Retirada a repor", reposicao: "Reposição de caixa", reembolso: "Reembolso ao sócio", operacao: "Movimentação operacional" };
    // Obrigações acumuladas não se zeram ao trocar o filtro mensal.
    const currentTime = Date.now();
    const asOfToday = finance.filter(x => Date.parse(financeDate(x)) <= currentTime);
    const obligations = cashObligations(asOfToday);
    const cashHistory = asOfToday.filter(x => x.status === "pago" && cashKind(x) !== "operacao")
      .sort((a,b) => Date.parse(financeDate(b)) - Date.parse(financeDate(a))).slice(0, 20);
    const due=sum(finance.filter(x=>inFinancePeriod(x)&&x.status==="pendente"),"receita");
    const logistics=sum(paidFinance.filter(x=>/frete|logística|entrega/i.test(x.category)),"despesa");
    const inputs=sum(paidFinance.filter(x=>/insumo/i.test(x.category)),"despesa");
    // Série temporal calculada com os mesmos filtros e regras de data dos indicadores.
    const chartRecords=[...customerOrders.map(x=>x.created_at),...finance.map(x=>financeDate(x))].filter(Boolean).map(x=>new Date(x).getTime()).filter(Number.isFinite);
    const chartStart=financePeriod==="all"
      ? new Date(chartRecords.length?Math.min(...chartRecords):now.getTime()-6*86400000)
      : new Date(cutoff);
    const chartSpan=Math.max(1,now.getTime()-chartStart.getTime()+1);
    const chartBucketMs=chartSpan/7;
    const chartBuckets=Array.from({length:7},(_,i)=>({label:new Date(chartStart.getTime()+Math.min(chartSpan-1,(i+1)*chartBucketMs-1)).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"}),orders:0,receipts:0,expenses:0}));
    const addToChart=(date:string,value:number,key:"orders"|"receipts"|"expenses")=>{
      const time=new Date(date).getTime();
      if(!Number.isFinite(time)||time<chartStart.getTime()||time>now.getTime())return;
      const index=Math.min(6,Math.max(0,Math.floor((time-chartStart.getTime())/chartBucketMs)));
      chartBuckets[index][key]+=Number(value||0);
    };
    customerOrders.filter(x=>x.status!=="cancelado").forEach(x=>addToChart(x.created_at,x.total,"orders"));
    finance.filter(x=>x.type==="receita"&&x.status==="pago").forEach(x=>addToChart(financeDate(x),x.amount,"receipts"));
    finance.filter(x=>x.type==="despesa"&&x.status==="pago").forEach(x=>addToChart(financeDate(x),x.amount,"expenses"));
    const chartMax=Math.max(1,...chartBuckets.flatMap(x=>[x.orders,x.receipts,x.expenses]));
    const chartPoints=(key:"orders"|"receipts"|"expenses")=>chartBuckets.map((item,index)=>({x:34+index*102,y:178-(item[key]/chartMax)*145,value:item[key]}));
    const chartPath=(key:"orders"|"receipts"|"expenses")=>chartPoints(key).map((p,index)=>(index?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1)).join(" ");
    const chartMoney=(value:number)=>value>=1000?"R$ "+(value/1000).toLocaleString("pt-BR",{maximumFractionDigits:1})+" mil":money(value);
    return <div className="space-y-5">
      {error&&<div className="flex items-start justify-between gap-3 rounded-2xl border border-[#ef7d18]/30 bg-[#1b120a] p-4 text-sm text-[#f1b06e]" role="alert"><span>{error}</span><button onClick={()=>setError("")} className="shrink-0 rounded-full bg-white/5 px-3 py-2 text-xs font-black">Fechar</button></div>}
      <Panel title="Financeiro NutriFit">
        {loaded && <section id="nf360-caixa-e-reembolsos" aria-label="Caixa e reembolsos" className="mb-5 rounded-2xl border border-white/10 bg-[#11150e] p-4 sm:p-5">
          <h2 className="text-lg font-black">Caixa e reembolsos</h2>
          <p className="mt-1 text-sm text-white/60">Dinheiro da empresa e dinheiro pessoal, sem compensar um valor com o outro.</p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="min-w-0 rounded-xl bg-white/5 p-4"><dt className="text-sm text-white/60">Movimento líquido do caixa no período</dt><dd className="mt-2 text-xl font-black">{money(balance)}</dd><p className="mt-1 text-xs text-white/55">Não inclui despesas pagas com dinheiro pessoal. Não é saldo bancário nem contagem física.</p></div>
            <div className="min-w-0 rounded-xl bg-white/5 p-4"><dt className="text-sm text-white/60">NutriFit deve ao sócio</dt><dd className="mt-2 text-xl font-black text-[#d9e5a5]">{money(obligations.reimburse)}</dd><p className="mt-1 text-xs text-white/55">Compras pessoais registradas menos reembolsos registrados.</p></div>
            <div className="min-w-0 rounded-xl bg-white/5 p-4"><dt className="text-sm text-white/60">Falta repor no caixa</dt><dd className="mt-2 text-xl font-black text-[#ffb36b]">{money(obligations.replenish)}</dd><p className="mt-1 text-xs text-white/55">Retiradas temporárias menos reposições registradas.</p></div>
          </dl>
          <p className="mt-3 text-xs text-white/55">Reembolso e reposição são acumulados, sem filtro de período. {finance.length >= 500 ? "Atenção: só os 500 últimos registros foram carregados; os saldos podem estar incompletos." : "Os valores refletem apenas os lançamentos identificados no sistema."}</p>
          <details className="mt-4"><summary className="cursor-pointer text-sm font-bold text-[#d9e5a5]">Ver movimentações identificadas</summary>
            <ul className="mt-2 divide-y divide-white/10">{cashHistory.map(x => <li key={x.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span className="min-w-0 break-words"><b>{cashLabels[cashKind(x)]}</b><span className="block text-xs text-white/55">{new Date(financeDate(x)).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})} · {x.description}</span></span><strong>{money(x.amount)}</strong></li>)}</ul>
            {cashHistory.length === 0 && <p className="mt-2 text-xs text-white/55">Nenhum lançamento classificado encontrado.</p>}
          </details>
        </section>}
        {!loaded?<p role="status">Aguardando dados financeiros.</p>:<section className="nf360-panel"><h2>Fluxo de caixa</h2>
        <dl>{[["Contratado",orderTotal],["Recebido",confirmedReceipts],["A receber lançado",due],["Despesas pagas",paidExpenses],["Saldo do período",balance],["Fretes e logística pagos",logistics],["Insumos pagos",inputs]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{money(Number(v))}</dd></div>)}</dl>
        <small>Fretes e insumos já estão nas despesas. O saldo inclui taxas e estornos. Compras não equivalem ao custo consumido.</small><a href="/admin/custos">Consultar custos de produção e margens por pedido</a></section>}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <input value={financeSearch} onChange={e=>setFinanceSearch(e.target.value)} placeholder="Buscar descrição, fornecedor ou categoria..." className={input}/>
          <select aria-label="Período financeiro" value={financePeriod} onChange={e=>setFinancePeriod(e.target.value)} className={input+" sm:max-w-[220px]"}><option value="dec26">Dezembro de 2026</option><option value="month">Mês atual — {monthLabel}</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="all">Todo o histórico</option></select>
        </div>
        <section className="mb-5 overflow-hidden rounded-2xl border border-white/10 bg-[#11150e] p-4 sm:p-5" aria-label="Evolução financeira no período">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-base font-black text-white sm:text-lg">Evolução financeira</h3><p className="mt-1 text-xs text-white/45">Comparativo dos valores ao longo do período selecionado</p></div>
            <span className="rounded-full border border-white/10 px-3 py-1 text-[11px] font-semibold text-white/55">{financePeriod==="dec26"?"Dezembro de 2026":financePeriod==="month"?monthLabel:financePeriod==="all"?"Todo o histórico":"Últimos "+financePeriod+" dias"}</span>
          </div>
          <div className="mb-3 flex flex-wrap gap-x-4 gap-y-2 text-[11px] font-semibold text-white/65">
            <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#ef7d18]"/>Pedidos registrados</span>
            <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#a7b86a]"/>Recebimentos confirmados</span>
            <span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#df6256]"/>Despesas pagas</span>
          </div>
          <div className="w-full overflow-hidden">
            <svg viewBox="0 0 680 220" role="img" aria-label="Gráfico de linhas comparando pedidos registrados, recebimentos confirmados e despesas pagas" className="block h-auto w-full">
              {[0,1,2,3].map((line)=><g key={line}><line x1="30" x2="660" y1={33+line*48} y2={33+line*48} stroke="#ffffff" strokeOpacity=".09" strokeDasharray="3 5"/><text x="24" y={37+line*48} textAnchor="end" fill="#8b8e84" fontSize="10">{Math.round(chartMax*(1-line/3)/1000*10)/10}k</text></g>)}
              <path d={chartPath("orders")} fill="none" stroke="#ef7d18" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d={chartPath("receipts")} fill="none" stroke="#a7b86a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d={chartPath("expenses")} fill="none" stroke="#df6256" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
              {(["orders","receipts","expenses"] as const).map(key=>chartPoints(key).map((point,index)=><circle key={key+"-"+index} cx={point.x} cy={point.y} r="3.5" fill={key==="orders"?"#ef7d18":key==="receipts"?"#a7b86a":"#df6256"} stroke="#10140d" strokeWidth="1.5"/>))}
              {chartBuckets.map((item,index)=><text key={index} x={34+index*102} y="205" textAnchor="middle" fill="#a4a69e" fontSize="10">{item.label}</text>)}
            </svg>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
            <div className="min-w-0"><div className="text-[10px] leading-4 text-white/45">Pedidos</div><b className="block truncate text-xs text-[#ef9a54] sm:text-sm">{chartMoney(chartBuckets.reduce((v,x)=>v+x.orders,0))}</b></div>
            <div className="min-w-0"><div className="text-[10px] leading-4 text-white/45">Recebido</div><b className="block truncate text-xs text-[#b9c989] sm:text-sm">{chartMoney(chartBuckets.reduce((v,x)=>v+x.receipts,0))}</b></div>
            <div className="min-w-0"><div className="text-[10px] leading-4 text-white/45">Despesas</div><b className="block truncate text-xs text-[#df8279] sm:text-sm">{chartMoney(chartBuckets.reduce((v,x)=>v+x.expenses,0))}</b></div>
          </div>
          <p className="mt-3 text-[10px] leading-4 text-white/35">Pedidos usam a data de registro. Recebimentos e despesas usam a data efetiva de pagamento. O gráfico não representa saldo bancário.</p>
        </section>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#151711] p-5 sm:p-6"><div className="text-sm font-bold text-white/55">Valor dos pedidos não cancelados</div><div className="mt-3 break-words text-3xl font-black tracking-tight text-white sm:text-4xl">{money(orderTotal)}</div><div className="mt-2 text-xs text-white/40">Pedidos registrados, não dinheiro recebido</div></div>
          <div className="min-w-0 rounded-2xl border border-[#b2bf78]/30 bg-[#1a1d12] p-5 sm:p-6"><div className="text-sm font-bold text-[#b2bf78]">Pedidos no status pago_recebido</div><div className="mt-3 break-words text-3xl font-black tracking-tight text-white sm:text-4xl">{money(paidOrderTotal)}</div><div className="mt-2 text-xs text-white/50">Somente pedidos neste status; não inclui entregues</div></div>
          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#151711] p-5 sm:p-6"><div className="text-sm font-bold text-white/55">Recebimentos confirmados</div><div className="mt-3 break-words text-3xl font-black tracking-tight text-white sm:text-4xl">{money(confirmedReceipts)}</div><div className="mt-2 text-xs text-white/40">Lançamentos de receita com status pago</div></div>
          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#151711] p-5 sm:p-6"><div className="text-sm font-bold text-white/55">Despesas pagas</div><div className="mt-3 break-words text-3xl font-black tracking-tight text-white sm:text-4xl">{money(paidExpenses)}</div><div className="mt-2 text-xs text-white/40">Somente despesas com status pago</div></div>
          <div className="min-w-0 rounded-2xl border border-white/10 bg-[#151711] p-5 sm:p-6"><div className="text-sm font-bold text-white/55">Despesas e taxas lançadas</div><div className="mt-3 break-words text-3xl font-black tracking-tight text-white sm:text-4xl">{money(expenses+fees)}</div><div className="mt-2 text-xs text-white/40">Todos os lançamentos não cancelados</div></div>
          <div className={"min-w-0 rounded-2xl border p-5 sm:p-6 "+(balance<0?"border-[#ef7d18]/30 bg-[#21170f]":"border-white/10 bg-[#151711]")}><div className="text-sm font-bold text-white/55">Saldo de caixa do período</div><div className="mt-3 break-words text-3xl font-black tracking-tight text-white sm:text-4xl">{money(balance)}</div><div className="mt-2 text-xs text-white/40">Lançamentos pagos, excluindo despesas com dinheiro pessoal. Não equivale ao saldo bancário</div></div>
          <div className="min-w-0 rounded-2xl border border-[#b2bf78]/30 bg-[#1a1d12] p-5 sm:p-6"><div className="text-sm font-bold text-[#b2bf78]">Compras recebidas no estoque</div><div className="mt-3 break-words text-3xl font-black tracking-tight text-white sm:text-4xl">{money(purchasesTotal)}</div><div className="mt-2 text-xs text-white/50">{purchaseCount} compra(s) registrada(s) no período</div></div>
        </div>
        {confirmedReceipts===0&&balance<0&&<div role="status" className="rounded-2xl border border-[#ef7d18]/35 bg-[#ef7d18]/[.08] p-4 text-sm leading-6 text-[#f1b06e]"><b>Conferência necessária:</b> não há recebimentos financeiros confirmados neste período, mas há despesas pagas. O resultado dos lançamentos pagos ficará negativo até que as receitas reais sejam registradas; isso não significa, por si só, que a conta bancária esteja negativa.</div>}
        <p className="text-xs leading-5 text-white/40">Os indicadores consideram até 200 pedidos, 500 lançamentos financeiros e 500 compras carregadas. “Pedidos no status pago_recebido” e “Recebimentos confirmados” vêm de fontes diferentes e não devem ser somados; o valor de um pedido não comprova, por si só, o recebimento.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/[.03] p-4"><div className="text-sm font-bold text-white/60">Contas pendentes lançadas</div><div className="mt-2 text-2xl font-black">{money(pending)}</div><div className="mt-1 text-xs text-white/40">Baseado no status dos lançamentos financeiros</div></div>
          <div className="rounded-2xl border border-[#ef7d18]/25 bg-[#ef7d18]/[.06] p-4"><div className="text-sm font-bold text-[#f1b06e]">Conferência necessária</div><p className="mt-2 text-sm leading-6 text-white/70">Compras do estoque e despesas financeiras aparecem em listas separadas até serem conciliadas. Isso evita somar a mesma compra duas vezes. Confira os registros abaixo antes de fechar o caixa.</p></div>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-black">Lançamentos financeiros</h3><span className="rounded-full border border-white/10 px-3 py-1 text-xs font-bold text-white/60">{visibleFinance.length} registro(s)</span></div>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-white/10"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-white/[.04] text-white/55"><tr><th className="p-4">Data</th><th className="p-4">Tipo / categoria</th><th className="p-4">Descrição</th><th className="p-4">Valor</th><th className="p-4">Status</th></tr></thead><tbody>{visibleFinance.map(x=><tr key={x.id} className="border-t border-white/10"><td className="whitespace-nowrap p-4">{new Date(financeDate(x)).toLocaleDateString("pt-BR")}</td><td className="p-4"><div className="font-bold">{x.type}</div><div className="mt-1 text-xs text-white/45">{x.category}</div></td><td className="max-w-[320px] whitespace-normal break-words p-4">{x.description}</td><td className="whitespace-nowrap p-4 font-black">{money(x.amount)}</td><td className="p-4"><span className="inline-flex rounded-full border border-white/10 px-3 py-1 text-xs font-bold">{x.status}</span></td></tr>)}</tbody></table>{visibleFinance.length===0&&<div className="p-6 text-sm text-white/50">Nenhum lançamento encontrado com esses filtros.</div>}</div>
      </Panel>
      <Panel title="Compras registradas no estoque">
        <p className="mb-4 text-sm leading-6 text-white/55">Este histórico mostra as compras recebidas e os valores registrados na entrada de estoque. Elas ficam separadas do total de despesas até existir conciliação segura com o financeiro.</p>
        <div className="space-y-3 md:hidden">{visiblePurchases.map(x=><article key={x.id} className="min-w-0 rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="text-xs font-semibold text-white/45">{new Date(x.created_at).toLocaleDateString("pt-BR")}</div><h3 className="mt-1 break-words text-base font-black leading-snug">{x.suppliers?.name||"Fornecedor não vinculado"}</h3></div><span className={"shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold "+(x.status==="recebida"?"bg-[#b2bf78]/15 text-[#cbd69b]":x.status==="cancelada"?"bg-red-500/10 text-red-300":"bg-white/10 text-white/60")}>{x.status}</span></div><div className="mt-3 grid grid-cols-2 gap-3"><div className="min-w-0"><div className="text-[10px] font-bold uppercase tracking-wider text-white/40">Documento</div><div className="mt-1 break-words text-sm">{x.invoice_number||"Sem número de documento"}</div></div><div><div className="text-[10px] font-bold uppercase tracking-wider text-white/40">Itens</div><div className="mt-1 text-sm font-semibold">{x.inventory_purchase_items?.length??"—"}</div></div><div className="col-span-2 border-t border-white/10 pt-3"><div className="text-[10px] font-bold uppercase tracking-wider text-white/40">Total da compra</div><div className="mt-1 text-xl font-black text-[#d9e5a5]">{money(x.total_cost)}</div></div></div>{x.notes&&<details className="mt-3 border-t border-white/10 pt-3"><summary className="cursor-pointer list-none text-sm font-bold text-[#b2bf78]">Ver detalhes da compra <span aria-hidden="true">▾</span></summary><p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-white/60">{x.notes}</p></details>}</article>)}{visiblePurchases.length===0&&<div className="rounded-2xl border border-white/10 p-6 text-sm text-white/50">Nenhuma compra encontrada com esses filtros.</div>}</div><div className="hidden overflow-x-auto rounded-2xl border border-white/10 md:block"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-white/[.04] text-white/55"><tr><th className="p-4">Data</th><th className="p-4">Fornecedor</th><th className="p-4">Documento / observações</th><th className="p-4">Itens</th><th className="p-4">Total</th><th className="p-4">Situação</th></tr></thead><tbody>{visiblePurchases.map(x=><tr key={x.id} className="border-t border-white/10 align-top"><td className="whitespace-nowrap p-4">{new Date(x.created_at).toLocaleDateString("pt-BR")}</td><td className="p-4 font-bold">{x.suppliers?.name||"Fornecedor não vinculado"}</td><td className="max-w-[360px] whitespace-normal break-words p-4"><div>{x.invoice_number||"Sem número de documento"}</div>{x.notes&&<details className="mt-2"><summary className="cursor-pointer text-xs font-bold text-[#b2bf78]">Ver detalhes da compra</summary><p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-white/55">{x.notes}</p></details>}</td><td className="p-4">{x.inventory_purchase_items?.length??"—"}</td><td className="whitespace-nowrap p-4 font-black">{money(x.total_cost)}</td><td className="p-4"><span className={"inline-flex rounded-full px-3 py-1 text-xs font-bold "+(x.status==="recebida"?"bg-[#b2bf78]/15 text-[#cbd69b]":x.status==="cancelada"?"bg-red-500/10 text-red-300":"bg-white/10 text-white/60")}>{x.status}</span></td></tr>)}</tbody></table>{visiblePurchases.length===0&&<div className="p-6 text-sm text-white/50">Nenhuma compra encontrada com esses filtros.</div>}</div>
      </Panel>
      <Panel title="Novo lançamento financeiro">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><select value={expense.type} onChange={e=>setExpense({...expense,type:e.target.value})} className={input}><option value="despesa">Despesa</option><option value="receita">Receita</option><option value="taxa">Taxa</option><option value="estorno">Estorno</option></select><input value={expense.category} onChange={e=>setExpense({...expense,category:e.target.value})} placeholder="Categoria" className={input}/><input value={expense.description} onChange={e=>setExpense({...expense,description:e.target.value})} placeholder="Descrição" className={input}/><input type="number" step="0.01" value={expense.amount} onChange={e=>setExpense({...expense,amount:e.target.value})} placeholder="Valor" className={input}/><button onClick={()=>void addFinance()} disabled={busy} className="rounded-full bg-[#ef7d18] px-5 py-3 text-sm font-black text-black disabled:opacity-50">{busy?"Salvando...":"Lançar"}</button></div>
      </Panel>
    </div>;
  }
  async function updateDeliveryStatus(id:string,status:string){
    const previous=deliveries.find(d=>d.id===id)
    if(!previous||previous.status===status||busy)return
    if(previous.order_id&&(previous.status==="entregue"||status==="entregue")){setError("Confirme ou reverta a entrega pelo pedido para conferir o saldo de unidades e o histórico.");return}
    if(!confirm("Alterar entrega de "+previous.status+" para "+status+"?"))return
    setBusy(true);setError("");
    try{
      const changed=await req(URL+"/rest/v1/delivery_orders?id=eq."+id+"&status=eq."+encodeURIComponent(previous.status),token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status})});
      if(changed?.length!==1)throw Error();
      await load();
    }catch{setError("Não foi possível atualizar o status da entrega.");}finally{setBusy(false);}
  }

  if(section==="entregas")return <div>
    {error&&<div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-[#ef7d18]/30 bg-[#1b120a] p-4 text-sm text-[#f1b06e]" role="alert"><span>{error}</span><button onClick={()=>setError("")} className="shrink-0 rounded-full bg-white/5 px-2 py-1 text-xs font-black">Fechar</button></div>}
    <Panel title="Entregas"><div className="mb-4 grid gap-4 sm:grid-cols-4"><Stat label="Pendentes" value={deliveries.filter(x=>x.status==="pendente").length}/><Stat label="Em rota" value={deliveries.filter(x=>x.status==="em_rota").length}/><Stat label="Entregues" value={deliveries.filter(x=>x.status==="entregue").length}/><Stat label="Taxas" value={money(deliveries.reduce((s,x)=>s+Number(x.fee),0))}/></div><Table><thead><tr><Th>Data</Th><Th>Cliente</Th><Th>Bairro</Th><Th>Janela</Th><Th>Status</Th></tr></thead><tbody>{deliveries.map(d=><tr key={d.id} className="border-t border-white/5"><Td>{d.delivery_date?new Date(d.delivery_date+"T12:00:00").toLocaleDateString("pt-BR"):"—"}</Td><Td>{d.customer_name||"—"}<div className="text-xs text-white/35">{d.whatsapp||""}</div></Td><Td>{d.neighborhood||"—"}</Td><Td>{d.delivery_window||"—"}</Td><Td><select value={d.status} onChange={e=>void updateDeliveryStatus(d.id,e.target.value)} disabled={busy} className="rounded-lg bg-white/5 px-2 py-2 text-xs"><option value="pendente">Pendente</option><option value="em_rota">Em rota</option><option value="entregue">Entregue</option><option value="cancelada">Cancelada</option></select></Td></tr>)}</tbody></Table></Panel></div>;
  if(section==="estoque"){
    const plannedProductionByItem=new Map<string,number>();
    production.filter(p=>(p.status==="planejada"||p.status==="em_producao")&&!p.order_id).forEach(p=>{
      const recipe=recipes.find(r=>r.id===p.recipe_id);
      if(!recipe||!Number(recipe.yield_quantity))return;
      recipeItems.filter(ri=>ri.recipe_id===recipe.id).forEach(ri=>{
        const needed=Number(p.quantity||0)*Number(ri.quantity||0);
        plannedProductionByItem.set(ri.item_id,(plannedProductionByItem.get(ri.item_id)||0)+needed);
      });
    });
    const purchasePlans=inventory.filter(i=>i.active).map(item=>{
      const alert=purchaseAlerts.find(a=>a.item_id===item.id);
      const current=Number(item.current_quantity||0);
      const minimum=Number(item.minimum_quantity||0);
      const orderRequired=needs?needs.filter(r=>r.item_id===item.id).reduce((n,r)=>n+Number(r.remaining_quantity),0):Number(alert?.required_quantity||0);
      const plannedProduction=Number(plannedProductionByItem.get(item.id)||0);
      const availableAfterOrders=current-orderRequired;
      const availableAfterAll=availableAfterOrders-plannedProduction;
      const purchaseQuantity=Math.max(0,minimum-availableAfterAll);
      const packSize=Number(item.purchase_pack_size||0);
      const packCost=Number(item.purchase_pack_cost||0);
      const packagesToBuy=packSize>0&&purchaseQuantity>0?Math.ceil(purchaseQuantity/packSize):0;
      const estimatedPurchaseCost=packagesToBuy>0&&packCost>0?packagesToBuy*packCost:purchaseQuantity*Number(item.average_cost||0);
      const priority=availableAfterAll<=0?"Comprar hoje":availableAfterAll<=minimum?"Comprar em breve":"Acompanhar";
      return {
        item_id:item.id,name:item.name,category:item.category,unit:item.unit,
        current_quantity:current,minimum_quantity:minimum,
        required_quantity:orderRequired,shortage_quantity:purchaseQuantity,
        order_count:Number(alert?.order_count||0),status:priority,
        supplier:item.supplier||"Sem fornecedor",
        planned_production_quantity:plannedProduction,
        available_after_orders:availableAfterOrders,
        available_after_all:availableAfterAll,
        purchase_quantity:purchaseQuantity,
        purchase_pack_size:packSize,
        purchase_pack_cost:packCost,
        packages_to_buy:packagesToBuy,
        estimated_purchase_cost:estimatedPurchaseCost
      };
    }).filter(a=>a.purchase_quantity>0);
    const filteredPurchasePlans=purchasePlans.filter(a=>purchaseSupplier==="Todos os fornecedores"||a.supplier===purchaseSupplier);
    const today=purchasePlans.filter(a=>a.status==="Comprar hoje").length;
    const soon=purchasePlans.filter(a=>a.status==="Comprar em breve").length;
    const sufficient=Math.max(0,inventory.filter(x=>x.active).length-purchasePlans.length);
    const inventoryCategories=[...new Set(inventory.map(x=>x.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
    const itemsWithoutMinimum=inventory.filter(x=>x.active&&Number(x.minimum_quantity||0)<=0).length;
    const filteredInventory=inventory.filter(x=>{
      const q=inventorySearch.trim().toLocaleLowerCase("pt-BR");
      const matchesSearch=!q||x.name.toLocaleLowerCase("pt-BR").includes(q)||x.category.toLocaleLowerCase("pt-BR").includes(q)||(x.supplier||"").toLocaleLowerCase("pt-BR").includes(q);
      const matchesCategory=inventoryCategory==="Todas as categorias"||x.category===inventoryCategory||(inventoryCategory==="Combo Five Plus"&&/five plus/i.test([x.name,x.notes].join(" ")));
      return matchesSearch&&matchesCategory;
    });
    const activeFilteredInventory=filteredInventory.filter(x=>x.active);
    const inStockItems=activeFilteredInventory.filter(x=>Number(x.current_quantity)>0);
    const zeroStockItems=activeFilteredInventory.filter(x=>Number(x.current_quantity)<=0);
    const inactiveItems=filteredInventory.filter(x=>!x.active);
    const renderInventorySection=(title:string,items:InventoryItem[],subtitle:string,emptyText:string,accent:"green"|"orange"|"muted"="green")=><div className="mt-4 rounded-2xl border border-white/10 bg-white/[.025] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div><div className="flex items-center gap-2 text-sm font-black">{title}<span className={"rounded-full px-2.5 py-1 text-[10px] font-black "+(accent==="green"?"bg-[#a7b86a]/15 text-[#c4d38c]":accent==="orange"?"bg-[#ef7d18]/15 text-[#f1b06e]":"bg-white/10 text-white/50")}>{items.length}</span></div><div className="mt-1 text-xs text-white/40">{subtitle}</div></div>
      </div>
      {items.length===0?<div className="rounded-xl border border-white/5 bg-black/10 p-4 text-sm text-white/45">{emptyText}</div>:<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{items.map(x=>{
        const qty=Number(x.current_quantity||0);
        const reserved=needs?.filter(r=>r.item_id===x.id).reduce((n,r)=>n+Number(r.remaining_quantity),0)
        const available=reserved==null?null:qty-reserved
        const recent=movements.filter(m=>m.item_id===x.id)
        const amount=(type:string)=>recent.filter(m=>m.movement_type===type).reduce((n,m)=>n+Math.abs(Number(m.quantity)),0).toLocaleString("pt-BR")
        const isReady=qty>0;
        const low=isReady&&qty<=Number(x.minimum_quantity||0);
        const status=!x.active?"Desativado":qty<=0?"Sem estoque":low?"Estoque baixo":"Saldo físico positivo";
        const statusClass=!x.active||qty<=0?"border-white/10 bg-white/5 text-white/50":low?"border-[#ef7d18]/30 bg-[#ef7d18]/10 text-[#f1b06e]":"border-[#a7b86a]/25 bg-[#a7b86a]/10 text-[#c4d38c]";
        return <article key={x.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#10140d]">
          <div className="relative h-36 overflow-hidden bg-[#20251a] sm:h-40">
            <div role="img" aria-label={x.name} title={x.name} className="h-full w-full bg-center bg-no-repeat" style={{backgroundImage:"url("+ (x.image_path ? (x.image_path.startsWith("http") ? x.image_path : URL+"/storage/v1/object/public/inventory-images/"+x.image_path) : "/images/nutrifit-insumos-sprite.svg") +")",backgroundSize:x.image_path?"cover":"400% 400%",backgroundPosition:x.image_path?"center":`${inventoryImage(x).column*100/3}% ${inventoryImage(x).row*100/3}%`}}/>
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0e09]/90 via-transparent to-black/10"/>
            <span className={"absolute left-3 top-3 rounded-full border px-2.5 py-1 text-[10px] font-black "+statusClass}>{status}</span>
            <div className="absolute bottom-3 left-3 right-3">
              <div className="text-[10px] font-bold uppercase tracking-[.14em] text-white/65">{x.category||"Estoque Nutrifit"}</div>
              <h3 className="mt-1 text-lg font-black leading-tight text-white">{x.name}</h3>
            </div>
          </div>
          <div className="p-3.5">
            <div className="flex items-end justify-between gap-3 rounded-xl border border-white/5 bg-black/20 p-3">
              <div><div className="text-[10px] font-bold uppercase tracking-wider text-white/40">Físico</div><div className="mt-1 text-2xl font-black leading-none text-[#c4d38c]">{qty.toLocaleString("pt-BR")} <span className="text-sm font-bold text-white/60">{x.unit}</span></div></div>
              <div className="text-right"><div className="text-[10px] text-white/40">Custo médio</div><div className="mt-1 text-sm font-black">{money(x.average_cost)}</div></div>
            </div>
            <details className="nf360-history"><summary>Saldo e movimentações</summary>
            {reserved==null||available==null?<p>Reservas indisponíveis.</p>:<p>Reservado por demanda {reserved.toLocaleString("pt-BR")} {x.unit} · Disponível {available.toLocaleString("pt-BR")} {x.unit}</p>}
            <p>Mínimo {x.minimum_quantity} {x.unit} · Valor físico {money(qty*Number(x.average_cost))}</p>
            <p>Últimos 100 movimentos gerais · Entradas {amount("entrada")} · Consumo {amount("consumo")} · Perdas {amount("perda")} {x.unit}</p>
            {/five plus/i.test([x.name,x.notes].join(" "))&&<b>Combo Five Plus</b>}</details>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-white/[.035] p-2.5"><div className="text-[10px] text-white/40">Estoque mínimo</div><div className="mt-1 text-sm font-bold">{Number(x.minimum_quantity||0).toLocaleString("pt-BR")} {x.unit}</div></div>
              <div className="rounded-xl bg-white/[.035] p-2.5"><div className="text-[10px] text-white/40">Fornecedor</div><div className="mt-1 truncate text-sm font-bold">{x.supplier||"Não informado"}</div></div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={()=>void toggleStockItem(x)} disabled={busy} className="flex-1 rounded-xl border border-white/10 px-3 py-2.5 text-xs font-bold">{x.active?"Desativar":"Reativar"}</button>
              <button onClick={()=>void deleteStockItem(x)} disabled={busy} className="flex-1 rounded-xl border border-[#ef7d18]/30 px-3 py-2.5 text-xs font-bold text-[#ef9b55]">Excluir</button>
            </div>
          </div>
        </article>;
      })}</div>}
    </div>;
    return <div>
    {error&&<div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-[#ef7d18]/30 bg-[#1b120a] p-4 text-sm text-[#f1b06e]" role="alert"><span>{error}</span><button onClick={()=>setError("")} className="shrink-0 rounded-full bg-white/5 px-2 py-1 text-xs font-black">Fechar</button></div>}
    <Panel title="Estoque e insumos">
    {loaded&&!needs&&<p role="alert">Reservas incompletas. Confira a necessidade de compra por pedido antes de lançar.</p>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label="Itens cadastrados" value={inventory.length}/>
      <Stat label="Comprar agora" value={today}/>
      <Stat label="Estoque baixo" value={inventory.filter(x=>Number(x.current_quantity)>0&&Number(x.current_quantity)<=Number(x.minimum_quantity)).length}/>
      <Stat label="Valor em estoque" value={money(inventory.reduce((s,x)=>s+Number(x.current_quantity)*Number(x.average_cost),0))}/>
    </div>
    <div className="mt-4 rounded-2xl border border-[#a7b86a]/25 bg-[#a7b86a]/[.05] p-4">
      <label className="mb-2 block text-xs font-black uppercase tracking-wider text-[#c4d38c]">Pesquisa rápida de insumos e preços</label>
      <div className="relative"><span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40">⌕</span><input value={priceLookupSearch} onChange={e=>setPriceLookupSearch(e.target.value)} placeholder="Digite o nome do insumo..." aria-label="Pesquisar insumo e custo médio" className="w-full rounded-xl border border-white/10 bg-black/20 py-3 pl-10 pr-10 outline-none focus:border-[#a7b86a]/60"/>{priceLookupSearch&&<button type="button" onClick={()=>setPriceLookupSearch("")} aria-label="Limpar pesquisa" className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-xs text-white/55">×</button>}</div>
      {priceLookupSearch.trim()&&<div className="mt-3 space-y-2">{inventory.filter(x=>[x.name,x.category,x.supplier||""].join(" ").toLocaleLowerCase("pt-BR").includes(priceLookupSearch.trim().toLocaleLowerCase("pt-BR"))).slice(0,12).map(x=><div key={x.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-black/20 px-3 py-2.5"><div className="min-w-0"><div className="truncate text-sm font-bold">{x.name}</div><div className="text-xs text-white/40">{x.category} · {x.unit} · {x.active?"Ativo":"Desativado"}</div></div><div className="shrink-0 text-right"><div className="text-[10px] text-white/40">Custo médio</div><div className="text-sm font-black text-[#c4d38c]">{money(x.average_cost)}/{x.unit}</div></div></div>)}{inventory.filter(x=>[x.name,x.category,x.supplier||""].join(" ").toLocaleLowerCase("pt-BR").includes(priceLookupSearch.trim().toLocaleLowerCase("pt-BR"))).length===0&&<div className="rounded-xl bg-black/20 p-3 text-sm text-white/45">Nenhum insumo encontrado.</div>}</div>}
      <p className="mt-2 text-[10px] text-white/35">Consulta o custo médio atualmente cadastrado; não altera preços nem registra uma nova compra.</p>
    </div>
    <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.025] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><div className="text-sm font-black">Auditoria do livro de estoque</div><div className="mt-1 text-xs text-white/45">Compara o saldo exibido com o saldo reconstruído pelas movimentações desde o marco de auditoria.</div></div>
        <div className={"text-sm font-black "+(stockAudit.length>0&&stockAudit.some(x=>x.audit_status!=="OK")?"text-[#ef7d18]":"text-[#a7b86a]")}>{stockAudit.length>0?stockAudit.filter(x=>x.audit_status==="OK").length+"/"+stockAudit.length+" conciliados":"Auditoria indisponível"}</div>
      </div>
      {stockAudit.length>0&&stockAudit.some(x=>x.audit_status!=="OK")?<div className="mt-3 space-y-1 text-xs text-[#f1b06e]">{stockAudit.filter(x=>x.audit_status!=="OK").map(x=><div key={x.item_id}>{x.name}: diferença de {Number(x.difference).toLocaleString("pt-BR")} {x.unit}</div>)}</div>:stockAudit.length>0?<div className="mt-2 text-xs text-[#a7b86a]">Nenhuma divergência entre o saldo do sistema e o livro de movimentações.</div>:null}
      <div className="mt-2 text-[10px] text-white/35">O marco inicial registra o saldo que já existia no sistema; esta conciliação não substitui uma contagem física dos insumos.</div>
    </div>

    {itemsWithoutMinimum>0&&<div role="status" className="mt-4 rounded-2xl border border-[#ef7d18]/30 bg-[#ef7d18]/[.07] p-4 text-sm leading-6 text-[#f1b06e]"><b>Estoque mínimo a revisar:</b> {itemsWithoutMinimum} item(ns) ativo(s) estão sem um limite mínimo positivo cadastrado. O indicador “Estoque baixo” depende desse limite para alertar antes da falta; revise os parâmetros conforme a necessidade real de cada insumo.</div>}
    <div className="mt-5 grid gap-3 rounded-2xl border border-white/10 bg-white/[.025] p-4 sm:grid-cols-2 lg:grid-cols-7">
      <input value={stockForm.name} onChange={e=>setStockForm({...stockForm,name:e.target.value})} placeholder="Insumo" aria-label="Nome do insumo" className={input}/>
      <input value={stockForm.category} onChange={e=>setStockForm({...stockForm,category:e.target.value})} placeholder="Categoria" aria-label="Categoria do insumo" className={input}/>
      <input value={stockForm.unit} onChange={e=>setStockForm({...stockForm,unit:e.target.value})} placeholder="Unidade" aria-label="Unidade (kg, g, L ou un.)" className={input}/>
      <div className="min-w-0">
        <input type="number" min="0" step="0.001" value={stockForm.minimum_quantity} onChange={e=>setStockForm({...stockForm,minimum_quantity:e.target.value})} placeholder="Estoque mínimo" aria-label="Estoque mínimo" className={input}/>
        <div className="mt-1 px-1 text-[11px] leading-4 text-white/40">Quantidade mínima que deve permanecer no estoque. Ex.: 10 kg.</div>
      </div>
      <div className="min-w-0">
        <input type="number" min="0" step="0.01" value={stockForm.average_cost} onChange={e=>setStockForm({...stockForm,average_cost:e.target.value})} placeholder="Custo médio" aria-label="Custo médio por unidade" className={input}/>
        <div className="mt-1 px-1 text-[11px] leading-4 text-white/40">Custo médio por unidade. Ex.: R$ 18,50/kg.</div>
      </div>
      <select value={stockForm.supplier} onChange={e=>setStockForm({...stockForm,supplier:e.target.value})} className={input}>
        <option value="">Fornecedor (opcional)</option>
        {suppliers.filter(s=>s.active).map(s=><option key={s.id} value={s.name}>{s.name}</option>)}
      </select>
      <button onClick={()=>void addStockItem()} disabled={busy} className="rounded-full bg-[#a7b86a] px-4 py-3 text-sm font-black text-black">Cadastrar insumo</button>
    </div>
    <div id="nf360-compra" tabIndex={-1} className="nf360-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="text-sm font-black">Registrar compra</div><div className="mt-1 text-xs text-white/45">A entrada atualiza o estoque e recalcula automaticamente o custo médio do insumo.</div></div>
        <div className="rounded-full bg-[#a7b86a]/15 px-3 py-1 text-xs font-black text-[#c4d38c]">Compra real</div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select value={purchaseForm.item_id} onChange={e=>{const item=inventory.find(x=>x.id===e.target.value);setPurchaseForm({...purchaseForm,item_id:e.target.value,purchase_unit:item?.unit==="g"?"kg":item?.unit||"kg"});}} className={input}><option value="">Insumo comprado</option>{inventory.filter(x=>x.active).map(x=><option key={x.id} value={x.id}>{x.name} ({x.unit})</option>)}</select>
        <input type="number" step="0.001" value={purchaseForm.quantity} onChange={e=>setPurchaseForm({...purchaseForm,quantity:e.target.value})} placeholder={"Quantidade em "+purchaseForm.purchase_unit} className={input}/>
        <input type="number" step="0.01" value={purchaseForm.unit_cost} onChange={e=>setPurchaseForm({...purchaseForm,unit_cost:e.target.value})} placeholder={"Preço por "+purchaseForm.purchase_unit} className={input}/>
        <select value={purchaseForm.supplier_id} onChange={e=>setPurchaseForm({...purchaseForm,supplier_id:e.target.value})} className={input}><option value="">Fornecedor</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select value={purchaseForm.purchase_unit} onChange={e=>setPurchaseForm({...purchaseForm,purchase_unit:e.target.value})} className={input}><option value="kg">Compra em kg</option><option value="g">Compra em g</option><option value="un">Compra em unidade</option>{!["kg","g","un"].includes(purchaseForm.purchase_unit)&&<option value={purchaseForm.purchase_unit}>Compra em {purchaseForm.purchase_unit}</option>}</select>
        <select value={purchaseForm.order_id} onChange={e=>setPurchaseForm({...purchaseForm,order_id:e.target.value})} className={input}><option value="">Vincular ao pedido (opcional)</option>{customerOrders.filter(o=>["confirmado","pago_recebido","em_preparo","saiu_entrega"].includes(o.status)).map(o=><option key={o.id} value={o.id}>{o.order_code||o.customer_name||"Pedido"} · {o.customer_name||"Cliente"}</option>)}</select>
        <input value={purchaseForm.invoice_number} onChange={e=>setPurchaseForm({...purchaseForm,invoice_number:e.target.value})} placeholder="Número da nota fiscal" className={input}/>
        <input value={purchaseForm.notes} onChange={e=>setPurchaseForm({...purchaseForm,notes:e.target.value})} placeholder="Observação (opcional)" className={input}/>
        <button onClick={()=>void addPurchase()} disabled={busy} className="rounded-full bg-[#a7b86a] px-4 py-3 text-sm font-black text-black">Registrar compra</button>
      </div>
      <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-bold"><input type="checkbox" checked={purchaseForm.is_promotion} onChange={e=>setPurchaseForm({...purchaseForm,is_promotion:e.target.checked})}/><span>Foi comprado em promoção</span></label>
      <div className="mt-4 rounded-xl border border-white/10 bg-black/10 p-3">
        <div className="mb-2 text-sm font-black">Compras recentes vinculadas</div>
        <div className="space-y-2">{inventoryPurchases.slice(0,8).map(p=>{
          const linkedOrder=customerOrders.find(o=>o.id===p.order_id);
          const items=(p.inventory_purchase_items||[]).map(x=>(x.inventory_items?.name||"Insumo")+" · "+Number(x.quantity).toLocaleString("pt-BR")+" "+(x.inventory_items?.unit||"un")).join(", ");
          return <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 py-2 text-xs">
            <div><b>{items||"Compra de insumos"}</b><div className="mt-1 text-white/40">{p.invoice_number?"Nota "+p.invoice_number+" · ":""}{linkedOrder?(linkedOrder.order_code||linkedOrder.customer_name):"Sem pedido específico"} · {new Date(p.created_at).toLocaleDateString("pt-BR")}</div></div>
            <div className="text-right"><b>{money(p.total_cost)}</b><div className="mt-1 text-white/40">{p.financial_transaction_id?"Despesa vinculada":"Sem vínculo financeiro"}</div></div>
          </div>;
        })}{inventoryPurchases.length===0&&<div className="text-xs text-white/40">Nenhuma compra registrada.</div>}</div>
      </div>
      <div className="mt-3 text-xs text-white/45">Toda compra registrada por este formulário gera entrada de estoque, vínculo opcional com pedido e despesa pendente no financeiro. Confirme o pagamento no financeiro quando aplicável.</div>
    </div>
    <div id="nf360-entrada" tabIndex={-1} className="mb-2 text-sm text-white/80">Entradas de compras e notas devem ser lançadas no formulário de compra acima. Use esta movimentação para consumo, perda, devolução ou ajuste e informe sempre o motivo.</div>
    <div className="mt-4 grid gap-3 rounded-2xl border border-white/10 bg-white/[.025] p-4 sm:grid-cols-2 lg:grid-cols-3">
      <select value={movementForm.item_id} onChange={e=>setMovementForm({...movementForm,item_id:e.target.value})} className={input}><option value="">Selecionar insumo</option>{inventory.filter(x=>x.active).map(x=><option key={x.id} value={x.id}>{x.name} ({x.unit})</option>)}</select>
      <select value={movementForm.movement_type} onChange={e=>setMovementForm({...movementForm,movement_type:e.target.value})} className={input}><option value="entrada">Entrada</option><option value="consumo">Consumo</option><option value="perda">Perda</option><option value="ajuste">Ajuste</option><option value="devolucao">Devolução</option></select>
      <select value={movementForm.order_id} onChange={e=>setMovementForm({...movementForm,order_id:e.target.value})} className={input}><option value="">Consumo geral / sem pedido</option>{customerOrders.filter(o=>["confirmado","pago_recebido","em_preparo","saiu_entrega"].includes(o.status)).map(o=><option key={o.id} value={o.id}>{o.order_code||o.customer_name||"Pedido"} · {o.customer_name||"Cliente"}</option>)}</select>
      <input type="number" step="0.001" value={movementForm.quantity} onChange={e=>setMovementForm({...movementForm,quantity:e.target.value})} placeholder="Quantidade" className={input}/>
      <input type="number" step="0.01" value={movementForm.unit_cost} onChange={e=>setMovementForm({...movementForm,unit_cost:e.target.value})} placeholder="Custo unitário" className={input}/>
      <input value={movementForm.reason} onChange={e=>setMovementForm({...movementForm,reason:e.target.value})} placeholder="Motivo / justificativa da movimentação" className={input}/>
      <button onClick={()=>void addMovement()} disabled={busy} className="rounded-full bg-[#ef7d18] px-4 py-3 text-sm font-black text-black">Registrar movimentação</button>
    </div>
    <div className="mt-5 rounded-2xl border border-white/10 bg-white/[.025] p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="text-sm font-black">Insumos cadastrados</div>
          <div className="mt-1 text-xs text-white/40">{inStockItems.length} com estoque · {zeroStockItems.length} zerados · {inactiveItems.length} desativados</div>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row lg:max-w-2xl">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40">⌕</span>
            <input
              value={inventorySearch}
              onChange={e=>setInventorySearch(e.target.value)}
              placeholder="Buscar insumo..."
              aria-label="Buscar insumo"
              className="w-full rounded-xl border border-white/10 bg-black/20 py-3 pl-10 pr-10 outline-none focus:border-[#a7b86a]/60"
            />
            {inventorySearch&&<button onClick={()=>setInventorySearch("")} aria-label="Limpar busca" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-xs font-black text-white/55 hover:bg-white/10">×</button>}
          </div>
          <select aria-label="Categoria de estoque" value={inventoryCategory} onChange={e=>setInventoryCategory(e.target.value)} className="rounded-xl border border-white/10 bg-black/20 px-3 py-3 outline-none sm:w-56">
            <option>Todas as categorias</option><option>Combo Five Plus</option>
            {inventoryCategories.map(category=><option key={category}>{category}</option>)}
          </select>
        </div>
      </div>
    </div>
    {filteredInventory.length===0&&<div className="mt-3 rounded-2xl border border-white/10 bg-white/[.025] p-6 text-center text-sm text-white/50">Nenhum insumo encontrado. Tente outro nome ou categoria.</div>}
    {renderInventorySection("Com estoque",inStockItems,"Ingredientes com quantidade disponível no estoque físico.","Nenhum ingrediente com saldo disponível para os filtros selecionados.","green")}
    {renderInventorySection("Sem estoque",zeroStockItems,"Ingredientes ativos com saldo igual a zero; use esta seção para planejar reposições.","Nenhum ingrediente zerado para os filtros selecionados.","orange")}
    {inactiveItems.length>0&&renderInventorySection("Cadastros desativados",inactiveItems,"Itens desativados não entram nas listas de estoque disponível ou zerado.","Nenhum cadastro desativado.","muted")}
    <div className="mb-5 rounded-2xl border border-white/10 bg-white/[.025] p-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div><div className="text-sm font-black">Fornecedores</div><div className="mt-1 text-xs text-white/40">Cadastre os fornecedores para aparecerem no estoque e no registro de compras.</div></div>
        <div className="text-xs font-bold text-white/35">{suppliers.length} fornecedor(es)</div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input value={supplierForm.name} onChange={e=>setSupplierForm({...supplierForm,name:e.target.value})} placeholder="Nome do fornecedor *" className={input}/>
        <input value={supplierForm.contact_name} onChange={e=>setSupplierForm({...supplierForm,contact_name:e.target.value})} placeholder="Contato" className={input}/>
        <input value={supplierForm.whatsapp} onChange={e=>setSupplierForm({...supplierForm,whatsapp:e.target.value})} placeholder="WhatsApp" className={input}/>
        <input type="email" value={supplierForm.email} onChange={e=>setSupplierForm({...supplierForm,email:e.target.value})} placeholder="E-mail" className={input}/>
        <button onClick={()=>void addSupplier()} disabled={busy||!supplierForm.name.trim()} className="rounded-full bg-[#a7b86a] px-4 py-3 text-sm font-black text-black disabled:opacity-40">Cadastrar fornecedor</button>
      </div>
      {suppliers.length>0&&<div className="mt-3 flex flex-wrap gap-2">{suppliers.map(s=><button key={s.id} onClick={()=>void toggleSupplier(s)} disabled={busy} title={s.active?"Desativar fornecedor":"Reativar fornecedor"} className={"rounded-full border px-3 py-2 text-xs font-bold "+(s.active?"border-[#a7b86a]/30 bg-[#a7b86a]/10 text-[#c4d38c]":"border-white/10 bg-white/5 text-white/40")}>{s.name} · {s.active?"Ativo":"Inativo"}</button>)}</div>}
    </div>
    <div className="mb-5">
      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#ef7d18]/35 bg-[#ef7d18]/10 p-4"><div className="text-xs text-[#f1b06e]">🔴 Comprar hoje</div><div className="mt-1 text-2xl font-black">{today}</div></div>
        <div className="rounded-2xl border border-[#ef9b55]/25 bg-[#ef9b55]/5 p-4"><div className="text-xs text-[#f1b06e]">🟠 Comprar em breve</div><div className="mt-1 text-2xl font-black">{soon}</div></div>
        <div className="rounded-2xl border border-[#a7b86a]/25 bg-[#a7b86a]/5 p-4"><div className="text-xs text-[#c4d38c]">🟢 Estoque suficiente</div><div className="mt-1 text-2xl font-black">{sufficient}</div></div>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4">
        <div className="text-sm font-black">Central de compras</div>
        <div className="mt-1 text-xs text-white/45">Agora considera estoque atual, necessidades dos pedidos e também toda produção planejada ou em produção.</div>
        {purchasePlans.some(a=>a.planned_production_quantity>0)&&<div className="mt-3 rounded-xl border border-[#ef7d18]/20 bg-[#ef7d18]/5 p-3 text-xs text-[#f1b06e]">Atenção: a previsão de produção já está reservada no cálculo para evitar que os insumos acabem antes da produção.</div>}
      </div>
    </div>
    <div className="mt-5 rounded-2xl border border-[#ef7d18]/30 bg-[#1b120a] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><div className="text-sm font-black text-[#f1b06e]">Lista de compras</div><div className="mt-1 text-xs text-white/45">Itens agrupados por fornecedor, considerando pedidos, produção planejada e estoque mínimo.</div></div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={purchaseSupplier} onChange={e=>setPurchaseSupplier(e.target.value)} className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-black"><option>Todos os fornecedores</option>{[...new Set(inventory.filter(x=>x.supplier).map(x=>x.supplier as string))].sort().map(s=><option key={s}>{s}</option>)}</select>
          <div className="rounded-full bg-[#ef7d18]/15 px-3 py-1 text-xs font-black text-[#f1b06e]">{filteredPurchasePlans.length} item(ns)</div>
          <button onClick={()=>{const groups=new Map<string,typeof filteredPurchasePlans>();filteredPurchasePlans.forEach(a=>{if(!groups.has(a.supplier))groups.set(a.supplier,[]);groups.get(a.supplier)!.push(a);});const text="LISTA DE COMPRAS NUTRIFIT\n"+[...groups.entries()].map(([s,items])=>"\n"+s+"\n"+items.map(a=>"• "+a.name+": "+Number(a.purchase_quantity||0).toLocaleString("pt-BR")+" "+a.unit).join("\n")).join("\n");navigator.clipboard?.writeText(text);}} disabled={!filteredPurchasePlans.length} className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-black disabled:opacity-40">Copiar lista</button>
        </div>
      </div>
      {filteredPurchasePlans.length===0?<div className="mt-4 text-sm text-white/55">Nenhum item precisa de compra neste momento.</div>:<Table><thead><tr><Th>Insumo</Th><Th>Estoque</Th><Th>Pedidos</Th><Th>Produção planejada</Th><Th>Disponível após tudo</Th><Th>Comprar</Th><Th>Pacotes</Th><Th>Custo estimado</Th><Th>Prioridade</Th></tr></thead><tbody>{filteredPurchasePlans.map(a=><tr key={a.item_id} className="border-t border-white/5"><Td><b>{a.name}</b><div className="text-xs text-white/35">{a.category} · {a.supplier}</div></Td><Td>{Number(a.current_quantity).toLocaleString("pt-BR")} {a.unit}</Td><Td>{Number(a.required_quantity).toLocaleString("pt-BR")} {a.unit}<div className="text-xs text-white/35">{a.order_count} pedido(s)</div></Td><Td>{Number(a.planned_production_quantity).toLocaleString("pt-BR")} {a.unit}</Td><Td>{Number(a.available_after_all).toLocaleString("pt-BR")} {a.unit}</Td><Td><b className="text-[#ef9b55]">{Number(a.purchase_quantity).toLocaleString("pt-BR")} {a.unit}</b></Td><Td>{a.packages_to_buy>0?<><b>{a.packages_to_buy}</b><div className="text-xs text-white/35">{a.purchase_pack_size} un/pacote</div></>:"—"}</Td><Td>{a.estimated_purchase_cost>0?money(a.estimated_purchase_cost):<span className="font-bold text-[#ef7d18]">Cadastrar custo</span>}</Td><Td>{a.status==="Comprar hoje"?<span className="inline-flex rounded-full bg-[#ef7d18]/15 px-2.5 py-1 text-[11px] font-black text-[#f1b06e]">COMPRAR HOJE</span>:<span className="inline-flex rounded-full bg-[#ef9b55]/10 px-2.5 py-1 text-[11px] font-black text-[#f1b06e]">COMPRAR EM BREVE</span>}</Td></tr>)}</tbody></Table>}
    </div>
    <div className="mt-5"><div className="mb-2 text-xs font-black uppercase tracking-[.15em] text-white/35">Últimas movimentações</div><Table><thead><tr><Th>Data</Th><Th>Tipo</Th><Th>Quantidade</Th><Th>Motivo</Th></tr></thead><tbody>{movements.map(m=><tr key={m.id} className="border-t border-white/5"><Td>{new Date(m.created_at).toLocaleString("pt-BR")}</Td><Td>{m.movement_type}</Td><Td>{m.quantity}</Td><Td>{m.reason||"—"}</Td></tr>)}</tbody></Table></div>
  </Panel></div>;
  }
  if(section==="producao"){
    const recipeQuery=recipeSearch.trim().toLocaleLowerCase("pt-BR");
    const filteredRecipes=recipes.filter(r=>{
      if(!recipeQuery)return true;
      return [r.name,r.product_name||""].join(" ").toLocaleLowerCase("pt-BR").includes(recipeQuery);
    });
    return <div>
    {error&&<div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-[#ef7d18]/30 bg-[#1b120a] p-4 text-sm text-[#f1b06e]" role="alert"><span>{error}</span><button onClick={()=>setError("")} className="shrink-0 rounded-full bg-white/5 px-2 py-1 text-xs font-black">Fechar</button></div>}
    <Panel title="Produção">
    <div className="mb-5 rounded-2xl border border-[#a7b86a]/30 bg-[#a7b86a]/[.06] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-xs font-black uppercase tracking-[.18em] text-[#a7b86a]">Central de pedidos e preparo</div><h2 className="mt-1 text-xl font-black">O que precisa ser preparado</h2><p className="mt-1 text-sm text-white/50">Cliente, pratos, quantidades e ficha de preparo em um só lugar.</p></div><div className="flex flex-wrap gap-2"><a href="/admin/composicoes" className="rounded-full border border-[#a7b86a]/40 px-4 py-2 text-sm font-bold text-[#c6d88c]">Composições personalizadas</a><a href="/admin/pedidos-personalizados" className="rounded-full border border-[#ef7d18]/40 px-4 py-2 text-sm font-bold text-[#ffb36b]">Dietas por pedido</a><label className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs font-bold text-white/65">Data <input type="date" value={productionDate} onChange={e=>setProductionDate(e.target.value)} className="min-w-0 bg-transparent text-white outline-none"/></label><button type="button" onClick={printDailyProductionSheet} className="rounded-full bg-[#a7b83f] px-4 py-2 text-sm font-black text-black">Imprimir produção da data</button><button type="button" onClick={()=>void load(true)} className="rounded-full border border-white/10 px-4 py-2 text-sm font-bold">Atualizar lista</button></div></div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[{label:"Pedidos ativos",value:customerOrders.filter(o=>!["entregue","concluido","concluida","cancelado","cancelada","cancelled"].includes(String(o.status||"").toLowerCase())).length},{label:"Planejadas",value:production.filter(p=>p.status==="planejada").length},{label:"Em preparo",value:production.filter(p=>p.status==="em_producao").length},{label:"Concluídas",value:production.filter(p=>p.status==="concluida").length}].map(s=><div key={s.label} className="rounded-xl border border-white/10 bg-black/20 p-3"><div className="text-xs text-white/45">{s.label}</div><div className="mt-1 text-2xl font-black">{s.value}</div></div>)}</div>
      <div className="mt-4 space-y-3">{customerOrders.filter(o=>!["cancelado","cancelada","cancelled"].includes(String(o.status||"").toLowerCase())).length===0?<div className="rounded-xl border border-white/10 p-4 text-sm text-white/45">Nenhum pedido ativo encontrado.</div>:customerOrders.filter(o=>!["cancelado","cancelada","cancelled"].includes(String(o.status||"").toLowerCase())).map(order=>{
        const items=Array.isArray(order.items)?order.items:[];const linked=production.filter(p=>p.order_id===order.id);
        const statusLabel=(s:string)=>s==="pago_recebido"?"Pago / recebido":s==="enviado_whatsapp"?"Enviado pelo WhatsApp":s==="em_producao"?"Em produção":s==="concluido"||s==="concluida"?"Concluído":s.replace(/_/g," ");
        const expanded=expandedProductionOrder===order.id;
        return <article key={order.id} className="rounded-2xl border border-white/10 bg-black/20 p-3 sm:p-4">
        <button type="button" onClick={()=>setExpandedProductionOrder(expanded?null:order.id)} aria-expanded={expanded} aria-controls={"production-order-details-"+order.id} className="flex w-full flex-col gap-3 text-left sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1"><div className="text-xs text-white/40">Pedido #{order.id.slice(0,8)} · {new Date(order.created_at).toLocaleString("pt-BR")}</div><h3 className="mt-1 break-words text-lg font-black">{order.customer_name||"Cliente sem nome"}</h3><div className="mt-1 text-sm text-white/60">{order.item_count||items.reduce((n,x)=>n+Number(x.quantity||0),0)} marmita(s) · {money(Number(order.total||0))}</div>{order.is_personalized&&<div className="mt-1 text-xs font-bold text-[#b6d76a]">Pedido personalizado · {Number(order.personalization_percent||0).toLocaleString("pt-BR")}% · adicional {money(Number(order.personalization_amount||0))}</div>}</div>
          <div className="flex items-center justify-between gap-3 sm:justify-end"><span className="rounded-full border border-[#a7b86a]/30 bg-[#a7b86a]/10 px-3 py-1.5 text-xs font-bold text-[#c4d38c]">{statusLabel(order.status||"recebido")}</span><span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-xl text-[#c4d38c]">{expanded?"−":"+"}</span></div>
        </button>
        {expanded&&<div id={"production-order-details-"+order.id} className="mt-3 border-t border-white/10 pt-3">
        <div className="rounded-xl border border-white/5 bg-white/[.025] p-3"><div className="mb-2 text-xs font-black uppercase tracking-wider text-white/45">Itens solicitados</div><div className="space-y-2">{items.map((item,i)=><div key={i} className="flex items-start justify-between gap-3 border-b border-white/5 pb-2 last:border-0 last:pb-0"><div className="min-w-0"><div className="break-words text-sm font-semibold">{item.name||"Item sem nome"}</div><div className="mt-0.5 text-xs text-white/40">{item.line||"Linha não informada"} · {item.weight||"Peso não informado"}</div></div><div className="shrink-0 rounded-lg bg-white/5 px-2.5 py-1.5 text-sm font-black">×{Number(item.quantity||0)}</div></div>)}</div></div>
        {(personalizedByOrder[order.id]||[]).length>0&&<div className="mt-3 rounded-xl border border-[#ef7d18]/25 bg-[#ef7d18]/[.045] p-3"><div className="mb-2 flex items-center justify-between gap-2"><div className="text-xs font-black uppercase tracking-wider text-[#ffb36b]">Fichas personalizadas vinculadas</div><span className="rounded-full bg-[#ef7d18]/15 px-2 py-1 text-[10px] font-black text-[#ffb36b]">{(personalizedByOrder[order.id]||[]).reduce((sum:number,line:any)=>sum+Number(line.quantity||0),0)} marmitas</span></div><div className="space-y-3">{(personalizedByOrder[order.id]||[]).map((line:any)=><div key={line.id} className="rounded-lg border border-white/5 bg-black/20 p-3"><div className="flex items-start justify-between gap-2"><b className="text-sm">{line.display_name}</b><span className="shrink-0 text-xs font-black text-[#d9e5a5]">{line.quantity}×</span></div><div className="mt-1 text-[11px] text-white/45">{line.meal_period==="almoco"?"Almoço":line.meal_period==="jantar"?"Jantar":"Refeição"} · {line.portion_total_quantity??"—"} {line.portion_unit||"g"} por marmita · {line.validation_status||"sem status"}</div><div className="mt-2 space-y-1">{(line.components||[]).map((component:any,index:number)=><div key={index} className="flex justify-between gap-3 text-xs text-white/65"><span>{component.component_name_snapshot}</span><span className="shrink-0">{Number(component.quantity_per_portion||0).toLocaleString("pt-BR")} {component.unit} / {Number(component.total_quantity||0).toLocaleString("pt-BR")} {component.unit}</span></div>)}</div></div>)}</div></div>}
        {order.notes&&<div className="mt-3 rounded-lg bg-white/[.025] p-3 text-sm text-white/65"><b>Observações:</b> {order.notes}</div>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><div className="text-xs text-white/45">{linked.length?linked.length+" registro(s) de produção vinculado(s)":"Sem registro de produção vinculado"}</div><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>void createProductionPlan(order)} className="rounded-full border border-[#a7b86a]/50 px-4 py-2.5 text-sm font-black text-[#c4d38c] disabled:opacity-50">Gerar plano de produção</button><button type="button" onClick={()=>printOrderProductionSheet(order)} className="rounded-full bg-[#ef7d18] px-4 py-2.5 text-sm font-black text-black">Imprimir ficha</button>{["entregue","concluido","concluida"].includes(order.status)?<span className="rounded-full border border-[#ef7d18]/40 bg-[#ef7d18]/10 px-4 py-2.5 text-sm font-black text-[#ffb36b]">Pedido finalizado</span>:<button type="button" disabled={busy} onClick={()=>void markOrderAsDelivered(order)} className="rounded-full bg-[#a7b86a] px-4 py-2.5 text-sm font-black text-black disabled:opacity-50">{busy?"Finalizando…":"Marcar como entregue"}</button>}</div></div>
        {linked.length>0&&<div className="mt-3 space-y-2">{linked.map(p=><button type="button" key={p.id} onClick={()=>setSelectedProduction(p)} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 p-3 text-left"><span className="text-sm font-semibold">{recipes.find(r=>r.id===p.recipe_id)?.name||products.find(x=>x.id===p.product_id)?.name||"Produção vinculada"} · {p.quantity} un.</span><span className="text-xs text-[#c4d38c]">{statusLabel(p.status)}</span></button>)}</div>}
        </div>}</article>
      })}</div>
    </div><div className="grid gap-3 sm:grid-cols-3">{([{key:"planejada",label:"Planejadas",count:production.filter(x=>x.status==="planejada").length},{key:"em_producao",label:"Em produção",count:production.filter(x=>x.status==="em_producao").length},{key:"concluida",label:"Concluídas",count:production.filter(x=>x.status==="concluida").length}] as const).map(s=><button key={s.key} type="button" onClick={()=>setProductionFilter(productionFilter===s.key?"todas":s.key)} aria-pressed={productionFilter===s.key} className={"rounded-2xl border p-4 text-left transition "+(productionFilter===s.key?"border-[#a7b86a] bg-[#a7b86a]/10":"border-white/10 bg-white/[.025] hover:border-[#a7b86a]/50")}><div className="text-sm text-white/55">{s.label}</div><div className="mt-2 text-3xl font-black">{s.count}</div><div className="mt-2 text-xs text-[#c4d38c]">Toque para filtrar</div></button>)}</div>
    <div className="mt-5 min-w-0 rounded-2xl border border-white/10 bg-white/[.025] p-4">
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-sm font-black">Fichas técnicas</div>
          <div className="mt-1 text-xs text-white/40">Cadastre o rendimento e associe os insumos de cada preparo.</div>
        </div>
        <div className="text-xs font-bold text-white/35">{filteredRecipes.length} ficha(s) exibida(s)</div>
      </div>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input value={recipeForm.name} onChange={e=>setRecipeForm({...recipeForm,name:e.target.value})} placeholder="Nome da ficha" className={input}/>
        <input value={recipeForm.product_name} onChange={e=>setRecipeForm({...recipeForm,product_name:e.target.value})} placeholder="Produto / prato" className={input}/>
        <input type="number" step="0.001" value={recipeForm.yield_quantity} onChange={e=>setRecipeForm({...recipeForm,yield_quantity:e.target.value})} placeholder="Rendimento" className={input}/>
        <button onClick={()=>void addRecipe()} disabled={busy} className="w-full min-w-0 rounded-full bg-[#a7b86a] px-4 py-3 text-sm font-black text-black sm:w-auto">Criar ficha</button>
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-black/10 p-3">
        <div className="relative">
          <input
            value={recipeSearch}
            onChange={e=>setRecipeSearch(e.target.value)}
            placeholder="Buscar ficha técnica ou prato..."
            aria-label="Buscar ficha técnica ou prato"
            className="w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-4 pr-10 outline-none focus:border-[#a7b86a]/60"
          />
          {recipeSearch&&<button type="button" onClick={()=>setRecipeSearch("")} aria-label="Limpar busca" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-xs font-black text-white/55 hover:bg-white/10">×</button>}
        </div>
      </div>

      <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
        <select value={recipeItemForm.recipe_id} onChange={e=>setRecipeItemForm({...recipeItemForm,recipe_id:e.target.value})} className={input}>
          <option value="">Ficha técnica</option>
          {recipes.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select value={recipeItemForm.item_id} onChange={e=>setRecipeItemForm({...recipeItemForm,item_id:e.target.value})} className={input}>
          <option value="">Insumo</option>
          {inventory.map(i=><option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
        </select>
        <input type="number" step="0.001" value={recipeItemForm.quantity} onChange={e=>setRecipeItemForm({...recipeItemForm,quantity:e.target.value})} placeholder="Quantidade por rendimento" className={input}/>
        <button onClick={()=>void addRecipeItem()} disabled={busy} className="w-full min-w-0 rounded-full bg-[#ef7d18] px-4 py-3 text-sm font-black text-black sm:w-auto">Adicionar insumo</button>
      </div>

      {filteredRecipes.length===0&&<div className="mt-3 rounded-2xl border border-white/10 bg-white/[.025] p-5 text-center text-sm text-white/45">Nenhuma ficha técnica encontrada. Tente outro nome.</div>}
      <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2">
        {filteredRecipes.map(r=><div key={r.id} className="min-w-0 overflow-hidden rounded-xl border border-white/5 bg-black/10 p-3">
          <div className="truncate font-black">{r.name}</div>
          <div className="mt-1 truncate text-xs text-white/35">{r.product_name||"Sem produto"} · rendimento {r.yield_quantity} {r.yield_unit}</div>
          <div className="mt-2 break-words text-xs text-white/55">{recipeItems.filter(x=>x.recipe_id===r.id).map(x=>{const item=inventory.find(i=>i.id===x.item_id);return item?item.name+" · "+x.quantity+" "+item.unit:null}).filter(Boolean).join(" · ")||"Nenhum insumo cadastrado"}</div>
          <div className="mt-2 text-xs text-white/60">Custo estimado dos insumos: <b>{money(recipeItems.filter(x=>x.recipe_id===r.id).reduce((sum,x)=>{const item=inventory.find(i=>i.id===x.item_id);return sum+Number(x.quantity)*Number(item?.average_cost||0)},0))}</b></div>
          <button type="button" onClick={()=>printRecipe(r)} className="mt-3 rounded-full border border-[#ef7d18]/40 px-3 py-2 text-xs font-bold text-[#f1b06e]">Imprimir / salvar PDF</button>
        </div>)}
      </div>
    </div>
    <div className="mt-5 grid gap-3 rounded-2xl border border-white/10 bg-white/[.025] p-4 sm:grid-cols-4">
      <select value={productionForm.recipe_id} onChange={e=>setProductionForm({...productionForm,recipe_id:e.target.value})} className={input}><option value="">Selecionar ficha técnica</option>{recipes.map(r=><option key={r.id} value={r.id}>{r.name} — rendimento {r.yield_quantity} {r.yield_unit}</option>)}</select>
      <input type="number" step="0.001" value={productionForm.quantity} onChange={e=>setProductionForm({...productionForm,quantity:e.target.value})} placeholder="Quantidade a produzir" className={input}/>
      <select value={productionForm.status} onChange={e=>setProductionForm({...productionForm,status:e.target.value})} className={input}><option value="planejada">Planejada</option><option value="em_producao">Em produção</option><option value="concluida">Concluída</option></select>
      <button onClick={()=>void addProduction()} disabled={busy} className="rounded-full bg-[#a7b86a] px-4 py-3 text-sm font-black text-black">Criar produção</button>
    </div>
    <div className="mt-5 min-w-0"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><div className="font-black">Fila e histórico de produção</div><div className="text-xs text-white/40">Toque em um registro para consultar os detalhes.</div></div><button type="button" onClick={()=>setProductionFilter("todas")} className="rounded-full border border-white/10 px-3 py-2 text-xs font-bold">Mostrar todas</button></div>{production.filter(p=>productionFilter==="todas"||p.status===productionFilter).length===0?<div className="rounded-xl border border-white/10 p-4 text-sm text-white/45">Nenhuma produção nesta situação.</div>:<Table><thead><tr><Th>Data</Th><Th>Prato / ficha</Th><Th>Qtd.</Th><Th>Status</Th><Th>Estoque</Th><Th>Pedido vinculado</Th></tr></thead><tbody>{production.filter(p=>productionFilter==="todas"||p.status===productionFilter).map(p=>{const recipe=recipes.find(r=>r.id===p.recipe_id);const product=products.find(x=>x.id===p.product_id);return <tr key={p.id} onClick={()=>setSelectedProduction(p)} className="cursor-pointer border-t border-white/5 hover:bg-white/[.04]"><Td>{new Date(p.produced_at||p.created_at).toLocaleString("pt-BR")}</Td><Td><b>{recipe?.name||product?.name||"Prato não identificado"}</b><div className="text-xs text-white/35">{recipe?.product_name||product?.name||""}</div></Td><Td>{p.quantity}</Td><Td>{p.status==="planejada"?"Planejada":p.status==="em_producao"?"Em produção":p.status==="concluida"?"Concluída":p.status}</Td><Td>{p.stock_consumed?"Baixado":"Pendente"}</Td><Td>{p.order_id?"#"+p.order_id.slice(0,8):"Sem vínculo"}</Td></tr>})}</tbody></Table>}</div>{selectedProduction&&<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 sm:items-center" onClick={()=>setSelectedProduction(null)}><div role="dialog" aria-modal="true" className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/10 bg-[#0d110b] p-5 shadow-2xl" onClick={e=>e.stopPropagation()}><div className="flex items-start justify-between gap-3"><div><div className="text-xs font-black uppercase tracking-widest text-[#a7b86a]">Detalhes da produção</div><h3 className="mt-2 text-xl font-black">{recipes.find(r=>r.id===selectedProduction.recipe_id)?.name||products.find(x=>x.id===selectedProduction.product_id)?.name||"Produção"}</h3></div><button type="button" onClick={()=>setSelectedProduction(null)} className="rounded-full border border-white/10 px-3 py-2 text-sm">Fechar</button></div><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl border border-white/10 p-3"><div className="text-xs text-white/40">Quantidade</div><div className="mt-1 text-lg font-bold">{selectedProduction.quantity}</div></div><div className="rounded-xl border border-white/10 p-3"><div className="text-xs text-white/40">Situação</div><div className="mt-1 font-bold">{selectedProduction.status==="planejada"?"Planejada":selectedProduction.status==="em_producao"?"Em produção":selectedProduction.status==="concluida"?"Concluída":selectedProduction.status}</div></div><div className="rounded-xl border border-white/10 p-3"><div className="text-xs text-white/40">Data</div><div className="mt-1 text-sm">{new Date(selectedProduction.produced_at||selectedProduction.created_at).toLocaleString("pt-BR")}</div></div><div className="rounded-xl border border-white/10 p-3"><div className="text-xs text-white/40">Baixa de estoque</div><div className="mt-1 font-bold">{selectedProduction.stock_consumed?"Concluída":"Pendente"}</div></div></div><div className="mt-3 rounded-xl border border-white/10 p-3"><div className="text-xs text-white/40">Cliente / pedido</div><div className="mt-1 break-all text-sm">{selectedProduction.order_id?"ID do pedido: "+selectedProduction.order_id:"Esta produção não tem pedido vinculado."}</div></div><div className="mt-3 rounded-xl border border-white/10 p-3"><div className="text-xs text-white/40">Produto / prato</div><div className="mt-1">{recipes.find(r=>r.id===selectedProduction.recipe_id)?.product_name||products.find(x=>x.id===selectedProduction.product_id)?.name||"Não identificado"}</div></div><div className="mt-3 rounded-xl border border-white/10 p-3"><div className="text-xs text-white/40">Observações</div><div className="mt-1 whitespace-pre-wrap">{selectedProduction.notes||"Nenhuma observação registrada."}</div></div><div className="mt-4"><label className="mb-2 block text-sm font-bold">Atualizar situação</label><select value={selectedProduction.status} onChange={e=>{void updateProductionStatus(selectedProduction.id,e.target.value);setSelectedProduction({...selectedProduction,status:e.target.value});}} className={input}><option value="planejada">Planejada</option><option value="em_producao">Em produção</option><option value="concluida">Concluída</option></select><p className="mt-2 text-xs text-white/40">A conclusão continua sujeita às validações de estoque.</p></div></div></div>}
  </Panel></div>;
  }
  return <div>
    {error&&<div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-[#ef7d18]/30 bg-[#1b120a] p-4 text-sm text-[#f1b06e]" role="alert"><span>{error}</span><button onClick={()=>setError("")} className="shrink-0 rounded-full bg-white/5 px-2 py-1 text-xs font-black">Fechar</button></div>}
    <Panel title="Cupons e campanhas"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><input value={coupon.code} onChange={e=>setCoupon({...coupon,code:e.target.value})} placeholder="Código" className={input}/><select value={coupon.discount_type} onChange={e=>setCoupon({...coupon,discount_type:e.target.value})} className={input}><option value="percent">Percentual</option><option value="fixed">Valor fixo</option></select><input type="number" step="0.01" value={coupon.discount_value} onChange={e=>setCoupon({...coupon,discount_value:e.target.value})} placeholder="Desconto" className={input}/><input type="number" step="0.01" value={coupon.minimum_order_value} onChange={e=>setCoupon({...coupon,minimum_order_value:e.target.value})} placeholder="Pedido mínimo" className={input}/><button onClick={()=>void addCoupon()} disabled={busy} className="rounded-full bg-[#a7b86a] px-5 py-3 text-sm font-black text-black">Criar cupom</button></div><Table><thead><tr><Th>Código</Th><Th>Desconto</Th><Th>Usos</Th><Th>Validade</Th><Th>Status</Th><Th>Ações</Th></tr></thead><tbody>{coupons.map(c=><tr key={c.id} className="border-t border-white/5"><Td><b>{c.code}</b><div className="text-xs text-white/35">{c.description||""}</div></Td><Td>{c.discount_type==="percent"?c.discount_value+"%":money(c.discount_value)}</Td><Td>{c.uses_count}{c.max_uses?"/"+c.max_uses:""}</Td><Td>{c.expires_at?new Date(c.expires_at).toLocaleDateString("pt-BR"):"Sem validade"}</Td><Td><span className={"rounded-full px-2.5 py-1 text-xs font-bold "+(c.active?"bg-[#a7b86a]/15 text-[#cbd99a]":"bg-white/5 text-white/40")}>{c.active?"Ativo":"Inativo"}</span></Td><Td><div className="flex flex-wrap gap-2"><button onClick={()=>void toggleCoupon(c)} disabled={busy} className="rounded-full border border-white/10 px-3 py-2 text-xs font-black">{c.active?"Desativar":"Ativar"}</button><button onClick={()=>void deleteCoupon(c)} disabled={busy} className="rounded-full border border-[#ef7d18]/30 px-3 py-2 text-xs font-black text-[#ef9b55]">{c.uses_count>0?"Desativar":"Excluir"}</button></div></Td></tr>)}</tbody></Table></Panel></div>;
}
function Panel({title,children}:{title:string;children:ReactNode}){return <div className="min-w-0 w-full overflow-hidden rounded-3xl border border-white/10 bg-[#0d110b] p-4 sm:p-6"><h2 className="mb-5 text-2xl font-black">{title}</h2>{children}</div>}
function Table({children}:{children:ReactNode}){return <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">{children}</table></div>}
function Th({children}:{children:ReactNode}){return <th className="p-3 text-xs text-white/35">{children}</th>}
function Td({children}:{children:ReactNode}){return <td className="p-3">{children}</td>}
function Stat({label,value}:{label:string;value:string|number}){return <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="text-xs text-white/35">{label}</div><div className="mt-2 text-2xl font-black">{value}</div></div>}
