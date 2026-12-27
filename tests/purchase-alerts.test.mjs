import test from "node:test";
import assert from "node:assert/strict";
import {summarizePurchaseAlerts} from "../supabase/functions/nutrifit-purchase-alerts/summary.ts";
const order=(code="NF-TEST",extra={})=>({order_code:code,item_count:14,requires_review:false,review_reason:null,pending_confirmation:false,standard_meal_packaging:true,...extra});
const alert=(id="a",extra={})=>({item_id:id,name:"Frango",unit:"kg",status:"COMPRAR",current_quantity:0,required_quantity:2.1,shortage_quantity:2.1,estimated_cost:45,order_codes:["NF-TEST"],pending_confirmation:false,...extra});
test("unchanged shortages produce same fingerprint despite row/order sequence",()=>{
 const a=alert(),b=alert("b",{estimated_cost:4});
 const o=order(),o2=order("NF-SECOND");
 assert.equal(summarizePurchaseAlerts([a,b],[o,o2]).fingerprint,summarizePurchaseAlerts([b,a],[o2,o]).fingerprint);
});
test("actual replenishment changes fingerprint and removes fulfilled shortage",()=>{
 const before=summarizePurchaseAlerts([alert()],[order()]);
 const after=summarizePurchaseAlerts([alert("a",{current_quantity:2.1,shortage_quantity:0,estimated_cost:0})],[order()]);
 assert.notEqual(before.fingerprint,after.fingerprint);
 assert.equal(after.active,false);
});
test("stock below minimum alone never sends an urgent push",()=>{
 const result=summarizePurchaseAlerts([alert("a",{shortage_quantity:0,status:"ESTOQUE BAIXO"})],[]);
 assert.equal(result.active,false);
});
test("unvalidated order gets review and never appears as complete budget",()=>{
 const result=summarizePurchaseAlerts([alert("a",{estimated_cost:24})],[order("NF-TEST",{requires_review:true,review_reason:"Ficha técnica incompleta",pending_confirmation:true})]);
 assert.equal(result.reviewCount,1);assert.equal(result.estimate,24);
 assert.match(result.body,/Orçamento parcial/);assert.match(result.body,/Pedido a confirmar/);assert.match(result.title,/Planejamento/);
});
test("unknown price isn't fabricated",()=>{
 const r=summarizePurchaseAlerts([alert("a",{estimated_cost:null})],[order()]);
 assert.equal(r.unpriced,1);assert.match(r.body,/sem preço/);assert.equal(r.active,true);
});
test("review only has its own headline",()=>{
 const r=summarizePurchaseAlerts([],[order("NF-TEST",{requires_review:true,review_reason:"Sem ficha"})]);
 assert.equal(r.active,true);assert.match(r.title,/Conferir ficha/);assert.equal(r.shortageCount,0);
});
