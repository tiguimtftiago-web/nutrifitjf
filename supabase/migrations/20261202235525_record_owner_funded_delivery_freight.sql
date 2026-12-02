ALTER TABLE nutrifit_ops.confirmations DROP CONSTRAINT confirmations_operation_check, ADD CONSTRAINT confirmations_operation_check CHECK(operation IN ('delivery_receipt','physical_consumption','installment_receipt','owner_paid_freight'));
CREATE OR REPLACE FUNCTION public.execute_authorized_order_task(p_authorization uuid, p_run text, p_preview boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
 excess_id uuid;
 a nutrifit_ops.confirmations; t public.agent_work_queue; c public.agent_work_queue;
 o public.customer_orders; d public.delivery_orders; f public.financial_transactions;
 agent constant text := 'github-actions:order-operations'; k text:='confirmation:'||p_authorization; prev jsonb; aff jsonb; proof jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' OR p_preview IS NULL OR p_run IS NULL OR p_run !~ '^[0-9]{1,24}$' THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 SELECT * INTO a FROM nutrifit_ops.confirmations WHERE id=p_authorization;
 IF NOT FOUND THEN RETURN public.execute_initial_order_authorization(p_authorization,p_run,p_preview); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(k,0));
 SELECT validation INTO proof FROM public.agent_audit_log WHERE idempotency_key=k AND status='validado';
 IF FOUND THEN RETURN proof; END IF;
 IF a.expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'Expired authorization'; END IF;
 BEGIN
   INSERT INTO public.agent_work_queue(title,area,task_type,idempotency_key,created_by,source_table,source_record_id)
     VALUES('Registrar confirmação do responsável','Pedidos',a.operation,k,agent,'customer_orders',a.order_id::text) ON CONFLICT(idempotency_key) DO NOTHING;
   SELECT * INTO STRICT t FROM public.agent_work_queue WHERE idempotency_key=k FOR UPDATE;
   IF t.requires_user_action OR t.created_by<>agent OR t.task_type<>a.operation OR t.source_record_id IS DISTINCT FROM a.order_id::text THEN RAISE EXCEPTION 'Blocked'; END IF;
   SELECT * INTO c FROM public.claim_agent_work_task(agent);
   IF c.id IS DISTINCT FROM t.id THEN RAISE EXCEPTION 'Task not eligible'; END IF;
   SELECT * INTO STRICT o FROM public.customer_orders WHERE id=a.order_id FOR UPDATE;
   IF o.status='cancelado' THEN RAISE EXCEPTION 'Order canceled'; END IF;
   CASE a.operation
   WHEN 'delivery_receipt' THEN
     SELECT * INTO STRICT d FROM public.delivery_orders WHERE id=a.target_id AND order_id=o.id AND status='em_rota' AND meal_quantity=a.quantity FOR UPDATE;
     prev:=jsonb_build_object('id',d.id,'status',d.status,'quantity',d.meal_quantity);
     UPDATE public.delivery_orders SET status='entregue' WHERE id=d.id RETURNING status INTO STRICT d.status;
     aff:= prev||jsonb_build_object('status',d.status);
   WHEN 'physical_consumption' THEN
     IF a.target_id<>o.id OR o.status<>'entregue' OR a.quantity IS DISTINCT FROM o.item_count THEN RAISE EXCEPTION 'Order mismatch'; END IF;
     prev:=jsonb_build_object('notes',o.notes,'inventory_consumed_at',o.inventory_consumed_at);
     UPDATE public.customer_orders SET notes=concat_ws(chr(10),nullif(notes,''),a.evidence) WHERE id=o.id RETURNING notes INTO STRICT o.notes;
     aff:=prev||jsonb_build_object('notes',o.notes);
   WHEN 'owner_paid_freight' THEN
     SELECT * INTO STRICT d FROM public.delivery_orders WHERE id=a.target_id AND order_id=o.id AND status='entregue' AND meal_quantity=a.quantity FOR UPDATE;
     IF d.fee IS NOT NULL OR a.amount IS NULL OR EXISTS(SELECT 1 FROM public.financial_transactions WHERE order_id=o.id AND type='despesa' AND status<>'cancelado' AND (category ILIKE '%frete%' OR description ILIKE '%frete%') AND (notes IS NULL OR notes NOT LIKE 'Entrega vinculada: %' OR notes LIKE '%'||d.id::text||'%')) THEN RAISE EXCEPTION 'Freight requires reconciliation'; END IF;
     prev:=jsonb_build_object('delivery_id',d.id,'fee',d.fee);
     INSERT INTO public.financial_transactions(order_id,type,category,description,amount,status,paid_at,notes)
       VALUES(o.id,'despesa','frete','Frete pago com recursos próprios - '||o.order_code,a.amount,'pago',a.confirmed_at,'Entrega vinculada: '||d.id::text||'. '||a.evidence)
       RETURNING * INTO STRICT f;
     UPDATE public.delivery_orders SET fee=a.amount WHERE id=d.id RETURNING * INTO STRICT d;
     aff:=prev||jsonb_build_object('fee',d.fee,'expense_id',f.id,'amount',f.amount,'status',f.status,'funding','recursos próprios');
   WHEN 'installment_receipt' THEN
     SELECT * INTO STRICT f FROM public.financial_transactions WHERE id=a.target_id AND order_id=o.id AND type='receita' AND amount=a.amount AND status='pendente' AND paid_at IS NULL FOR UPDATE;
     prev:=jsonb_build_object('id',f.id,'status',f.status,'amount',f.amount,'paid_at',f.paid_at,'method',f.payment_method);
     UPDATE public.financial_transactions SET status='pago',paid_at=a.confirmed_at,payment_method=coalesce(a.receipt_method,f.payment_method) WHERE id=f.id RETURNING * INTO STRICT f;
     aff:=prev||jsonb_build_object('status',f.status,'paid_at',f.paid_at,'method',f.payment_method);
     IF a.tendered_amount>f.amount THEN
       INSERT INTO public.financial_transactions(order_id,type,category,description,amount,payment_method,status,paid_at,notes)
       VALUES(o.id,'receita','valor_a_conciliar','Valor recebido a maior - '||o.order_code,a.tendered_amount-f.amount,f.payment_method,'pago',f.paid_at,'Excedente separado do valor da venda; destinação pendente.')
       RETURNING id INTO excess_id;
       aff:=aff||jsonb_build_object('excess_transaction',excess_id,'excess_amount',a.tendered_amount-f.amount);
     END IF;
   END CASE;
   proof:=jsonb_build_object('ok',true,'task_id',t.id,'run',p_run);
   UPDATE public.agent_work_queue SET status='concluida',completed_at=now(),updated_at=now(),lease_expires_at=NULL,result=proof WHERE id=t.id AND assigned_agent=agent AND status='em_execucao' AND lease_expires_at>clock_timestamp();
   IF NOT FOUND THEN RAISE EXCEPTION 'Lease expired'; END IF;
   INSERT INTO public.agent_audit_log(agent_name,area,event_type,status,title,details,source_table,source_record_id,idempotency_key,evidence,changes_made,validation)
     VALUES(agent,t.area,'correcao','validado',t.title,a.evidence,'customer_orders',o.id::text,k,to_jsonb(a),jsonb_build_object('before',prev,'after',aff),proof);
   IF p_preview THEN RAISE EXCEPTION USING ERRCODE='P9901',MESSAGE='preview'; END IF;
 EXCEPTION WHEN SQLSTATE 'P9901' THEN RETURN jsonb_build_object('ok',true,'rolled_back',true);
 WHEN OTHERS THEN
   INSERT INTO public.agent_audit_log(agent_name,area,event_type,status,title,details,idempotency_key,evidence)
   VALUES(agent,'Pedidos','bloqueio','bloqueado','Confirmação bloqueada',SQLERRM,k||':blocked:'||p_run,jsonb_build_object('authorization',a.id)) ON CONFLICT(idempotency_key) DO NOTHING;
   RETURN jsonb_build_object('ok',false);
 END;
 RETURN proof;
END;
$function$
;