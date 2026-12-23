-- Run in local Supabase with psql -v ON_ERROR_STOP=1. No persistent data.
begin;
set local role service_role;
do $$
declare p uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); sale uuid:=gen_random_uuid(); cart jsonb;
begin
  insert into products(id,name,price_cents,status) values (p,'Ledger test',2500,'live');
  insert into product_variants(id,product_id,label,stock) values (v,p,'M',1);
  cart:=jsonb_build_array(jsonb_build_object('variant_id',v,'quantity',1));
  begin
    perform record_counter_sale(sale,v,2000,'Cash','note');
    raise exception 'stale price accepted';
  exception when others then if sqlerrm <> 'shop:price_changed' then raise; end if; end;
  update products set status='draft' where id=p;
  begin
    perform reserve_guest_shop_order(gen_random_uuid(),'Test','test@example.org',cart);
    raise exception 'draft available online';
  exception when others then if sqlerrm <> 'shop:unavailable' then raise; end if; end;
  perform record_counter_sale(sale,v,2500,'Cash','note');
  assert (select status='draft' from products where id=p);
  update products set status='live' where id=p;
  assert (select count(*)=1 from sales_ledger where reference=sale and amount_cents=2500 and note='note');
  begin
    perform reserve_guest_shop_order(gen_random_uuid(),'Test','test@example.org',cart);
    raise exception 'oversold';
  exception when others then if sqlerrm <> 'shop:sold_out' then raise; end if; end;
  update shop_orders set status='failed',picked_up_at=null where id=sale and in_person_method is not null;
  assert not exists(select from sales_ledger where reference=sale);
  perform reserve_guest_shop_order(gen_random_uuid(),'Test','test@example.org',cart);
  assert not has_table_privilege('anon','sales_ledger','select');
  assert not has_function_privilege('authenticated','record_counter_sale(uuid,uuid,integer,text,text)','execute');
end;
$$;
rollback;
