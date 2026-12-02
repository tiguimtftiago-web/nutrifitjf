CREATE TABLE nutrifit_ops.confirmations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.customer_orders,
 operation text NOT NULL CHECK(operation IN ('delivery_receipt','physical_consumption','installment_receipt')),
 target_id uuid NOT NULL, quantity int CHECK(quantity>0), amount numeric CHECK(amount>0),
 evidence text NOT NULL, confirmed_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL DEFAULT now()+interval '1 day',
 UNIQUE(operation,target_id)
);
ALTER TABLE nutrifit_ops.confirmations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON nutrifit_ops.confirmations FROM PUBLIC, anon,authenticated,service_role;
GRANT SELECT ON nutrifit_ops.confirmations TO service_role;
ALTER FUNCTION public.execute_authorized_order_task(uuid,text,boolean) RENAME TO execute_initial_order_authorization;
CREATE FUNCTION public.execute_authorized_order_task(p_authorization uuid,p_run text,p_preview boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE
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
   WHEN 'installment_receipt' THEN
     SELECT * INTO STRICT f FROM public.financial_transactions WHERE id=a.target_id AND order_id=o.id AND type='receita' AND amount=a.amount AND status='pendente' AND paid_at IS NULL FOR UPDATE;
     prev:=jsonb_build_object('id',f.id,'status',f.status,'amount',f.amount,'paid_at',f.paid_at);
     UPDATE public.financial_transactions SET status='pago',paid_at=a.confirmed_at WHERE id=f.id RETURNING status,paid_at INTO STRICT f.status,f.paid_at;
     aff:=prev||jsonb_build_object('status',f.status,'paid_at',f.paid_at);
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
$$;
REVOKE ALL ON FUNCTION public.execute_authorized_order_task(uuid,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.execute_authorized_order_task(uuid,text,boolean) TO service_role;