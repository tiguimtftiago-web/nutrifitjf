import {test} from "node:test";
import assert from "node:assert/strict";
import {packagingPlan, packagingBlock,parsePackagingItems,orderPackagingAndCosts,PACKAGING_MATERIAL_IDS} from "../app/admin/packaging-plan.ts";
const costs=[.756,1.11,4,4,4,3,4,4];
const materials=PACKAGING_MATERIAL_IDS.map((id,i)=>({id,name:id,unit:i===2||i===3||i>5?"folha":"un",current_quantity:0,average_cost:costs[i],purchase_pack_size:i===1?25:1,purchase_pack_cost:i===1?27.75:costs[i]}));
const item=(n,line="Performance",weight="450 g")=>({name:"Prato",line,weight,quantity:n});
test("Pedido Felipe: 14 potes, folhas rateadas, caixa 03, compra separada",()=>{
 const p=packagingPlan([item(14)],materials);
 assert.equal(p.meals,14);assert.equal(p.rows.length,6);
 assert.equal(p.cost.toFixed(2),"29.04");assert.equal(p.purchaseCost.toFixed(2),"51.75");
 assert.equal(p.rows[1].purchaseQuantity,2);assert.equal(p.rows[2].purchaseQuantity,1);
 assert.equal(p.rows.filter(r=>r.label.includes("Caixa nº 03"))[0].units,1);
 assert.equal(p.rows.filter(r=>r.label.includes("Etiqueta redonda"))[0].units,1);
});
test("Capacidade por caixa, 5, 15, 20 e 31 marmitas",()=>{
 for(const [n,b3,b7] of [[5,0,1],[15,1,0],[20,1,1],[31,2,1]]){
 const p=packagingPlan([item(n)],materials);
 assert.equal(p.rows.find(r=>r.label.includes("Caixa nº 03"))?.units??0,b3);
 assert.equal(p.rows.find(r=>r.label.includes("Caixa nº 07"))?.units??0,b7);
 assert.equal(p.rows.find(r=>r.label.includes("Etiqueta redonda"))?.units,b3+b7);
 }
});
test("Mistura de linhas e Five Plus não contamina contagem com bebida",()=>{
 const p=packagingPlan([item(2,"Fit","350 g"),item(2),{name:"Five Plus",quantity:1},{name:"Suco",line:"Sucos",quantity:1,weight:"300 ml"}],materials);
 assert.equal(p.meals,6);assert.equal(p.partial,true);
 assert.equal(p.rows[0].units,4);assert.equal(p.rows[1].units,2);
});
test("Preços faltantes nunca viram custo zero confirmado; sem nova compra quando saldo cobre",()=>{
 let p=packagingPlan([item(14)],[]);
 assert.ok(p.rows.every(r=>r.cost===null));assert.equal(p.partial,true);
 p=packagingPlan([item(14)],materials.map(m=>({...m,current_quantity:100})));
 assert.equal(p.purchaseCost,0);
 assert.match(packagingBlock([item(14)],[]),/A confirmar/);
});
test("Escapa nomes de itens desconhecidos; campos malformados não viram execução",()=>{
 const html=packagingBlock([{name:"<script>alert(1)</script>",line:"Sucos",quantity:1}],materials);
 assert.ok(!html.includes("<script>"));assert.match(html,/&lt;script&gt;/);
 assert.deepEqual(parsePackagingItems(JSON.stringify([{name:"Prato",line:"Fit",weight:"350 g",quantity:3}])),[{name:"Prato",line:"Fit",weight:"350 g",quantity:3}]);
});
test("Plano e financeiro fazem apenas consultas e separam previsão/registro",async()=>{
 const reads=[];
 const result=await orderPackagingAndCosts({id:"fixture",items:[item(14)],total:391.9,delivery_fee:7},async path=>{
 reads.push(path);
 if(path.startsWith("inventory_items?"))return materials;
 if(path.startsWith("customer_order_costs?"))return [{id:"cost-record"}];
 return [{item_name:"Pote utilizado",quantity:14,unit:"un",total_cost:15.54,is_estimate:false}];
 });
 assert.equal(reads.length,3);assert.match(result.packaging,/29,04/);assert.match(result.finance,/15,54/);
 assert.match(result.finance,/não somar novamente/);
 const blocked=await orderPackagingAndCosts({id:"fixture",items:[item(14)]},async()=>{throw Error("unavailable")});
 assert.match(blocked.packaging,/indisponível/);assert.match(blocked.finance,/indisponível/);
});
