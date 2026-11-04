-- SOUS SOL Stripe ticketing migration. Idempotent; run once in production.
begin;

alter table events add column if not exists ticketing_enabled boolean not null default false;

create table if not exists ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  name text not null,
  price_cents integer not null check (price_cents >= 50),
  capacity_per_ticket integer not null default 1 check (capacity_per_ticket between 1 and 100),
  max_tickets integer check (max_tickets is null or max_tickets >= 1),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists ticket_types_event_id_idx on ticket_types(event_id);

create table if not exists ticket_orders (
  id uuid primary key,
  event_id uuid not null references events(id) on delete cascade,
  ticket_type_id uuid not null references ticket_types(id) on delete restrict,
  buyer_name text not null,
  buyer_email text not null,
  quantity integer not null check (quantity between 1 and 20),
  total_amount_cents integer not null check (total_amount_cents >= 50),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  created_at timestamptz not null default now()
);
create index if not exists ticket_orders_event_id_idx on ticket_orders(event_id);
create index if not exists ticket_orders_ticket_type_id_idx on ticket_orders(ticket_type_id);
create index if not exists ticket_orders_status_idx on ticket_orders(status);

alter table ticket_types enable row level security;
alter table ticket_orders enable row level security;
revoke all on ticket_types, ticket_orders from anon, authenticated;
grant all on ticket_types, ticket_orders to service_role;

create or replace function reserve_ticket_order(
  p_order_id uuid,
  p_event_id uuid,
  p_ticket_type_id uuid,
  p_buyer_name text,
  p_buyer_email text,
  p_quantity integer,
  p_total_amount_cents integer
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type ticket_types%rowtype;
  v_reserved integer;
  v_event_open boolean;
begin
  if p_quantity not between 1 and 20
     or length(trim(p_buyer_name)) not between 1 and 200
     or length(trim(p_buyer_email)) not between 3 and 200 then
    return false;
  end if;

  select * into v_type from ticket_types where id = p_ticket_type_id for update;
  if not found or v_type.event_id <> p_event_id or not v_type.is_active then return false; end if;

  select (ticketing_enabled and status = 'upcoming') into v_event_open
    from events where id = p_event_id;
  if coalesce(v_event_open, false) = false then return false; end if;
  if p_total_amount_cents <> v_type.price_cents * p_quantity then return false; end if;

  if v_type.max_tickets is not null then
    select coalesce(sum(quantity * v_type.capacity_per_ticket), 0) into v_reserved
      from ticket_orders
      where ticket_type_id = p_ticket_type_id and status in ('pending', 'paid');
    if v_reserved + p_quantity * v_type.capacity_per_ticket > v_type.max_tickets then return false; end if;
  end if;

  insert into ticket_orders (
    id, event_id, ticket_type_id, buyer_name, buyer_email, quantity, total_amount_cents
  ) values (
    p_order_id, p_event_id, p_ticket_type_id, trim(p_buyer_name), lower(trim(p_buyer_email)), p_quantity, p_total_amount_cents
  );
  return true;
end;
$$;

create or replace function fulfill_ticket_order(
  p_order_id uuid,
  p_checkout_session_id text,
  p_payment_intent_id text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_changed integer;
begin
  update ticket_orders set
    status = 'paid',
    stripe_checkout_session_id = p_checkout_session_id,
    stripe_payment_intent_id = p_payment_intent_id
  where id = p_order_id
    and status = 'pending'
    and stripe_checkout_session_id = p_checkout_session_id;
  get diagnostics v_changed = row_count;
  return v_changed = 1;
end;
$$;

revoke all on function reserve_ticket_order(uuid, uuid, uuid, text, text, integer, integer) from public, anon, authenticated;
grant execute on function reserve_ticket_order(uuid, uuid, uuid, text, text, integer, integer) to service_role;
revoke all on function fulfill_ticket_order(uuid, text, text) from public, anon, authenticated;
grant execute on function fulfill_ticket_order(uuid, text, text) to service_role;

commit;
