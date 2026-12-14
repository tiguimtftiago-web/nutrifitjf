alter table public.customer_delivery_addresses alter column cep drop not null;
alter table public.customer_delivery_addresses add column address_complement text;
