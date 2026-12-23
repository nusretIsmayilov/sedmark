-- Legv etme (musteri, magaza, admin), bildirisler, magaza loqosu, olcu novleri, unvan koordinatlari.
begin;

-- ---------- Olculer ----------
alter table public.categories drop constraint categories_size_type_check;
alter table public.categories add constraint categories_size_type_check
  check (size_type in ('letter','waist','shoe','shoe_men','shoe_women','shoe_kids','kids','none'));
update public.categories c set size_type = v.t from (values ('Kişi ayaqqabısı','shoe_men'),('Qadın ayaqqabısı','shoe_women'),('Uşaq ayaqqabısı','shoe_kids')) v(n,t)
where c.name = v.n;

-- ---------- Satici hesabi ve magaza loqosu ----------
alter table public.profiles add column is_seller boolean not null default false;
update public.profiles p set is_seller = true where exists (select 1 from public.stores s where s.owner_id = p.id);
create or replace function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name, phone, is_seller)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone', coalesce(new.raw_user_meta_data->>'account_type' = 'seller', false));
  return new;
end $$;
-- Musteri hesabi magaza aca bilmez: yalniz satici ve admin
drop policy "magaza: qeydiyyat" on public.stores;
create policy "magaza: qeydiyyat" on public.stores for insert to authenticated with check (owner_id = (select auth.uid())
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.is_seller or p.role = 'admin')));

alter table public.stores add column logo_path text;
alter table public.stores add constraint stores_logo_own_folder check (logo_path like id::text || '/%');
grant update (logo_path) on public.stores to authenticated;
-- Musteri magazanin yalniz adini ve sekilini gorur (telefon ve yer gizlidir)
create view public.store_cards as select id, name, logo_path from public.stores where status = 'approved';
revoke all on public.store_cards from anon, authenticated;
grant select on public.store_cards to anon, authenticated, service_role;

-- Nomre ile qeydiyyatda sui-istifade limiti (yalniz server yazir)
create table public.signup_log (id bigint generated always as identity primary key, ip_hash text not null, created_at timestamptz not null default now());
create index on public.signup_log(ip_hash, created_at);
alter table public.signup_log enable row level security;
revoke all on public.signup_log from anon, authenticated;
grant all on public.signup_log to service_role;

-- ---------- Sifaris saheleri ----------
alter table public.orders
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180),
  add column cancelled_at timestamptz,
  add column cancel_by text check (cancel_by in ('customer','store','admin')),
  add column cancel_reason text,
  add column courier_seen_cancel_at timestamptz;
alter table public.order_items
  add column image_path text,
  add column cancelled_at timestamptz,
  add column cancel_by text check (cancel_by in ('customer','store','admin')),
  add column cancel_reason text,
  add column returned_to_store_at timestamptz;   -- kuryer mali magazaya qaytardi, stok berpa olundu

update public.orders o set cancel_by = 'admin', cancel_reason = 'Səbəb yazılmayıb', courier_seen_cancel_at = now(),
  cancelled_at = coalesce((select max(h.created_at) from public.order_status_history h where h.order_id = o.id and h.status = 'cancelled'), o.created_at)
where status = 'cancelled';
update public.order_items i set cancel_by = 'admin', cancel_reason = o.cancel_reason, cancelled_at = o.cancelled_at from public.orders o
  where o.id = i.order_id and i.outcome = 'cancelled';
update public.order_items set cancel_by = 'store', cancel_reason = 'Mal qalmayıb', cancelled_at = created_at where status = 'unavailable';
update public.order_items set returned_to_store_at = now() where outcome in ('returned','cancelled') and picked_up_at is not null;

create function private.variant_image(p_variant uuid) returns text language sql stable security definer set search_path = '' as $$
  select i.path from public.product_variants v join public.product_images i on i.product_id = v.product_id
  where v.id = p_variant order by (i.color = v.color) desc nulls last, i.sort limit 1 $$;
update public.order_items set image_path = private.variant_image(variant_id) where variant_id is not null;
create or replace function private.set_item_order_number() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select number into new.order_number from public.orders where id = new.order_id;
  new.image_path := private.variant_image(new.variant_id);
  return new;
end $$;

-- ---------- Bildirisler ----------
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null default '',
  link text not null default '/',
  urgent boolean not null default false,          -- ekranda baglanana qeder qalan xeberdarliq
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on public.notifications(user_id, id desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant all on public.notifications to service_role;
grant select, update (read_at) on public.notifications to authenticated;
create policy "bildiris: ozu gorur" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "bildiris: oxundu" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function private.notify(p_users uuid[], p_title text, p_body text, p_link text, p_urgent boolean default false) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications(user_id, title, body, link, urgent)
  select distinct u, p_title, p_body, p_link, p_urgent from unnest(p_users) u where u is not null and u is distinct from auth.uid() $$;
create function private.admins() returns uuid[] language sql stable security definer set search_path = '' as
$$ select array_agg(id) from public.profiles where role = 'admin' $$;
create function private.order_sellers(p_order uuid) returns uuid[] language sql stable security definer set search_path = '' as
$$ select array_agg(distinct s.owner_id) from public.order_items i join public.stores s on s.id = i.store_id where i.order_id = p_order and i.status <> 'unavailable' $$;

create function private.on_order_change() returns trigger language plpgsql security definer set search_path = '' as $$
declare who text;
begin
  if new.courier_id is not null and new.courier_id is distinct from old.courier_id then
    perform private.notify(array[new.courier_id], new.number || ': yeni çatdırılma', new.address, '/courier');
  end if;
  if new.status is not distinct from old.status then return new; end if;
  if new.status = 'confirmed' then
    perform private.notify(private.admins(), new.number || ': kuryer təyin et', 'Mağaza malı təsdiqlədi.', '/admin');
    perform private.notify(array[new.customer_id], new.number || ' təsdiqləndi', 'Mağaza malı hazırlayır.', '/orders');
  elsif new.status = 'on_the_way' then
    perform private.notify(array[new.customer_id], new.number || ' yoldadır', 'Kuryer malı götürdü və sənə gəlir.', '/orders');
  elsif new.status in ('delivered','returned') then
    perform private.notify(private.order_sellers(new.id), new.number || case when new.status = 'delivered' then ' çatdırıldı' else ': müştəri qaytardı' end, '', '/shop/orders');
  elsif new.status = 'cancelled' then
    who := case new.cancel_by when 'customer' then 'Müştəri' when 'store' then 'Mağaza' else 'Sedmark' end;
    perform private.notify(private.admins(), new.number || ' ləğv edildi', who || ': ' || new.cancel_reason, '/admin');
    perform private.notify(private.order_sellers(new.id), new.number || ' ləğv edildi', who || ': ' || new.cancel_reason, '/shop/orders');
    perform private.notify(array[new.courier_id], new.number || ' LƏĞV EDİLDİ',
      case when old.status = 'on_the_way' then 'Müştəriyə aparma, malı mağazaya qaytar. ' else 'Bu sifarişi götürmə. ' end || who || ': ' || new.cancel_reason, '/courier', true);
    if new.cancel_by <> 'customer' then
      perform private.notify(array[new.customer_id], new.number || ' ləğv edildi', who || ': ' || new.cancel_reason, '/orders', true);
    end if;
  end if;
  return new;
end $$;
create trigger order_notifications after update on public.orders for each row execute function private.on_order_change();

create function private.on_store_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then perform private.notify(private.admins(), 'Yeni mağaza: ' || new.name, 'Təsdiq gözləyir.', '/admin/stores');
  elsif new.status is distinct from old.status then
    perform private.notify(array[new.owner_id], new.name || case new.status when 'approved' then ' təsdiqləndi' when 'suspended' then ' dayandırıldı' else ' yenidən yoxlanılır' end,
      case when new.status = 'approved' then 'Məhsulların indi saytda görünür.' else '' end, '/shop');
  end if;
  return new;
end $$;
create trigger store_notifications after insert or update on public.stores for each row execute function private.on_store_change();

-- ---------- Sifaris vermek (koordinat elave olundu) ----------
alter function public.place_order(uuid,uuid,text,text,text,int,public.payment_method,text,jsonb) rename to place_order_v1;
alter function public.place_order_v1(uuid,uuid,text,text,text,int,public.payment_method,text,jsonb) set schema private;
create function public.place_order(p_key uuid, p_customer uuid, p_name text, p_phone text, p_address text, p_zone int,
  p_payment public.payment_method, p_note text, p_items jsonb, p_lat double precision default null, p_lng double precision default null)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare o public.orders; is_new boolean := not exists (select 1 from public.orders where idempotency_key = p_key);
begin
  o := private.place_order_v1(p_key, p_customer, p_name, p_phone, p_address, p_zone, p_payment, p_note, p_items);
  if is_new then
    if p_lat between -90 and 90 and p_lng between -180 and 180 then update public.orders set lat = p_lat, lng = p_lng where id = o.id returning * into o; end if;
    perform private.notify(private.order_sellers(o.id), 'Yeni sifariş: ' || o.number, 'Malın olduğunu təsdiqlə.', '/shop/orders');
    perform private.notify(private.admins(), 'Yeni sifariş: ' || o.number, o.customer_name || ', ' || o.address, '/admin');
  end if;
  return o;
end $$;

-- ---------- Legv etme ----------
create function private.cancel_order(p_order uuid, p_by text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record; why text := left(trim(coalesce(p_reason, '')), 300);
begin
  if length(why) < 2 then raise exception 'REASON_REQUIRED'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found or o.status not in ('new','confirmed','on_the_way') then raise exception 'INVALID_TRANSITION'; end if;
  -- Kuryerdeki mallarin stoku magazaya qaytarilanda berpa olunur
  for r in select variant_id, qty from public.order_items
           where order_id = p_order and status <> 'unavailable' and picked_up_at is null and variant_id is not null order by variant_id loop
    update public.product_variants set stock = stock + r.qty where id = r.variant_id;
  end loop;
  update public.order_items set outcome = 'cancelled', cancelled_at = now(), cancel_by = p_by, cancel_reason = why where order_id = p_order and status <> 'unavailable';
  update public.orders set status = 'cancelled', cancelled_at = now(), cancel_by = p_by, cancel_reason = why where id = p_order;
end $$;

-- Musteri: server sifarisin ona mexsus oldugunu yoxlayir (hesab, ve ya nomre + telefon)
create function public.cancel_order_as_customer(p_order uuid, p_reason text) returns void
language sql security definer set search_path = '' as $$ select private.cancel_order(p_order, 'customer', p_reason) $$;

drop function public.set_order_status(uuid, public.order_status);
create function public.admin_cancel_order(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  perform private.cancel_order(p_order, 'admin', p_reason);
end $$;

-- Magaza oz malini legv edir: kuryer goturene qeder. p_sold_out: mal qalmayib, stok 0 olur.
create function public.store_cancel_item(p_item uuid, p_reason text, p_sold_out boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.order_items; o public.orders; why text := left(trim(coalesce(p_reason, '')), 300); others int;
begin
  select * into i from public.order_items where id = p_item;
  if not found or not (private.owns_store(i.store_id) or private.is_admin()) then raise exception 'FORBIDDEN'; end if;
  if length(why) < 2 then raise exception 'REASON_REQUIRED'; end if;
  select * into o from public.orders where id = i.order_id for update;
  select * into i from public.order_items where id = p_item for update;
  if o.status not in ('new','confirmed') or i.status = 'unavailable' or i.outcome is not null then raise exception 'ALREADY_HANDLED'; end if;
  if i.picked_up_at is not null then raise exception 'ALREADY_PICKED'; end if;
  select count(*) into others from public.order_items where order_id = o.id and id <> p_item and status <> 'unavailable';
  if others = 0 then
    perform private.cancel_order(o.id, 'store', why);
    if p_sold_out then update public.product_variants set stock = 0 where id = i.variant_id; end if;
    return;
  end if;
  update public.order_items set status = 'unavailable', cancelled_at = now(), cancel_by = 'store', cancel_reason = why where id = p_item;
  update public.product_variants set stock = case when p_sold_out then 0 else stock + i.qty end where id = i.variant_id;
  perform private.notify(private.admins(), o.number || ': bir mal ləğv edildi', i.product_name || '. ' || why, '/admin');
  perform private.notify(array[o.customer_id], o.number || ': bir mal ləğv edildi', i.product_name || '. ' || why, '/orders', true);
  perform private.notify(array[o.courier_id], o.number || ': bir mal ləğv edildi', i.product_name || '. ' || why, '/courier', true);
  if o.status = 'confirmed' then
    if exists (select 1 from public.order_items where order_id = o.id and picked_up_at is not null) then
      -- Kuryer artiq bezi mallari goturub: qalanlari ile davam
      update public.orders set subtotal = (select sum(unit_price * qty) from public.order_items where order_id = o.id and status = 'confirmed') where id = o.id;
      if not exists (select 1 from public.order_items where order_id = o.id and status = 'confirmed' and picked_up_at is null) then
        update public.orders set status = 'on_the_way', picked_up_at = now() where id = o.id;
      end if;
    else
      -- Admin musteri ile danisib qalani ile davam etmelidir
      update public.orders set status = 'new', courier_id = null, assigned_at = null where id = o.id;
    end if;
  end if;
end $$;

create or replace function public.confirm_item(p_item uuid, p_available boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.order_items; o public.orders;
begin
  if p_available is not true then perform public.store_cancel_item(p_item, 'Mal qalmayıb', true); return; end if;
  select * into i from public.order_items where id = p_item;
  if not found or not (private.owns_store(i.store_id) or private.is_admin()) then raise exception 'FORBIDDEN'; end if;
  select * into o from public.orders where id = i.order_id for update;
  select * into i from public.order_items where id = p_item for update;
  if o.status <> 'new' or i.status <> 'pending' then raise exception 'ALREADY_HANDLED'; end if;
  update public.order_items set status = 'confirmed' where id = p_item;
  if not exists (select 1 from public.order_items where order_id = o.id and status <> 'confirmed') then
    update public.orders set status = 'confirmed' where id = o.id;
  elsif not exists (select 1 from public.order_items where order_id = o.id and status = 'pending') then
    perform private.notify(private.admins(), o.number || ': müştəriyə zəng et', 'Bəzi mallar ləğv edilib, qalanı hazırdır.', '/admin');
  end if;
end $$;

-- ---------- Kuryer ----------
create or replace function public.complete_delivery(p_order uuid, p_kept uuid[]) returns numeric
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_sub numeric; k uuid[] := coalesce(p_kept, '{}');
begin
  o := private.lock_delivery(p_order);
  if o.status <> 'on_the_way' then raise exception 'INVALID_TRANSITION'; end if;
  if exists (select 1 from unnest(k) x where x is null or not exists
      (select 1 from public.order_items where id = x and order_id = p_order and status = 'confirmed')) then raise exception 'INVALID_INPUT'; end if;
  update public.order_items set outcome = case when id = any(k) then 'sold' else 'returned' end where order_id = p_order and status = 'confirmed';
  select coalesce(sum(unit_price * qty), 0) into v_sub from public.order_items where order_id = p_order and outcome = 'sold';
  update public.orders set subtotal = v_sub, delivered_at = now(), courier_id = coalesce(courier_id, auth.uid()),
    status = case when v_sub > 0 then 'delivered' else 'returned' end::public.order_status
  where id = p_order returning * into o;
  return o.total;
end $$;

-- Qaytarilan ve ya legv edilen mal magazaya tehvil verildi: stok berpa olunur
create function public.return_to_store(p_order uuid, p_store uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record; n int := 0;
begin
  o := private.lock_delivery(p_order);
  for r in select id, variant_id, qty from public.order_items where order_id = p_order and store_id = p_store
           and outcome in ('returned','cancelled') and picked_up_at is not null and returned_to_store_at is null order by variant_id for update loop
    n := n + 1;
    update public.product_variants set stock = stock + r.qty where id = r.variant_id;
    update public.order_items set returned_to_store_at = now() where id = r.id;
  end loop;
  if n = 0 then raise exception 'INVALID_TRANSITION'; end if;
  update public.orders set courier_seen_cancel_at = coalesce(courier_seen_cancel_at, now()) where id = p_order and status = 'cancelled';
  perform private.notify((select array_agg(owner_id) from public.stores where id = p_store), o.number || ': mal geri qaytarıldı', 'Kuryer malı mağazaya verdi, stok yeniləndi.', '/shop/orders');
end $$;

create function public.seen_cancel(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_delivery(p_order);
  update public.orders set courier_seen_cancel_at = now() where id = p_order and status = 'cancelled';
end $$;

create or replace function public.courier_orders() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_courier() then raise exception 'FORBIDDEN'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id, 'number', o.number, 'status', o.status, 'customer_name', o.customer_name, 'phone', o.phone, 'address', o.address, 'lat', o.lat, 'lng', o.lng,
      'zone', z.name, 'note', o.note, 'payment', o.payment, 'delivery_fee', o.delivery_fee, 'total', o.total, 'created_at', o.created_at, 'paid', o.paid_at is not null,
      'cancel_by', o.cancel_by, 'cancel_reason', o.cancel_reason,
      'items', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'product_name', i.product_name, 'color', i.color, 'size', i.size, 'qty', i.qty, 'image_path', i.image_path,
          'unit_price', i.unit_price, 'picked', i.picked_up_at is not null, 'outcome', i.outcome, 'back', i.returned_to_store_at is not null,
          'store_id', s.id, 'store', s.name, 'spot', s.spot, 'store_phone', s.phone) order by s.name, i.product_name), '[]')
        from public.order_items i join public.stores s on s.id = i.store_id where i.order_id = o.id and i.status = 'confirmed')
    ) order by (o.status = 'cancelled') desc, o.assigned_at), '[]') from public.orders o join public.delivery_zones z on z.id = o.zone_id
    where o.courier_id = auth.uid() and (o.status in ('confirmed','on_the_way')
      or (o.status in ('delivered','returned') and o.paid_at is null)
      or (o.status = 'cancelled' and o.courier_seen_cancel_at is null)
      or exists (select 1 from public.order_items i where i.order_id = o.id and i.outcome in ('returned','cancelled') and i.picked_up_at is not null and i.returned_to_store_at is null)));
end $$;

-- Kuryeri email ve ya telefonla tapmaq (nomre ile qeydiyyatda email texnikidir)
create or replace function public.admin_set_courier(p_email text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid; r public.user_role; d text := right(regexp_replace(coalesce(p_email,''), '\D', '', 'g'), 9);
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  if position('@' in coalesce(p_email,'')) > 0 then
    select p.id, p.role into u, r from auth.users a join public.profiles p on p.id = a.id where lower(a.email) = lower(trim(p_email));
  elsif length(d) = 9 then
    -- profildeki telefon deyise biler, ona gore giris nomresine (texniki emaile) baxiriq
    select p.id, p.role into u, r from auth.users a join public.profiles p on p.id = a.id where a.email like '994' || d || '@%' limit 1;
  end if;
  if u is null then raise exception 'USER_NOT_FOUND'; end if;
  if r = 'admin' then raise exception 'IS_ADMIN'; end if;
  if p_active and exists (select 1 from public.stores where owner_id = u) then raise exception 'IS_SELLER'; end if;
  if not p_active and exists (select 1 from public.orders where courier_id = u and
      (status in ('confirmed','on_the_way') or (status in ('delivered','returned') and paid_at is null)
       or (paid_method = 'cash' and paid_amount > 0 and settlement_id is null))) then raise exception 'COURIER_BUSY'; end if;
  update public.profiles set role = case when p_active then 'courier' else 'customer' end::public.user_role where id = u;
end $$;

-- ---------- Statistika: legvler ----------
create function private.cancel_stats(p_store uuid, p_period text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with c as (
    select i.order_id, i.cancel_by, i.cancel_reason, i.qty, i.unit_price * i.qty as amount, i.picked_up_at is not null as road
    from public.order_items i where i.cancelled_at is not null and (p_store is null or i.store_id = p_store)
      and i.cancelled_at at time zone 'Asia/Baku' >= private.period_start(p_period))
  select jsonb_build_object(
    'orders', (select count(distinct order_id) from c), 'qty', (select coalesce(sum(qty),0) from c), 'amount', (select coalesce(sum(amount),0) from c),
    'road', (select count(distinct order_id) from c where road),
    'by', (select coalesce(jsonb_object_agg(cancel_by, n), '{}') from (select cancel_by, count(distinct order_id) n from c group by cancel_by) q),
    'reasons', (select coalesce(jsonb_agg(x order by x.orders desc, x.reason), '[]') from
      (select cancel_reason as reason, cancel_by as by, count(distinct order_id) as orders from c group by 1, 2 order by 3 desc limit 10) x)) $$;

create or replace function public.store_stats(p_store uuid, p_period text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.owns_store(p_store) or private.is_admin()) then raise exception 'FORBIDDEN'; end if;
  return private.sales_stats(p_store, p_period) || jsonb_build_object(
    'balance', (select coalesce(sum(unit_price*qty - round(unit_price*qty*commission_pct/100,2)),0) from public.order_items
                where store_id = p_store and outcome = 'sold' and payout_id is null),
    'paid_out', (select coalesce(sum(net),0) from public.payouts where store_id = p_store),
    'cancelled', private.cancel_stats(p_store, p_period));
end $$;

create or replace function private.courier_rows(p_courier uuid, p_period text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.delivered desc, x.name), '[]') from (
    select p.id, coalesce(p.full_name, 'Adsız') as name, p.phone, p.role,
      count(o.id) filter (where o.status = 'delivered' and w.y) as delivered,
      count(o.id) filter (where o.status = 'returned' and w.y) as returned,
      count(o.id) filter (where o.status = 'cancelled' and o.picked_up_at is not null and o.cancelled_at at time zone 'Asia/Baku' >= private.period_start(p_period)) as cancelled,
      count(o.id) filter (where o.status = 'delivered' and w.y and exists
        (select 1 from public.order_items i where i.order_id = o.id and i.outcome = 'returned')) as partial,
      count(o.id) filter (where o.status in ('confirmed','on_the_way')) as active,
      coalesce(sum((select sum(i.qty) from public.order_items i where i.order_id = o.id and i.outcome in ('returned','cancelled')
        and i.picked_up_at is not null and i.returned_to_store_at is null)), 0) as to_return,
      coalesce(sum(o.paid_amount) filter (where o.paid_method = 'cash' and w.y), 0) as cash,
      coalesce(sum(o.paid_amount) filter (where o.paid_method = 'card' and w.y), 0) as card,
      round(avg(extract(epoch from o.delivered_at - o.picked_up_at) / 60) filter (where w.y)) as avg_minutes,
      coalesce(sum(o.paid_amount) filter (where o.paid_method = 'cash' and o.settlement_id is null), 0) as on_hand
    from public.profiles p left join public.orders o on o.courier_id = p.id
    left join lateral (select o.delivered_at at time zone 'Asia/Baku' >= private.period_start(p_period) as y) w on true
    where (p_courier is null or p.id = p_courier)
    group by p.id having p.role = 'courier' or count(o.id) > 0
  ) x $$;

alter function public.admin_stats(text) rename to admin_stats_v1;
alter function public.admin_stats_v1(text) set schema private;
create function public.admin_stats(p_period text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return private.admin_stats_v1(p_period) || jsonb_build_object('cancelled', private.cancel_stats(null, p_period));
end $$;

-- ---------- Huquqlar ----------
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.owns_store(uuid), private.owns_product(uuid), private.product_is_public(uuid)
  to anon, authenticated, service_role;
revoke execute on function public.place_order(uuid,uuid,text,text,text,int,public.payment_method,text,jsonb,double precision,double precision),
  public.cancel_order_as_customer(uuid,text), public.admin_cancel_order(uuid,text), public.store_cancel_item(uuid,text,boolean),
  public.return_to_store(uuid,uuid), public.seen_cancel(uuid), public.admin_stats(text) from public, anon, authenticated;
grant execute on function public.place_order(uuid,uuid,text,text,text,int,public.payment_method,text,jsonb,double precision,double precision),
  public.cancel_order_as_customer(uuid,text) to service_role;
grant execute on function public.admin_cancel_order(uuid,text), public.store_cancel_item(uuid,text,boolean),
  public.return_to_store(uuid,uuid), public.seen_cancel(uuid), public.admin_stats(text) to authenticated;

commit;
