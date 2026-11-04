-- SOUS SOL members-only merch shop. Idempotent; run once in production after stripe-integration.sql.
-- Pickup at an event, no shipping. Product photos reuse the private 'mementos' bucket.
begin;

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  description text,
  price_cents integer not null check (price_cents >= 50),
  images text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'teaser', 'live', 'sold_out')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  label text not null check (length(trim(label)) between 1 and 50),
  stock integer check (stock is null or stock >= 0), -- null = unlimited
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists product_variants_product_id_idx on product_variants(product_id);

create table if not exists shop_orders (
  id uuid primary key,
  member_id uuid references members(id) on delete set null,
  buyer_name text not null,
  buyer_email text not null,
  total_amount_cents integer not null default 0,
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'refunded', 'picked_up')),
  picked_up_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists shop_orders_status_idx on shop_orders(status);
create index if not exists shop_orders_payment_intent_idx on shop_orders(stripe_payment_intent_id);

create table if not exists shop_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references shop_orders(id) on delete cascade,
  variant_id uuid not null references product_variants(id) on delete restrict,
  quantity integer not null check (quantity between 1 and 10),
  unit_price_cents integer not null check (unit_price_cents >= 0)
);
create index if not exists shop_order_items_order_id_idx on shop_order_items(order_id);
create index if not exists shop_order_items_variant_id_idx on shop_order_items(variant_id);

alter table products enable row level security;
alter table product_variants enable row level security;
alter table shop_orders enable row level security;
alter table shop_order_items enable row level security;
revoke all on products, product_variants, shop_orders, shop_order_items from anon, authenticated;
grant all on products, product_variants, shop_orders, shop_order_items to service_role;

-- Reserves stock for a whole cart atomically. Raises 'shop:<reason>' on any problem, which rolls
-- back the order and its items; returns the order total in cents.
create or replace function reserve_shop_order(p_order_id uuid, p_member_id uuid, p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member members%rowtype;
  v_item jsonb;
  v_variant product_variants%rowtype;
  v_product products%rowtype;
  v_qty integer;
  v_reserved integer;
  v_total integer := 0;
begin
  select * into v_member from members where id = p_member_id;
  if not found or not v_member.is_active or v_member.role not in ('outer', 'inner') then
    raise exception 'shop:not_member';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'shop:invalid_cart';
  end if;

  insert into shop_orders (id, member_id, buyer_name, buyer_email)
    values (p_order_id, p_member_id, v_member.name, lower(v_member.email));

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty not between 1 and 10 then raise exception 'shop:invalid_cart'; end if;

    -- Row lock serialises parallel checkouts for the same size.
    select * into v_variant from product_variants where id = (v_item->>'variant_id')::uuid for update;
    if not found or not v_variant.is_active then raise exception 'shop:unavailable'; end if;
    select * into v_product from products where id = v_variant.product_id;
    if v_product.status <> 'live' then raise exception 'shop:unavailable'; end if;

    if v_variant.stock is not null then
      select coalesce(sum(i.quantity), 0) into v_reserved
        from shop_order_items i join shop_orders o on o.id = i.order_id
        where i.variant_id = v_variant.id and o.status in ('pending', 'paid', 'picked_up');
      if v_reserved + v_qty > v_variant.stock then raise exception 'shop:sold_out'; end if;
    end if;

    insert into shop_order_items (order_id, variant_id, quantity, unit_price_cents)
      values (p_order_id, v_variant.id, v_qty, v_product.price_cents);
    v_total := v_total + v_qty * v_product.price_cents;
  end loop;

  if v_total < 50 then raise exception 'shop:invalid_cart'; end if;
  update shop_orders set total_amount_cents = v_total where id = p_order_id;
  return v_total;
end;
$$;

create or replace function fulfill_shop_order(p_order_id uuid, p_checkout_session_id text, p_payment_intent_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_changed integer;
begin
  update shop_orders set status = 'paid', stripe_payment_intent_id = p_payment_intent_id
  where id = p_order_id and status = 'pending' and stripe_checkout_session_id = p_checkout_session_id;
  get diagnostics v_changed = row_count;
  return v_changed = 1;
end;
$$;

revoke all on function reserve_shop_order(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function reserve_shop_order(uuid, uuid, jsonb) to service_role;
revoke all on function fulfill_shop_order(uuid, text, text) from public, anon, authenticated;
grant execute on function fulfill_shop_order(uuid, text, text) to service_role;

commit;
