-- Kuryer addimlari, qapida hissevi qaytarma, odenis, kuryer kassasi ve statistika.
begin;

alter table public.orders
  add column assigned_at timestamptz,
  add column picked_up_at timestamptz,
  add column delivered_at timestamptz,           -- musteriye tehvil (ve ya qapida qaytarma) vaxti
  add column paid_at timestamptz,
  add column paid_method public.payment_method,  -- faktiki odenis usulu
  add column paid_amount numeric(10,2);
alter table public.order_items
  add column picked_up_at timestamptz,
  add column outcome text check (outcome in ('sold','returned','cancelled')),
  add column order_number text;                  -- magaza sifarisi gormur, amma nomresini bilmelidir
update public.order_items i set order_number = o.number from public.orders o where o.id = i.order_id;
update public.order_items i set outcome = 'cancelled' from public.orders o where o.id = i.order_id and o.status = 'cancelled' and i.status <> 'unavailable';
create function private.set_item_order_number() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select number into new.order_number from public.orders where id = new.order_id;
  return new;
end $$;
create trigger order_item_number before insert on public.order_items for each row execute function private.set_item_order_number();

create table public.courier_settlements (
  id uuid primary key default gen_random_uuid(),
  courier_id uuid not null references public.profiles(id),
  amount numeric(10,2) not null check (amount > 0),
  received_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.orders add column settlement_id uuid references public.courier_settlements(id);
create index on public.courier_settlements(courier_id);
create index on public.orders(delivered_at);
create index on public.orders(settlement_id);
alter table public.courier_settlements enable row level security;
revoke all on public.courier_settlements from anon, authenticated;
grant all on public.courier_settlements to service_role;
grant select on public.courier_settlements to authenticated;
create policy "kassa: kuryer ve admin" on public.courier_settlements for select to authenticated
  using (courier_id = (select auth.uid()) or (select private.is_admin()));

-- Kohne sifarisler: bitmis olanlar odenilmis sayilir
update public.orders o set
  delivered_at = coalesce((select max(h.created_at) from public.order_status_history h where h.order_id = o.id and h.status = o.status), o.created_at),
  picked_up_at = (select max(h.created_at) from public.order_status_history h where h.order_id = o.id and h.status = 'on_the_way')
where o.status in ('delivered','returned');
update public.orders set paid_at = delivered_at, paid_method = payment, paid_amount = total where status = 'delivered';
update public.orders set paid_at = delivered_at, paid_method = payment, paid_amount = 0 where status = 'returned';
update public.orders o set picked_up_at = coalesce((select max(h.created_at) from public.order_status_history h where h.order_id = o.id and h.status = 'on_the_way'), now())
where o.status = 'on_the_way';
update public.order_items i set
  picked_up_at = o.picked_up_at,
  outcome = case o.status when 'delivered' then 'sold' when 'returned' then 'returned' end
from public.orders o where o.id = i.order_id and i.status = 'confirmed' and o.status in ('on_the_way','delivered','returned');

create function private.is_courier() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('courier','admin')) $$;

-- Sifarisi kilidleyir ve icazeni yoxlayir: teyin olunmus kuryer ve ya admin
create function private.lock_delivery(p_order uuid) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or not (private.is_admin() or (o.courier_id is not null and o.courier_id = auth.uid() and private.is_courier())) then
    raise exception 'FORBIDDEN';
  end if;
  return o;
end $$;

-- ---------- Admin ----------
create or replace function public.assign_courier(p_order uuid, p_courier uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_courier is not null and not exists (select 1 from public.profiles where id = p_courier and role in ('courier','admin')) then
    raise exception 'NOT_A_COURIER'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found or o.status <> 'confirmed' then raise exception 'INVALID_TRANSITION'; end if;
  if exists (select 1 from public.order_items where order_id = p_order and picked_up_at is not null) then raise exception 'ALREADY_PICKED'; end if;
  update public.orders set courier_id = p_courier, assigned_at = case when p_courier is null then null else now() end where id = p_order;
end $$;

-- Bezi mallar magazada yoxdursa, qalanlari ile davam (musteri ile razilasandan sonra)
create function public.continue_partial(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found or o.status <> 'new'
     or exists (select 1 from public.order_items where order_id = p_order and status = 'pending')
     or not exists (select 1 from public.order_items where order_id = p_order and status = 'confirmed') then
    raise exception 'INVALID_TRANSITION'; end if;
  update public.orders set status = 'confirmed',
    subtotal = (select sum(unit_price * qty) from public.order_items where order_id = p_order and status = 'confirmed')
  where id = p_order;
end $$;

-- Artiq yalniz legv ucundur; qalan addimlar asagidaki funksiyalardadir
create or replace function public.set_order_status(p_order uuid, p_status public.order_status) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record;
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found or p_status is distinct from 'cancelled' or o.status not in ('new','confirmed') then raise exception 'INVALID_TRANSITION'; end if;
  for r in select variant_id, qty from public.order_items
           where order_id = p_order and status <> 'unavailable' and variant_id is not null order by variant_id loop
    update public.product_variants set stock = stock + r.qty where id = r.variant_id;
  end loop;
  update public.order_items set outcome = 'cancelled' where order_id = p_order and status <> 'unavailable';
  update public.orders set status = 'cancelled' where id = p_order;
end $$;

create function public.admin_set_courier(p_email text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid; r public.user_role;
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  select p.id, p.role into u, r from auth.users a join public.profiles p on p.id = a.id where lower(a.email) = lower(trim(p_email));
  if u is null then raise exception 'USER_NOT_FOUND'; end if;
  if r = 'admin' then raise exception 'IS_ADMIN'; end if;
  if not p_active and exists (select 1 from public.orders where courier_id = u and
      (status in ('confirmed','on_the_way') or (status in ('delivered','returned') and paid_at is null)
       or (paid_method = 'cash' and paid_amount > 0 and settlement_id is null))) then raise exception 'COURIER_BUSY'; end if;
  update public.profiles set role = case when p_active then 'courier' else 'customer' end::public.user_role where id = u;
end $$;

-- Kuryerin yigdigi nagd pulu admin tehvil alir
create function public.settle_courier(p_courier uuid) returns numeric
language plpgsql security definer set search_path = '' as $$
declare ids uuid[]; v numeric; s uuid;
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.profiles where id = p_courier for update;
  select array_agg(id), sum(paid_amount) into ids, v from public.orders
    where courier_id = p_courier and paid_method = 'cash' and paid_amount > 0 and settlement_id is null;
  if ids is null then raise exception 'NO_CASH'; end if;
  insert into public.courier_settlements(courier_id, amount, received_by) values (p_courier, v, auth.uid()) returning id into s;
  update public.orders set settlement_id = s where id = any(ids);
  return v;
end $$;

-- ---------- Kuryer ----------
-- 1) Mali magazadan goturur. p_store null: butun magazalar. Hamisi goturulende sifaris yola cixir.
create function public.pickup_items(p_order uuid, p_store uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  o := private.lock_delivery(p_order);
  if o.status <> 'confirmed' then raise exception 'INVALID_TRANSITION'; end if;
  update public.order_items set picked_up_at = now()
    where order_id = p_order and status = 'confirmed' and picked_up_at is null and (p_store is null or store_id = p_store);
  if not found then raise exception 'INVALID_TRANSITION'; end if;
  update public.orders set courier_id = coalesce(courier_id, auth.uid()), assigned_at = coalesce(assigned_at, now()) where id = p_order;
  if not exists (select 1 from public.order_items where order_id = p_order and status = 'confirmed' and picked_up_at is null) then
    update public.orders set status = 'on_the_way', picked_up_at = now() where id = p_order;
  end if;
end $$;

-- 2) Musteriye tehvil. p_kept: musterinin goturduyu mallar; qalanlari qaytarilir ve stoka qayidir.
create function public.complete_delivery(p_order uuid, p_kept uuid[]) returns numeric
language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record; v_sub numeric; k uuid[] := coalesce(p_kept, '{}');
begin
  o := private.lock_delivery(p_order);
  if o.status <> 'on_the_way' then raise exception 'INVALID_TRANSITION'; end if;
  if exists (select 1 from unnest(k) x where x is null or not exists
      (select 1 from public.order_items where id = x and order_id = p_order and status = 'confirmed')) then raise exception 'INVALID_INPUT'; end if;
  update public.order_items set outcome = case when id = any(k) then 'sold' else 'returned' end
    where order_id = p_order and status = 'confirmed';
  for r in select variant_id, qty from public.order_items
           where order_id = p_order and outcome = 'returned' and variant_id is not null order by variant_id loop
    update public.product_variants set stock = stock + r.qty where id = r.variant_id;
  end loop;
  select coalesce(sum(unit_price * qty), 0) into v_sub from public.order_items where order_id = p_order and outcome = 'sold';
  update public.orders set subtotal = v_sub, delivered_at = now(), courier_id = coalesce(courier_id, auth.uid()),
    status = case when v_sub > 0 then 'delivered' else 'returned' end::public.order_status
  where id = p_order returning * into o;
  return o.total;
end $$;

-- 3) Odenis. p_method null: yalniz tam qaytarmada, musteri catdirilma haqqini odemeyibse.
create function public.collect_payment(p_order uuid, p_method public.payment_method) returns numeric
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  o := private.lock_delivery(p_order);
  if o.status not in ('delivered','returned') or o.paid_at is not null then raise exception 'INVALID_TRANSITION'; end if;
  if p_method is null and o.status <> 'returned' then raise exception 'INVALID_INPUT'; end if;
  update public.orders set paid_at = now(), paid_method = p_method, paid_amount = case when p_method is null then 0 else total end
  where id = p_order returning * into o;
  return o.paid_amount;
end $$;

-- Kuryerin aciq isleri. Komissiya kimi daxili melumat verilmir.
create function public.courier_orders() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_courier() then raise exception 'FORBIDDEN'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id, 'number', o.number, 'status', o.status, 'customer_name', o.customer_name, 'phone', o.phone, 'address', o.address,
      'zone', z.name, 'note', o.note, 'payment', o.payment, 'delivery_fee', o.delivery_fee, 'total', o.total, 'created_at', o.created_at,
      'items', (select jsonb_agg(jsonb_build_object('id', i.id, 'product_name', i.product_name, 'color', i.color, 'size', i.size, 'qty', i.qty,
          'unit_price', i.unit_price, 'picked', i.picked_up_at is not null, 'outcome', i.outcome,
          'store_id', s.id, 'store', s.name, 'spot', s.spot, 'store_phone', s.phone) order by s.name, i.product_name)
        from public.order_items i join public.stores s on s.id = i.store_id where i.order_id = o.id and i.status = 'confirmed')
    ) order by o.assigned_at), '[]') from public.orders o join public.delivery_zones z on z.id = o.zone_id
    where o.courier_id = auth.uid() and (o.status in ('confirmed','on_the_way') or (o.status in ('delivered','returned') and o.paid_at is null)));
end $$;

-- Hesablasmaya yalniz satilmis mallar dusur (musterinin qaytardiqlari yox)
create or replace function public.create_payout(p_store uuid) returns public.payouts
language plpgsql security definer set search_path = '' as $$
declare p public.payouts; ids uuid[];
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.stores where id = p_store for update;
  select array_agg(id) into ids from public.order_items where store_id = p_store and payout_id is null and outcome = 'sold';
  if ids is null then raise exception 'NOTHING_TO_PAY'; end if;
  insert into public.payouts(store_id, gross, commission)
    select p_store, sum(unit_price*qty), sum(round(unit_price*qty*commission_pct/100, 2)) from public.order_items where id = any(ids)
    returning * into p;
  update public.order_items set payout_id = p.id where id = any(ids);
  return p;
end $$;

-- ---------- Statistika (Baki vaxti ile, tehvil tarixine gore) ----------
create function private.period_start(p text) returns timestamp language plpgsql stable set search_path = '' as $$
declare n timestamp := now() at time zone 'Asia/Baku';
begin
  return case p when 'today' then date_trunc('day', n) when 'week' then date_trunc('week', n) when 'month' then date_trunc('month', n)
    when 'year' then date_trunc('year', n) when 'all' then timestamp '2000-01-01' end;
end $$;

create function private.sales_stats(p_store uuid, p_period text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare f timestamp := private.period_start(p_period); n timestamp := now() at time zone 'Asia/Baku'; a timestamp; z timestamp; g text; res jsonb;
begin
  if f is null then raise exception 'INVALID_INPUT'; end if;
  if p_period = 'today' then g := 'hour'; a := f; z := f + interval '23 hours';
  elsif p_period = 'week' then g := 'day'; a := f; z := f + interval '6 days';
  elsif p_period = 'month' then g := 'day'; a := f; z := f + interval '1 month' - interval '1 day';
  elsif p_period = 'year' then g := 'month'; a := f; z := f + interval '11 months';
  else g := 'month'; z := date_trunc('month', n);
    select greatest(least(date_trunc('month', min(o.delivered_at at time zone 'Asia/Baku')), z - interval '5 months'), z - interval '35 months') into a
      from public.orders o join public.order_items i on i.order_id = o.id where i.outcome is not null and (p_store is null or i.store_id = p_store);
    a := coalesce(a, z - interval '5 months');
  end if;
  with l as (
    select i.order_id, i.product_name, i.qty, i.outcome, i.unit_price * i.qty as amount,
      round(i.unit_price * i.qty * i.commission_pct / 100, 2) as com, o.delivered_at at time zone 'Asia/Baku' as d
    from public.order_items i join public.orders o on o.id = i.order_id
    where i.outcome is not null and (p_store is null or i.store_id = p_store)
  ), c as (select * from l where d >= f)
  select jsonb_build_object(
    'orders', (select count(distinct order_id) from c where outcome = 'sold'),
    'sold_qty', (select coalesce(sum(qty),0) from c where outcome = 'sold'),
    'gross', (select coalesce(sum(amount),0) from c where outcome = 'sold'),
    'commission', (select coalesce(sum(com),0) from c where outcome = 'sold'),
    'returned_qty', (select coalesce(sum(qty),0) from c where outcome = 'returned'),
    'returned_gross', (select coalesce(sum(amount),0) from c where outcome = 'returned'),
    'periods', (select jsonb_object_agg(p, (select coalesce(sum(amount),0) from l where outcome = 'sold' and d >= private.period_start(p)))
                from unnest(array['today','week','month','year','all']) p),
    'unit', g,
    'series', (select jsonb_agg(jsonb_build_object('t', to_char(b, 'YYYY-MM-DD"T"HH24:00'), 'gross', v.a, 'qty', v.q) order by b)
      from generate_series(a, z, ('1 ' || g)::interval) b
      cross join lateral (select coalesce(sum(amount),0) a, coalesce(sum(qty),0) q from l where outcome = 'sold' and date_trunc(g, d) = b) v),
    'products', (select coalesce(jsonb_agg(x order by x.gross desc, x.sold desc, x.name), '[]') from
      (select product_name as name, coalesce(sum(qty) filter (where outcome='sold'),0) as sold, coalesce(sum(amount) filter (where outcome='sold'),0) as gross,
        coalesce(sum(qty) filter (where outcome='returned'),0) as returned from c group by product_name order by 3 desc, 2 desc limit 50) x)
  ) into res;
  return res;
end $$;

create function public.store_stats(p_store uuid, p_period text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.owns_store(p_store) or private.is_admin()) then raise exception 'FORBIDDEN'; end if;
  return private.sales_stats(p_store, p_period) || jsonb_build_object(
    'balance', (select coalesce(sum(unit_price*qty - round(unit_price*qty*commission_pct/100,2)),0) from public.order_items
                where store_id = p_store and outcome = 'sold' and payout_id is null),
    'paid_out', (select coalesce(sum(net),0) from public.payouts where store_id = p_store),
    'unavailable', (select count(*) from public.order_items where store_id = p_store and status = 'unavailable'
                    and created_at at time zone 'Asia/Baku' >= private.period_start(p_period)));
end $$;

create function private.courier_rows(p_courier uuid, p_period text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.delivered desc, x.name), '[]') from (
    select p.id, coalesce(p.full_name, 'Adsız') as name, p.phone, p.role,
      count(o.id) filter (where o.status = 'delivered' and w.y) as delivered,
      count(o.id) filter (where o.status = 'returned' and w.y) as returned,
      count(o.id) filter (where o.status = 'delivered' and w.y and exists
        (select 1 from public.order_items i where i.order_id = o.id and i.outcome = 'returned')) as partial,
      count(o.id) filter (where o.status in ('confirmed','on_the_way')) as active,
      coalesce(sum(o.paid_amount) filter (where o.paid_method = 'cash' and w.y), 0) as cash,
      coalesce(sum(o.paid_amount) filter (where o.paid_method = 'card' and w.y), 0) as card,
      round(avg(extract(epoch from o.delivered_at - o.picked_up_at) / 60) filter (where w.y)) as avg_minutes,
      coalesce(sum(o.paid_amount) filter (where o.paid_method = 'cash' and o.settlement_id is null), 0) as on_hand
    from public.profiles p left join public.orders o on o.courier_id = p.id
    left join lateral (select o.delivered_at at time zone 'Asia/Baku' >= private.period_start(p_period) as y) w on true
    where (p_courier is null or p.id = p_courier)
    group by p.id having p.role = 'courier' or count(o.id) > 0
  ) x $$;

create function public.courier_stats(p_period text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_courier() or private.period_start(p_period) is null then raise exception 'FORBIDDEN'; end if;
  return private.courier_rows(auth.uid(), p_period) -> 0;
end $$;

create function public.admin_stats(p_period text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare f timestamp := private.period_start(p_period);
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  return private.sales_stats(null, p_period) || jsonb_build_object(
    'fees', (select coalesce(sum(delivery_fee),0) from public.orders where paid_amount > 0 and delivered_at at time zone 'Asia/Baku' >= f),
    'statuses', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.orders
                 where created_at at time zone 'Asia/Baku' >= f group by status) q),
    'unpaid', (select coalesce(sum(total),0) from public.orders where status = 'delivered' and paid_at is null),
    'stores', (select coalesce(jsonb_agg(x order by x.gross desc, x.name), '[]') from (
      select s.id, s.name, s.status,
        coalesce(sum(i.qty) filter (where i.outcome='sold' and i.y),0) as sold, coalesce(sum(i.amount) filter (where i.outcome='sold' and i.y),0) as gross,
        coalesce(sum(i.com) filter (where i.outcome='sold' and i.y),0) as commission, coalesce(sum(i.qty) filter (where i.outcome='returned' and i.y),0) as returned,
        coalesce(sum(i.amount - i.com) filter (where i.outcome='sold' and i.payout_id is null),0) as balance
      from public.stores s left join lateral (select oi.qty, oi.outcome, oi.payout_id, oi.unit_price*oi.qty as amount,
          round(oi.unit_price*oi.qty*oi.commission_pct/100,2) as com, o.delivered_at at time zone 'Asia/Baku' >= f as y
        from public.order_items oi join public.orders o on o.id = oi.order_id where oi.store_id = s.id and oi.outcome is not null) i on true
      group by s.id) x),
    'zones', (select coalesce(jsonb_agg(x order by x.orders desc, x.name), '[]') from (
      select z.name, count(*) as orders, sum(o.subtotal) as gross from public.orders o join public.delivery_zones z on z.id = o.zone_id
      where o.status = 'delivered' and o.delivered_at at time zone 'Asia/Baku' >= f group by z.id) x),
    'couriers', private.courier_rows(null, p_period));
end $$;

-- ---------- Huquqlar ----------
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.owns_store(uuid), private.owns_product(uuid), private.product_is_public(uuid)
  to anon, authenticated, service_role;
revoke execute on function public.continue_partial(uuid), public.admin_set_courier(text,boolean), public.settle_courier(uuid),
  public.pickup_items(uuid,uuid), public.complete_delivery(uuid,uuid[]), public.collect_payment(uuid,public.payment_method),
  public.courier_orders(), public.store_stats(uuid,text), public.courier_stats(text), public.admin_stats(text) from public, anon;
grant execute on function public.continue_partial(uuid), public.admin_set_courier(text,boolean), public.settle_courier(uuid),
  public.pickup_items(uuid,uuid), public.complete_delivery(uuid,uuid[]), public.collect_payment(uuid,public.payment_method),
  public.courier_orders(), public.store_stats(uuid,text), public.courier_stats(text), public.admin_stats(text) to authenticated;

commit;
