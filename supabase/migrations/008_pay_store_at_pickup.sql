-- Kuryer mali goturende magazanin payini (qiymet minus komissiya) yerinde odeyir, qaytaranda hemin pulu geri alir.
-- Magaza ile aramizda borc qalmir, ona gore hesablasma sistemi legv olunur. Kuryerin kassasi bir jurnaldan hesablanir.
begin;

alter table public.order_items
  add column store_paid numeric(10,2),        -- goturende bu mal ucun magazaya verilen pul
  add column store_refund numeric(10,2);      -- mal qayidanda magazadan geri alinan pul

-- Musbet: kuryerin uzerine pul geldi. Menfi: uzerinden cixdi.
create table public.courier_cash (
  id bigint generated always as identity primary key,
  courier_id uuid not null references public.profiles(id),
  order_id uuid references public.orders(id) on delete set null,
  store_id uuid references public.stores(id) on delete set null,
  kind text not null check (kind in ('customer','store','refund','advance','settle')),
  amount numeric(10,2) not null check (amount <> 0),
  by_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.courier_cash(courier_id, created_at);
alter table public.courier_cash enable row level security;
revoke all on public.courier_cash from anon, authenticated;
grant all on public.courier_cash to service_role;
grant select on public.courier_cash to authenticated;
create policy "kassa jurnali: kuryer ve admin" on public.courier_cash for select to authenticated
  using (courier_id = (select auth.uid()) or (select private.is_admin()));
insert into public.courier_cash(courier_id, order_id, kind, amount, created_at)
  select courier_id, id, 'customer', paid_amount, paid_at from public.orders
  where courier_id is not null and paid_method = 'cash' and paid_amount > 0 and settlement_id is null;

create function private.courier_balance(p uuid) returns numeric language sql stable security definer set search_path = '' as
$$ select coalesce(sum(amount), 0) from public.courier_cash where courier_id = p $$;
create function private.net(p_price numeric, p_qty int, p_pct numeric) returns numeric language sql immutable set search_path = '' as
$$ select p_price * p_qty - round(p_price * p_qty * p_pct / 100, 2) $$;
create function private.azn(v numeric) returns text language sql immutable set search_path = '' as
$$ select case when v = trunc(v) then trunc(v)::text else to_char(v, 'FM999999990.00') end || ' ₼' $$;

-- 1) Mali goturur ve magazaya odeyir
drop function public.pickup_items(uuid, uuid);
create function public.pickup_items(p_order uuid, p_store uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record; c uuid; total numeric := 0;
begin
  o := private.lock_delivery(p_order);
  if o.status <> 'confirmed' then raise exception 'INVALID_TRANSITION'; end if;
  c := coalesce(o.courier_id, auth.uid());
  for r in with p as (update public.order_items set picked_up_at = now(), store_paid = private.net(unit_price, qty, commission_pct)
             where order_id = p_order and status = 'confirmed' and picked_up_at is null and (p_store is null or store_id = p_store) returning store_id, store_paid)
           select store_id, sum(store_paid) as v from p group by store_id order by store_id loop
    total := total + r.v;
    if r.v <> 0 then insert into public.courier_cash(courier_id, order_id, store_id, kind, amount) values (c, p_order, r.store_id, 'store', -r.v); end if;
    perform private.notify(private.store_people(r.store_id), o.number || ': kuryer malı götürdü', 'Sənə ' || private.azn(r.v) || ' nağd ödədi.', '/shop/orders');
  end loop;
  if not found then raise exception 'INVALID_TRANSITION'; end if;
  update public.orders set courier_id = c, assigned_at = coalesce(assigned_at, now()) where id = p_order;
  if not exists (select 1 from public.order_items where order_id = p_order and status = 'confirmed' and picked_up_at is null) then
    update public.orders set status = 'on_the_way', picked_up_at = now() where id = p_order;
  end if;
  return total;
end $$;

-- 2) Musteriye tehvil. Destden bir mal qayidanda qalani adi qiymete kecir:
--    magazanin qalan mal ucun payi artir, bu ferq qayidan malin geri alinacaq pulundan cixilir.
create or replace function public.complete_delivery(p_order uuid, p_kept uuid[]) returns numeric
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_sub numeric; g uuid; d numeric; k uuid[] := coalesce(p_kept, '{}');
begin
  o := private.lock_delivery(p_order);
  if o.status <> 'on_the_way' then raise exception 'INVALID_TRANSITION'; end if;
  if exists (select 1 from unnest(k) x where x is null or not exists
      (select 1 from public.order_items where id = x and order_id = p_order and status = 'confirmed')) then raise exception 'INVALID_INPUT'; end if;
  update public.order_items set outcome = case when id = any(k) then 'sold' else 'returned' end where order_id = p_order and status = 'confirmed';
  for g in select distinct i.bundle_group from public.order_items i where i.order_id = p_order and i.outcome = 'sold' and exists
      (select 1 from public.order_items x where x.order_id = p_order and x.bundle_group = i.bundle_group and x.outcome = 'returned') loop
    update public.order_items set unit_price = list_price where order_id = p_order and bundle_group = g and outcome = 'sold';
    select sum(private.net(unit_price, qty, commission_pct) - store_paid) into d from public.order_items
      where order_id = p_order and bundle_group = g and outcome = 'sold' and store_paid is not null;
    if d is not null then
      update public.order_items set store_paid = private.net(unit_price, qty, commission_pct) where order_id = p_order and bundle_group = g and outcome = 'sold' and store_paid is not null;
      update public.order_items set store_paid = store_paid - d where id =
        (select id from public.order_items where order_id = p_order and bundle_group = g and outcome = 'returned' and store_paid is not null order by unit_price desc, id limit 1);
    end if;
  end loop;
  select coalesce(sum(unit_price * qty), 0) into v_sub from public.order_items where order_id = p_order and outcome = 'sold';
  update public.orders set subtotal = v_sub, delivered_at = now(), courier_id = coalesce(courier_id, auth.uid()),
    status = case when v_sub > 0 then 'delivered' else 'returned' end::public.order_status
  where id = p_order returning * into o;
  return o.total;
end $$;

-- 3) Musteriden odenis
create or replace function public.collect_payment(p_order uuid, p_method public.payment_method) returns numeric
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  o := private.lock_delivery(p_order);
  if o.status not in ('delivered','returned') or o.paid_at is not null then raise exception 'INVALID_TRANSITION'; end if;
  if p_method is null and o.status <> 'returned' then raise exception 'INVALID_INPUT'; end if;
  update public.orders set paid_at = now(), paid_method = p_method, paid_amount = case when p_method is null then 0 else total end
  where id = p_order returning * into o;
  if p_method = 'cash' and o.paid_amount > 0 then insert into public.courier_cash(courier_id, order_id, kind, amount) values (o.courier_id, o.id, 'customer', o.paid_amount); end if;
  return o.paid_amount;
end $$;

-- 4) Mal magazaya qayidir, pul geri alinir, stok berpa olunur
drop function public.return_to_store(uuid, uuid);
create function public.return_to_store(p_order uuid, p_store uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record; n int := 0; v numeric := 0;
begin
  o := private.lock_delivery(p_order);
  for r in select id, variant_id, qty, coalesce(store_paid, 0) as paid from public.order_items where order_id = p_order and store_id = p_store
           and outcome in ('returned','cancelled') and picked_up_at is not null and returned_to_store_at is null order by variant_id for update loop
    n := n + 1; v := v + r.paid;
    update public.product_variants set stock = stock + r.qty where id = r.variant_id;
    update public.order_items set returned_to_store_at = now(), store_refund = r.paid where id = r.id;
  end loop;
  if n = 0 then raise exception 'INVALID_TRANSITION'; end if;
  if v <> 0 then insert into public.courier_cash(courier_id, order_id, store_id, kind, amount) values (coalesce(o.courier_id, auth.uid()), p_order, p_store, 'refund', v); end if;
  update public.orders set courier_seen_cancel_at = coalesce(courier_seen_cancel_at, now()) where id = p_order and status = 'cancelled';
  perform private.notify(private.store_people(p_store), o.number || ': mal geri qaytarıldı',
    case when v >= 0 then 'Kuryer malı verdi və ' || private.azn(v) || ' geri aldı.' else 'Kuryer malı verdi və ' || private.azn(-v) || ' əlavə ödədi.' end || ' Stok yeniləndi.', '/shop/orders');
  return v;
end $$;

-- 5) Kuryerin kassasi: admin ne qeder oldugunu gorub baglayir (menfidirse, kuryere hemin pulu verir)
drop function public.settle_courier(uuid);
create function public.settle_courier(p_courier uuid, p_amount numeric) returns numeric
language plpgsql security definer set search_path = '' as $$
declare v numeric;
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.profiles where id = p_courier for update;
  v := private.courier_balance(p_courier);
  if v = 0 then raise exception 'NO_CASH'; end if;
  if v is distinct from p_amount then raise exception 'CASH_CHANGED'; end if;
  insert into public.courier_cash(courier_id, kind, amount) values (p_courier, 'settle', -v);
  return v;
end $$;
create function public.give_courier_cash(p_courier uuid, p_amount numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 20000 or not exists (select 1 from public.profiles where id = p_courier and role in ('courier','admin')) then raise exception 'INVALID_INPUT'; end if;
  insert into public.courier_cash(courier_id, kind, amount) values (p_courier, 'advance', round(p_amount, 2));
  perform private.notify(array[p_courier], 'Sənə ' || private.azn(p_amount) || ' nağd verildi', 'Mağazalara ödəmək üçün.', '/courier');
end $$;

-- Kuryerin marsrutu buradan baslayir: bu gun son catdirdigi yer (yoxdursa, sayt Sederekden baslayir)
create function public.courier_last_stop() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('lat', lat, 'lng', lng) from public.orders
  where courier_id = auth.uid() and lat is not null and lng is not null and delivered_at > now() - interval '3 hours'
    and delivered_at > coalesce((select max(picked_up_at) from public.orders where courier_id = auth.uid() and status = 'on_the_way'), '-infinity')
  order by delivered_at desc limit 1 $$;

-- Admin magazani redakte edir
drop function public.admin_update_store(uuid, public.store_status, numeric);
create function public.admin_update_store(p_store uuid, p_status public.store_status, p_commission numeric, p_name text, p_spot text, p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.stores set status = p_status, commission_pct = p_commission, name = trim(p_name), spot = trim(p_spot), phone = trim(p_phone) where id = p_store;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

-- ---------- Magazaya borc sistemi legv olunur ----------
drop function public.create_payout(uuid);
create or replace function public.store_stats(p_store uuid, p_period text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.owns_store(p_store) or private.is_admin()) then raise exception 'FORBIDDEN'; end if;
  return private.sales_stats(p_store, p_period) || jsonb_build_object('cancelled', private.cancel_stats(p_store, p_period));
end $$;

create function pg_temp.patch(f regprocedure, a text, b text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(f);
begin
  if position(a in d) = 0 then raise exception 'unexpected body: %', f; end if;
  execute replace(d, a, b);
end $$;
select pg_temp.patch('private.admin_stats_v1(text)', 'i.y),0) as returned,
        coalesce(sum(i.amount - i.com) filter (where i.outcome=''sold'' and i.payout_id is null),0) as balance', 'i.y),0) as returned');
select pg_temp.patch('private.courier_rows(uuid,text)', 'coalesce(sum(o.paid_amount) filter (where o.paid_method = ''cash'' and o.settlement_id is null), 0) as on_hand',
  'coalesce(sum((select sum(i.store_paid) from public.order_items i where i.order_id = o.id and i.outcome in (''returned'',''cancelled'')
        and i.picked_up_at is not null and i.returned_to_store_at is null)), 0) as refund_due,
      (select coalesce(-sum(k.amount), 0) from public.courier_cash k where k.courier_id = p.id and k.kind = ''store'' and k.created_at at time zone ''Asia/Baku'' >= private.period_start(p_period)) as store_out,
      private.courier_balance(p.id) as on_hand');
select pg_temp.patch('private.courier_rows(uuid,text)', 'or count(o.id) > 0', 'or count(o.id) > 0 or private.courier_balance(p.id) <> 0');
select pg_temp.patch('public.courier_orders()', '''back'', i.returned_to_store_at is not null,',
  '''back'', i.returned_to_store_at is not null, ''pay'', private.net(i.unit_price, i.qty, i.commission_pct), ''refund'', coalesce(i.store_paid, 0),');
select pg_temp.patch('public.admin_set_courier(text,boolean)', 'if not p_active and exists', 'if not p_active and private.courier_balance(u) <> 0 then raise exception ''COURIER_BUSY''; end if;
  if not p_active and exists');
select pg_temp.patch('public.admin_set_courier(text,boolean)', 'or (paid_method = ''cash'' and paid_amount > 0 and settlement_id is null)',
  'or exists (select 1 from public.order_items i where i.order_id = orders.id and i.outcome in (''returned'',''cancelled'') and i.picked_up_at is not null and i.returned_to_store_at is null)');

revoke execute on function private.courier_balance(uuid), private.net(numeric,int,numeric), private.azn(numeric) from public, anon, authenticated;
revoke execute on function public.pickup_items(uuid,uuid), public.return_to_store(uuid,uuid), public.settle_courier(uuid,numeric), public.give_courier_cash(uuid,numeric),
  public.courier_last_stop(), public.admin_update_store(uuid,public.store_status,numeric,text,text,text) from public, anon;
grant execute on function public.pickup_items(uuid,uuid), public.return_to_store(uuid,uuid), public.settle_courier(uuid,numeric), public.give_courier_cash(uuid,numeric),
  public.courier_last_stop(), public.admin_update_store(uuid,public.store_status,numeric,text,text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
