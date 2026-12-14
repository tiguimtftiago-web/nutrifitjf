create table public.customer_delivery_addresses (
  customer_profile_id uuid primary key references public.customer_profiles(id) on delete cascade,
  street text not null check (length(trim(street)) > 0),
  address_number text not null check (length(trim(address_number)) > 0),
  neighborhood text not null check (length(trim(neighborhood)) > 0),
  city text not null check (length(trim(city)) > 0),
  state text not null check (state ~ '^[A-Z]{2}$'),
  cep text not null check (cep ~ '^[0-9]{8}$')
);
alter table public.customer_delivery_addresses enable row level security;
revoke all on public.customer_delivery_addresses from public, anon, authenticated;
grant select on public.customer_delivery_addresses to authenticated;
grant select, insert, update, delete on public.customer_delivery_addresses to service_role;
create policy customer_delivery_addresses_admin_read
on public.customer_delivery_addresses for select to authenticated
using ((select public.is_admin_user()));
