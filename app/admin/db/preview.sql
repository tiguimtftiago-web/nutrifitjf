-- Aplicar apenas em ambiente de homologação, em transação única.
begin;
create table public.admin_order_changes(
 revision bigint generated always as identity primary key,
 order_id uuid not null, source text not null, changed_at timestamptz not null default clock_timestamp(),
 actor uuid default auth.uid(), action text not null, previous jsonb, current_row jsonb
);
create table public.admin_box_reservations(
 delivery_id uuid primary key references public.delivery_orders(id),
 order_id uuid not null references public.customer_orders(id),
 item_id uuid not null references public.inventory_items(id),
 pot text not null, qty int not null check(qty>0)
);
alter table public.admin_order_changes enable row level security;
alter table public.admin_box_reservations enable row level security;
revoke all on public.admin_order_changes, public.admin_box_reservations from public, anon, authenticated;
grant select on public.admin_order_changes, public.admin_box_reservations to authenticated;
create policy admin_read on public.admin_order_changes for select to authenticated using(public.is_admin_user());
create policy admin_read on public.admin_box_reservations for select to authenticated using(public.is_admin_user());

create function public.admin_track_revision() returns trigger language plpgsql security definer set search_path='' as $$
declare before_row jsonb:=to_jsonb(old); after_row jsonb:=to_jsonb(new); obj jsonb:=coalesce(after_row,before_row); oid uuid;
begin
 if before_row is not distinct from after_row then return null; end if;
 if tg_table_name='customer_order_meal_components' then
  select order_id into oid from public.customer_order_meal_lines where id=(obj->>'meal_line_id')::uuid;
 else oid:=(obj->>'order_id')::uuid; end if;
 if oid is not null then
  insert into public.admin_order_changes(order_id,source,action,previous,current_row)
  values(oid,tg_table_name,tg_op,before_row,after_row);
 end if;
 return null;
end $$;
revoke all on function public.admin_track_revision() from public,anon,authenticated;
create trigger nf_line_revision after insert or update or delete on public.customer_order_meal_lines for each row execute function public.admin_track_revision();
create trigger nf_component_revision after insert or update or delete on public.customer_order_meal_components for each row execute function public.admin_track_revision();
create trigger nf_delivery_revision after insert or update or delete on public.delivery_orders for each row execute function public.admin_track_revision();
create trigger nf_reservation_revision after insert or update or delete on public.admin_box_reservations for each row execute function public.admin_track_revision();

create function public.admin_reserve_box(p_delivery uuid,p_order uuid,p_item uuid,p_pot text,p_meals integer)
returns integer language plpgsql security definer set search_path='' as $$
declare d public.delivery_orders%rowtype; physical numeric; cap integer; needed integer; held integer;
begin
 if public.is_admin_user() is not true then raise exception 'Acesso administrativo necessário'; end if;
 select * into strict d from public.delivery_orders where id=p_delivery for update;
 if d.order_id is distinct from p_order or d.order_id is null then raise exception 'Pedido alterado'; end if;
 if p_item is null then delete from public.admin_box_reservations where delivery_id=d.id; return 0; end if;
 perform 1 from public.customer_orders where id=p_order and status not in ('cancelado','entregue') for update;
 if not found or d.status not in ('pendente','em_rota') or d.meal_quantity is distinct from p_meals or coalesce(p_meals,0)<1
 or exists(select 1 from public.delivery_box_records where delivery_id=d.id and (packed_at is not null or historical))
 then raise exception 'Remessa inválida ou já embalada'; end if;
 select current_quantity into strict physical from public.inventory_items where id=p_item and active and unit='un' and name like 'Caixa de envio CX %' for update;
 select capacity into strict cap from public.shipping_box_capacity where item_id=p_item and pot=trim(p_pot) and capacity>0 for share;
 needed:=ceil(p_meals::numeric/cap);
 select coalesce(sum(qty),0) into held from public.admin_box_reservations where item_id=p_item and delivery_id<>p_delivery;
 if physical is null or needed+held>physical then raise exception 'Saldo disponível insuficiente'; end if;
 insert into public.admin_box_reservations values(d.id,p_order,p_item,trim(p_pot),needed)
 on conflict(delivery_id) do update set item_id=excluded.item_id,pot=excluded.pot,qty=excluded.qty,order_id=excluded.order_id;
 return needed;
end $$;
revoke all on function public.admin_reserve_box(uuid,uuid,uuid,text,integer) from public,anon;
grant execute on function public.admin_reserve_box(uuid,uuid,uuid,text,integer) to authenticated;

create function public.admin_release_box() returns trigger language plpgsql security definer set search_path='' as $$
declare b record;
begin
 if tg_table_name='delivery_box_records' then
  if new.packed_at is null or new.historical then return null; end if;
  delete from public.admin_box_reservations where delivery_id=new.delivery_id;
  for b in select i.id,i.current_quantity from public.inventory_items i join jsonb_array_elements(new.boxes) x on i.id::text=x->>'id' order by i.id for update of i loop
   if b.current_quantity < (select coalesce(sum(qty),0) from public.admin_box_reservations where item_id=b.id) then raise exception 'Caixa reservada para outra remessa'; end if;
  end loop;
 elsif tg_table_name='delivery_orders' then
  if new.status='cancelada' or old.meal_quantity is distinct from new.meal_quantity or old.order_id is distinct from new.order_id then
   delete from public.admin_box_reservations where delivery_id=new.id;
  end if;
 elsif new.status='cancelado' then delete from public.admin_box_reservations where order_id=new.id;
 end if;
 return null;
end $$;
revoke all on function public.admin_release_box() from public,anon,authenticated;
create trigger nf_packed after insert or update of packed_at on public.delivery_box_records for each row execute function public.admin_release_box();
create trigger nf_cancel_delivery after update of status,meal_quantity,order_id on public.delivery_orders for each row execute function public.admin_release_box();
create trigger nf_cancel_order after update of status on public.customer_orders for each row execute function public.admin_release_box();
commit;
