CREATE SCHEMA IF NOT EXISTS nutrifit_ops;
REVOKE ALL ON SCHEMA nutrifit_ops FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA nutrifit_ops TO service_role;
CREATE TABLE nutrifit_ops.order_authorizations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.customer_orders(id),
 operation text NOT NULL CHECK (operation IN ('settled_delivery','partial_dispatch')),
 expected_status text NOT NULL, expected_total numeric NOT NULL, expected_count integer NOT NULL,
 meal_count integer NOT NULL CHECK (meal_count>0), meal_amount numeric NOT NULL CHECK(meal_amount>0),
 extra_amount numeric NOT NULL DEFAULT 0 CHECK(extra_amount>=0), freight numeric CHECK(freight>=0),
 first_payment numeric CHECK(first_payment>0), balance_due date, payment_time timestamptz, dispatch_day date,
 justification text NOT NULL, expires_at timestamptz NOT NULL, UNIQUE(order_id,operation,dispatch_day)
);
ALTER TABLE nutrifit_ops.order_authorizations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON nutrifit_ops.order_authorizations FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON nutrifit_ops.order_authorizations TO service_role;
-- Allow a dispatch to distinguish an unquoted freight from a confirmed zero.
ALTER TABLE public.delivery_orders ALTER COLUMN fee DROP NOT NULL;

CREATE FUNCTION public.execute_authorized_order_task(p_authorization uuid,p_run text,p_preview boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE
 a nutrifit_ops.order_authorizations;
 o public.customer_orders;
 task public.agent_work_queue;
 claimed public.agent_work_queue;
 agent constant text := 'github-actions:order-operations';
 k text := 'approved-order:'||p_authorization::text;
 receipt uuid; expense uuid; delivery uuid; receivable uuid;
 before_state jsonb; after_state jsonb; proof jsonb; key_total numeric; err text;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' OR p_run IS NULL OR p_run !~ '^[0-9]{1,24}$' OR p_preview IS NULL THEN
   RAISE EXCEPTION 'Unauthorized' USING ERRCODE='42501';
 END IF;
 SELECT * INTO STRICT a FROM nutrifit_ops.order_authorizations WHERE id=p_authorization;
 PERFORM pg_advisory_xact_lock(hashtextextended(k,0));
 SELECT validation INTO proof FROM public.agent_audit_log WHERE idempotency_key=k AND status='validado';
 IF FOUND THEN RETURN proof; END IF;
 IF a.expires_at<=clock_timestamp() THEN RETURN jsonb_build_object('ok',false,'reason','expired'); END IF;
 BEGIN
   INSERT INTO public.agent_work_queue(title,area,task_type,idempotency_key,created_by,source_table,source_record_id)
   VALUES ('Aplicar autorização individual do pedido','Pedidos',a.operation,k,agent,'customer_orders',a.order_id::text)
   ON CONFLICT(idempotency_key) DO NOTHING;
   SELECT * INTO STRICT task FROM public.agent_work_queue WHERE idempotency_key=k FOR UPDATE;
   IF task.requires_user_action OR task.created_by<>agent OR task.source_record_id IS DISTINCT FROM a.order_id::text OR task.task_type<>a.operation THEN RAISE EXCEPTION 'Task blocked'; END IF;
   SELECT * INTO claimed FROM public.claim_agent_work_task(agent);
   IF claimed.id IS DISTINCT FROM task.id THEN RAISE EXCEPTION 'Task not eligible'; END IF;
   SELECT * INTO STRICT o FROM public.customer_orders WHERE id=a.order_id FOR UPDATE;
   IF o.status<>a.expected_status OR o.total<>a.expected_total OR o.item_count<>a.expected_count OR o.discount<>0 OR o.delivery_fee<>0 THEN RAISE EXCEPTION 'Order changed'; END IF;
   IF EXISTS(SELECT 1 FROM public.delivery_orders WHERE order_id=o.id AND status<>'cancelada')
     OR EXISTS(SELECT 1 FROM public.financial_transactions WHERE order_id=o.id AND type='receita' AND status<>'cancelado') THEN RAISE EXCEPTION 'Existing delivery or income needs reconciliation'; END IF;
   before_state:=jsonb_build_object('status',o.status,'total',o.total,'subtotal',o.subtotal,'item_count',o.item_count,'active_deliveries',0,'active_income',0);
   key_total:=a.meal_amount+a.extra_amount;
   IF a.operation='settled_delivery' THEN
     IF a.meal_count<>o.item_count OR a.freight IS NULL OR a.payment_time IS NULL OR key_total<>o.total OR EXISTS(SELECT 1 FROM public.financial_transactions WHERE order_id=o.id AND type='despesa' AND status<>'cancelado') THEN RAISE EXCEPTION 'Settlement requires review'; END IF;
     INSERT INTO public.financial_transactions(order_id,type,category,description,amount,payment_method,status,paid_at)
     VALUES(o.id,'receita','vendas','Pix recebido - '||o.order_code,key_total,'pix','pago',a.payment_time) RETURNING id INTO receipt;
     INSERT INTO public.financial_transactions(order_id,type,category,description,amount,status,notes)
     VALUES(o.id,'despesa','frete','Frete pago pela NutriFit - '||o.order_code,a.freight,'pago','Pagamento confirmado. Horário do frete não informado.') RETURNING id INTO expense;
     UPDATE public.customer_orders SET status='entregue' WHERE id=o.id;
     INSERT INTO public.delivery_orders(order_id,status,meal_quantity,fee,notes)
     VALUES(o.id,'entregue',a.meal_count,a.freight,'Entrega confirmada pelo responsável. Frete custeado pela NutriFit.') RETURNING id INTO delivery;
   ELSE
     IF a.meal_count>=o.item_count OR a.dispatch_day IS NULL OR a.balance_due IS NULL OR a.first_payment IS NULL OR a.first_payment>=key_total OR a.freight IS NOT NULL THEN RAISE EXCEPTION 'Invalid partial dispatch'; END IF;
     UPDATE public.customer_orders SET subtotal=key_total,total=key_total,
       notes=concat_ws(chr(10),nullif(notes,''),format('Combo R$ %s + suco 300 ml R$ %s. Lote de %s marmitas despachado.',a.meal_amount,a.extra_amount,a.meal_count))
       WHERE id=o.id;
     INSERT INTO public.delivery_orders(order_id,status,meal_quantity,delivery_date,fee,notes)
     VALUES(o.id,'em_rota',a.meal_count,a.dispatch_day,NULL,'Frete ainda não informado.') RETURNING id INTO delivery;
     INSERT INTO public.financial_transactions(order_id,type,category,description,amount,status)
     VALUES(o.id,'receita','vendas','Primeira parcela prevista - '||o.order_code,a.first_payment,'pendente') RETURNING id INTO receipt;
     INSERT INTO public.financial_transactions(order_id,type,category,description,amount,status,due_date)
     VALUES(o.id,'receita','vendas','Saldo previsto - '||o.order_code,key_total-a.first_payment,'pendente',a.balance_due) RETURNING id INTO receivable;
   END IF;
   SELECT jsonb_build_object('status',status,'total',total,'subtotal',subtotal,'item_count',item_count) INTO after_state FROM public.customer_orders WHERE id=o.id;
   IF (after_state->>'total')::numeric<>key_total OR
      after_state->>'status' IS DISTINCT FROM (CASE WHEN a.operation='settled_delivery' THEN 'entregue' ELSE o.status END) OR
      NOT EXISTS(SELECT 1 FROM public.delivery_orders WHERE id=delivery AND order_id=o.id AND meal_quantity=a.meal_count AND fee IS NOT DISTINCT FROM a.freight) OR
      (SELECT sum(amount) FROM public.financial_transactions WHERE order_id=o.id AND type='receita' AND status=CASE WHEN a.operation='settled_delivery' THEN 'pago' ELSE 'pendente' END) IS DISTINCT FROM key_total THEN RAISE EXCEPTION 'Validation failed'; END IF;
   SELECT after_state||jsonb_build_object('delivery',(select jsonb_build_array(id,status,meal_quantity,delivery_date,fee) from public.delivery_orders where id=delivery),'transactions',(select jsonb_agg(jsonb_build_array(id,type,category,amount,status,paid_at,due_date)) from public.financial_transactions where id in(receipt,expense,receivable))) INTO after_state;
   proof:=jsonb_build_object('ok',true,'task_id',task.id,'authorization_id',a.id,'run',p_run);
   UPDATE public.agent_work_queue SET status='concluida',completed_at=now(),updated_at=now(),lease_expires_at=NULL,result=proof WHERE id=claimed.id AND assigned_agent=agent AND status='em_execucao' AND lease_expires_at>clock_timestamp();
   IF NOT FOUND THEN RAISE EXCEPTION 'Lease expired'; END IF;
   INSERT INTO public.agent_audit_log(agent_name,area,event_type,status,title,details,source_table,source_record_id,idempotency_key,evidence,changes_made,validation)
   VALUES(agent,task.area,'correcao','validado',task.title,a.justification,'customer_orders',o.id::text,k,to_jsonb(a)||jsonb_build_object('github_run',p_run),jsonb_build_object('before',before_state,'after',after_state),proof);
   IF p_preview THEN RAISE EXCEPTION USING ERRCODE='P9901',MESSAGE='preview rollback'; END IF;
 EXCEPTION WHEN SQLSTATE 'P9901' THEN RETURN jsonb_build_object('ok',true,'rolled_back',true);
 WHEN OTHERS THEN
   GET STACKED DIAGNOSTICS err=MESSAGE_TEXT;
   INSERT INTO public.agent_audit_log(agent_name,area,event_type,status,title,details,source_table,source_record_id,idempotency_key,evidence)
   VALUES(agent,'Pedidos','bloqueio','bloqueado','Operação interrompida',err,'customer_orders',a.order_id::text,k||':blocked:'||p_run,jsonb_build_object('preview',p_preview)) ON CONFLICT(idempotency_key) DO NOTHING;
   RETURN jsonb_build_object('ok',false);
 END;
 RETURN proof;
END;
$$;
REVOKE ALL ON FUNCTION public.execute_authorized_order_task(uuid,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.execute_authorized_order_task(uuid,text,boolean) TO service_role;