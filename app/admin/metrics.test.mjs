import test from "node:test";
import assert from "node:assert/strict";
import {businessDay,december,end,financeTotals,ready} from "./metrics.ts";
test("dezembro no fuso da operação",()=>{
 assert.equal(december("2026-12-01T02:59:59Z",end),false);
 assert.equal(december("2026-12-01T03:00:00Z",end),true);
 assert.equal(december("2027-01-01T02:59:59Z",end),true);
 assert.equal(december("2027-01-01T03:00:00Z",end),false);
 assert.equal(businessDay("2026-12-03T02:59:00Z"),"2026-12-02");
});
test("caixa exclui pendências e desconta taxas e estornos",()=>{
 const row=(type,amount,status="pago")=>({type,status,amount});
 assert.deepEqual(financeTotals([row("receita",10.1),row("despesa",1),row("taxa",.2),row("estorno",-2),row("receita",50,"pendente")]),{received:10.1,expenses:1,other:2.2,cashBalance:6.9});
});
test("só lotes completos indicam pedido pronto na cozinha",()=>{
 const o={status:"em_preparo",id:"a",item_count:2},b={status:"concluida",quantity:1,order_id:"a"};
 assert.equal(ready(o,[]),false);assert.equal(ready(o,[b]),false);
 assert.equal(ready(o,[b,{...b,status:"planejada"}]),false);
 assert.equal(ready(o,[b,b]),true);assert.equal(ready({...o,status:"entregue"},[b,b]),false);
});
