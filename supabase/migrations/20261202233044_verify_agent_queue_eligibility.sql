CREATE OR REPLACE FUNCTION public.validate_agent_queue_channel(p_run text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE
  agent constant text := 'github-actions:queue-validation';
  task_key text := 'channel-validation:' || p_run;
  requested public.agent_work_queue;
  claimed public.agent_work_queue;
  finished public.agent_work_queue;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' OR p_run IS NULL OR p_run !~ '^[0-9]{1,24}$' THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.agent_work_queue (title,area,task_type,idempotency_key,created_by)
  VALUES ('Validar canal autenticado da fila','Integração','channel_validation',task_key,agent)
  ON CONFLICT (idempotency_key) DO NOTHING;
  SELECT * INTO STRICT requested FROM public.agent_work_queue WHERE idempotency_key=task_key FOR UPDATE;
  IF requested.task_type <> 'channel_validation' OR requested.created_by <> agent OR requested.requires_user_action THEN
    RAISE EXCEPTION 'Validation task blocked';
  END IF;
  IF requested.status='concluida' AND EXISTS (SELECT 1 FROM public.agent_audit_log WHERE idempotency_key=task_key AND agent_name=agent AND source_record_id=requested.id::text AND status='validado') THEN
    RETURN requested.id;
  END IF;
  -- All fixtures disappear when the nested test transaction rolls back.
  BEGIN
    INSERT INTO public.agent_work_queue(title,area,task_type,idempotency_key,priority,requires_user_action)
      VALUES ('Teste de bloqueio humano',requested.area,'channel_validation',task_key||':human','critica',true);
    INSERT INTO public.agent_work_queue(title,area,task_type,idempotency_key,priority,depends_on)
      VALUES ('Teste de dependência',requested.area,'channel_validation',task_key||':dependency','critica',ARRAY[requested.id]);
    INSERT INTO public.agent_work_queue(title,area,task_type,idempotency_key,priority,status,assigned_agent,lease_expires_at)
      VALUES ('Teste de exclusividade',requested.area,'channel_validation',task_key||':lease','critica','em_execucao',agent,now()+interval '20 minutes');
    SELECT * INTO claimed FROM public.claim_agent_work_task(agent);
    IF claimed.id IS DISTINCT FROM requested.id THEN RAISE EXCEPTION 'Eligibility regression or unrelated eligible task'; END IF;
    RAISE EXCEPTION USING ERRCODE='P9902',MESSAGE='rollback eligibility test';
  EXCEPTION WHEN SQLSTATE 'P9902' THEN NULL;
  END;
  SELECT * INTO claimed FROM public.claim_agent_work_task(agent);
  IF claimed.id IS DISTINCT FROM requested.id THEN
    RAISE EXCEPTION 'Validation task ineligible or another task has priority';
  END IF;
  UPDATE public.agent_work_queue SET status='concluida', completed_at=now(), updated_at=now(),
    lease_expires_at=NULL,result=jsonb_build_object('run_id',p_run,'validated',true,'human_block',true,'dependency_block',true,'active_lease',true,'rollback',true)
    WHERE id=claimed.id AND assigned_agent=agent AND status='em_execucao' AND lease_expires_at>clock_timestamp()
    RETURNING * INTO STRICT finished;
  INSERT INTO public.agent_audit_log (agent_name,area,event_type,status,title,details,source_table,source_record_id,idempotency_key,evidence,changes_made,validation)
    VALUES (agent,requested.area,'validacao','validado',requested.title,'Verificação de identidade, reserva e conclusão pela fila oficial.',
    'agent_work_queue',requested.id::text,task_key,jsonb_build_object('github_run_id',p_run),
    jsonb_build_object('before',to_jsonb(requested),'claimed',to_jsonb(claimed),'after',to_jsonb(finished)),finished.result);
  RETURN finished.id;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_agent_queue_channel(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_agent_queue_channel(text) TO service_role;