-- Allow guests (without a member account) to check out in the public shop.
-- Idempotent; run once in production after shop.sql.
begin;

create or replace function reserve_guest_shop_order(
  p_order_id uuid,
  p_buyer_name text,
  p_buyer_email text,
  p_items jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := trim(coalesce(p_buyer_name, ''));
  v_email text := lower(trim(coalesce(p_buyer_email, '')));
  v_item jsonb;
  v_variant product_variants%rowtype;
  v_product products%rowtype;
  v_qty integer;
  v_reserved integer;
  v_total integer := 0;
begin
  if length(v_name) not between 1 and 200 or length(v_email) not between 3 and 200 then
    raise exception 'shop:invalid_cart';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'shop:invalid_cart';
  end if;

  insert into shop_orders (id, member_id, buyer_name, buyer_email)
    values (p_order_id, null, v_name, v_email);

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

revoke all on function reserve_guest_shop_order(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function reserve_guest_shop_order(uuid, text, text, jsonb) to service_role;

commit;
