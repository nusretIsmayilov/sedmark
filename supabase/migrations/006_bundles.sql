-- Destler (kombin): magaza oz 2-5 malini bir endirimli qiymete satir.
-- Endirim mallarin qiymetine paylanir. Qapida destden bir mal qaytarilsa, qalanlari adi qiymete kecir.
begin;

create table public.bundles (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  name text not null check (length(trim(name)) between 2 and 120),
  description text not null default '',
  price numeric(10,2) not null check (price > 0),
  status public.product_status not null default 'draft',
  image_path text,
  created_at timestamptz not null default now(),
  constraint bundles_image_own_folder check (image_path like store_id::text || '/%')
);
create index on public.bundles(store_id);
create index on public.bundles(created_at desc) where status = 'active';
create table public.bundle_items (
  bundle_id uuid not null references public.bundles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  sort int not null default 0,
  primary key (bundle_id, product_id)
);
create index on public.bundle_items(product_id);

-- Musteriye gorunur: butun mallari satisdadir ve endirim heqiqeten var
create function private.bundle_is_public(b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bundles x join public.stores s on s.id = x.store_id
    where x.id = b and x.status = 'active' and s.status = 'approved'
      and (select count(*) >= 2 and bool_and(p.status = 'active') and sum(p.price) > x.price
           from public.bundle_items i join public.products p on p.id = i.product_id where i.bundle_id = b)) $$;
create function private.works_on_bundle(b uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.bundles where id = b and private.works_in_store(store_id)) $$;

alter table public.bundles enable row level security;
alter table public.bundle_items enable row level security;
revoke all on public.bundles, public.bundle_items from anon, authenticated;
grant all on public.bundles, public.bundle_items to service_role;
grant select on public.bundles, public.bundle_items to anon, authenticated;
create policy "dest: gorunen" on public.bundles for select to anon, authenticated
  using (private.bundle_is_public(id) or private.works_in_store(store_id) or (select private.is_admin()));
create policy "dest mali: gorunen" on public.bundle_items for select to anon, authenticated
  using (private.bundle_is_public(bundle_id) or private.works_on_bundle(bundle_id) or (select private.is_admin()));

-- Qiymet qerari oldugu ucun desti yalniz magaza sahibi yaradir ve deyisir
create function public.save_bundle(p_id uuid, p_name text, p_description text, p_price numeric, p_status public.product_status, p_image text, p_products uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare s uuid; b uuid := p_id; n int; total numeric;
begin
  if b is null then select id into s from public.stores where owner_id = auth.uid() order by created_at limit 1;
  else select store_id into s from public.bundles where id = b for update; end if;
  if s is null or not private.owns_store(s) then raise exception 'FORBIDDEN'; end if;
  select count(*), sum(price) into n, total from public.products where id = any(p_products) and store_id = s;
  if n is distinct from cardinality(p_products) or n not between 2 and 5 then raise exception 'BUNDLE_ITEMS'; end if;
  if p_price is null or p_price <= 0 or p_price >= total then raise exception 'BUNDLE_PRICE'; end if;
  if p_status = 'active' and exists (select 1 from public.products where id = any(p_products) and status <> 'active') then raise exception 'BUNDLE_INACTIVE'; end if;
  if b is null then
    insert into public.bundles(store_id, name, description, price, status, image_path)
    values (s, trim(p_name), left(trim(coalesce(p_description,'')), 2000), p_price, p_status, p_image) returning id into b;
  else
    update public.bundles set name = trim(p_name), description = left(trim(coalesce(p_description,'')), 2000), price = p_price, status = p_status, image_path = p_image where id = b;
    delete from public.bundle_items where bundle_id = b;
  end if;
  insert into public.bundle_items(bundle_id, product_id, sort) select b, x, o from unnest(p_products) with ordinality u(x, o);
  return b;
end $$;
create function public.set_bundle_status(p_id uuid, p_status public.product_status) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bundles;
begin
  select * into b from public.bundles where id = p_id;
  if not found or not private.owns_store(b.store_id) then raise exception 'FORBIDDEN'; end if;
  update public.bundles set status = p_status where id = p_id;
  if p_status = 'active' and exists (select 1 from public.stores where id = b.store_id and status = 'approved') and not private.bundle_is_public(p_id) then raise exception 'BUNDLE_INACTIVE'; end if;
end $$;

-- ---------- Sifaris ----------
alter table public.order_items
  add column bundle_id uuid references public.bundles(id) on delete set null,
  add column bundle_group uuid,             -- eyni sifarisde hansi mallar bir destdir
  add column bundle_name text,
  add column list_price numeric(10,2);      -- destsiz adi qiymet

-- p_items: {variant_id, qty} ve ya {bundle_id, variants: [variant_id, ...], qty}
create or replace function private.place_order_v1(p_key uuid, p_customer uuid, p_name text, p_phone text, p_address text,
  p_zone int, p_payment public.payment_method, p_note text, p_items jsonb)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record; v record; b public.bundles; e jsonb; v_fee numeric; vids uuid[]; q int; total numeric; rest numeric; part numeric; grp uuid; n int;
begin
  select * into o from public.orders where idempotency_key = p_key;
  if found then return o; end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(regexp_replace(coalesce(p_phone,''),'\D','','g')) < 9
     or length(trim(coalesce(p_address,''))) < 6 then raise exception 'INVALID_CONTACT'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'EMPTY_CART'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) x where coalesce((x->>'qty')::int, 0) < 1) then raise exception 'INVALID_QTY'; end if;
  select fee into v_fee from public.delivery_zones where id = p_zone and active;
  if not found then raise exception 'INVALID_ZONE'; end if;

  insert into public.orders(idempotency_key, customer_id, customer_name, phone, address, zone_id, payment, note, delivery_fee)
  values (p_key, p_customer, trim(p_name), trim(p_phone), trim(p_address), p_zone, p_payment, coalesce(p_note,''), v_fee)
  on conflict (idempotency_key) do nothing returning * into o;
  if not found then
    select * into o from public.orders where idempotency_key = p_key;
    return o;
  end if;

  -- Tek mallar ve destdekiler birlikde sayilir. id sirasi ile kilidleyirik ki, paralel sifarisler deadlock yaratmasin
  for r in select vid, sum(qty)::int as qty from (
             select (x->>'variant_id')::uuid as vid, (x->>'qty')::int as qty from jsonb_array_elements(p_items) x where x ? 'variant_id'
             union all
             select y::uuid, (x->>'qty')::int from jsonb_array_elements(p_items) x cross join lateral jsonb_array_elements_text(x->'variants') y where x ? 'bundle_id'
           ) l group by 1 order by 1 loop
    select pv.stock into v from public.product_variants pv
      join public.products p on p.id = pv.product_id and p.status = 'active'
      join public.stores s on s.id = p.store_id and s.status = 'approved'
      where pv.id = r.vid for update of pv;
    if not found then raise exception 'NOT_AVAILABLE:%', r.vid; end if;
    if v.stock < r.qty then raise exception 'OUT_OF_STOCK:%', r.vid; end if;
    update public.product_variants set stock = stock - r.qty where id = r.vid;
  end loop;

  insert into public.order_items(order_id, variant_id, store_id, product_name, color, size, unit_price, commission_pct, qty)
  select o.id, pv.id, p.store_id, p.name, pv.color, pv.size, p.price, s.commission_pct, l.qty
  from (select (x->>'variant_id')::uuid as vid, sum((x->>'qty')::int)::int as qty from jsonb_array_elements(p_items) x where x ? 'variant_id' group by 1) l
  join public.product_variants pv on pv.id = l.vid join public.products p on p.id = pv.product_id join public.stores s on s.id = p.store_id;

  for e in select x from jsonb_array_elements(p_items) x where x ? 'bundle_id' and not x ? 'variant_id' loop
    q := (e->>'qty')::int;
    select array_agg(y::uuid) into vids from jsonb_array_elements_text(e->'variants') y;
    select * into b from public.bundles where id = (e->>'bundle_id')::uuid for share;
    if not found or not private.bundle_is_public(b.id) then raise exception 'NOT_AVAILABLE:%', e->>'bundle_id'; end if;
    -- Destin her malindan duz bir variant olmalidir
    select count(*) into n from public.bundle_items where bundle_id = b.id;
    if cardinality(vids) <> n or n <> (select count(distinct i.product_id) from public.product_variants pv
        join public.bundle_items i on i.product_id = pv.product_id and i.bundle_id = b.id where pv.id = any(vids)) then raise exception 'NOT_AVAILABLE:%', b.id; end if;
    select sum(p.price) into total from public.product_variants pv join public.products p on p.id = pv.product_id where pv.id = any(vids);
    grp := gen_random_uuid(); rest := b.price;
    for v in select pv.id, pv.color, pv.size, p.name, p.price, p.store_id, s.commission_pct, row_number() over (order by p.price, pv.id) as k
             from public.product_variants pv join public.products p on p.id = pv.product_id join public.stores s on s.id = p.store_id
             where pv.id = any(vids) order by p.price, pv.id loop
      part := case when v.k = n then rest else round(b.price * v.price / total, 2) end;
      rest := rest - part;
      insert into public.order_items(order_id, variant_id, store_id, product_name, color, size, unit_price, commission_pct, qty, bundle_id, bundle_group, bundle_name, list_price)
      values (o.id, v.id, v.store_id, v.name, v.color, v.size, part, v.commission_pct, q, b.id, grp, b.name, v.price);
    end loop;
  end loop;

  if not exists (select 1 from public.order_items where order_id = o.id) then raise exception 'EMPTY_CART'; end if;
  update public.orders set subtotal = (select sum(unit_price * qty) from public.order_items where order_id = o.id)
  where id = o.id returning * into o;
  return o;
end $$;

do $$
declare d text; a text;
begin
  -- Qapida destden bir mal qaytarildisa, alinan mallar adi qiymete kecir
  d := pg_get_functiondef('public.complete_delivery(uuid,uuid[])'::regprocedure);
  a := 'select coalesce(sum(unit_price * qty), 0) into v_sub';
  if position(a in d) = 0 then raise exception 'unexpected body: complete_delivery'; end if;
  execute replace(d, a, 'update public.order_items i set unit_price = i.list_price where i.order_id = p_order and i.outcome = ''sold'' and exists
    (select 1 from public.order_items x where x.order_id = p_order and x.bundle_group = i.bundle_group and x.outcome = ''returned'');
  ' || a);
  d := pg_get_functiondef('public.courier_orders()'::regprocedure);
  a := '''unit_price'', i.unit_price,';
  if position(a in d) = 0 then raise exception 'unexpected body: courier_orders'; end if;
  execute replace(d, a, a || ' ''list_price'', i.list_price, ''bundle_group'', i.bundle_group, ''bundle_name'', i.bundle_name,');
end $$;

revoke execute on function private.bundle_is_public(uuid), private.works_on_bundle(uuid) from public;
grant execute on function private.bundle_is_public(uuid), private.works_on_bundle(uuid) to anon, authenticated, service_role;
revoke execute on function public.save_bundle(uuid,text,text,numeric,public.product_status,text,uuid[]), public.set_bundle_status(uuid,public.product_status) from public, anon, authenticated;
grant execute on function public.save_bundle(uuid,text,text,numeric,public.product_status,text,uuid[]), public.set_bundle_status(uuid,public.product_status) to authenticated;

commit;
