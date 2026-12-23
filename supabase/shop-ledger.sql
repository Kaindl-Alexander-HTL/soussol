-- Run after shop-public.sql. Only the authenticated admin API uses these objects.
begin;
alter table shop_orders add column if not exists in_person_method text
  check (in_person_method in ('Cash','Stripe','Other'));
alter table shop_orders add column if not exists sale_note text;

create table if not exists ledger_entries (
  id uuid primary key,
  entry_date date not null,
  category text not null check (length(trim(category)) between 1 and 80),
  amount_cents integer not null check (amount_cents <> 0),
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now(),
  voided_at timestamptz
);
alter table ledger_entries enable row level security;
revoke all on ledger_entries from public, anon, authenticated;
grant select,insert,update on ledger_entries to service_role;

-- Checkout and counter sales acquire the same variant lock. A stale price
-- or unavailable size rolls back the entire reservation.
create or replace function record_counter_sale(
  p_id uuid, p_variant uuid, p_price integer, p_method text, p_note text
) returns void language plpgsql security invoker set search_path = public as $$
declare
  v_size product_variants%rowtype;
  v_product products%rowtype;
  v_reserved bigint;
begin
  if p_method is null or p_method not in ('Cash','Stripe','Other') or length(p_note)>500 then
    raise exception 'shop:invalid_sale';
  end if;
  -- Only admins can log offline sales of unpublished products. Online checkout
  -- still requires a live product and locks the same size before counting stock.
  select * into v_size from product_variants where id=p_variant for update;
  if not found or not v_size.is_active then raise exception 'shop:unavailable'; end if;
  select * into v_product from products where id=v_size.product_id for share;
  if not found or v_product.status='sold_out' then raise exception 'shop:unavailable'; end if;
  if v_product.price_cents is distinct from p_price then raise exception 'shop:price_changed'; end if;
  if v_size.stock is not null then
    select coalesce(sum(i.quantity),0) into v_reserved
      from shop_order_items i join shop_orders o on o.id=i.order_id
      where i.variant_id=p_variant and o.status in ('pending','paid','picked_up');
    if v_reserved >= v_size.stock then raise exception 'shop:sold_out'; end if;
  end if;
  insert into shop_orders(id,buyer_name,buyer_email,total_amount_cents,status,picked_up_at,in_person_method,sale_note)
    values(p_id,'In person · ' || p_method,'counter@shop.invalid',v_product.price_cents,'picked_up',now(),p_method,p_note);
  insert into shop_order_items(order_id,variant_id,quantity,unit_price_cents)
    values(p_id,p_variant,1,v_product.price_cents);
end;
$$;
revoke all on function record_counter_sale(uuid,uuid,integer,text,text) from public,anon,authenticated;
grant execute on function record_counter_sale(uuid,uuid,integer,text,text) to service_role;

create or replace view sales_ledger with (security_invoker = true) as
select i.id as line_id, o.id as reference, (o.created_at at time zone 'Europe/Vienna')::date as entry_date,
  case when o.in_person_method is null then 'Online' else 'In person' end as channel,
  coalesce(o.in_person_method,'Stripe') as method, p.name as category, v.label as size,
  i.quantity, i.unit_price_cents*i.quantity as amount_cents, o.sale_note as note, o.created_at as recorded_at
from shop_orders o join shop_order_items i on i.order_id=o.id
join product_variants v on v.id=i.variant_id join products p on p.id=v.product_id
where o.status in ('paid','picked_up')
union all
select t.id,t.id,(t.created_at at time zone 'Europe/Vienna')::date,'Ticket','Stripe',
  coalesce(e.title,'Event'),null,t.quantity,t.total_amount_cents,null,t.created_at
from ticket_orders t left join events e on e.id=t.event_id where t.status='paid'
union all
select id,id,entry_date,'Manual',null,category,null,null,amount_cents,note,created_at
from ledger_entries where voided_at is null;
revoke all on sales_ledger from public,anon,authenticated;
grant select on sales_ledger to service_role;
notify pgrst,'reload schema';
commit;
