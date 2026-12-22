-- Sedmark: ilk baza sxemi. Bos Supabase layihesinde bir defe isledilir.
-- SQL Editor -> New query -> hamisini yapisdir -> Run
begin;

create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

create type public.user_role as enum ('customer','courier','admin');
create type public.store_status as enum ('pending','approved','suspended');
create type public.product_status as enum ('draft','active','archived');
create type public.order_status as enum ('new','confirmed','on_the_way','delivered','returned','cancelled');
create type public.item_status as enum ('pending','confirmed','unavailable');
create type public.payment_method as enum ('cash','card');

-- ---------- Cedveller ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role public.user_role not null default 'customer',
  created_at timestamptz not null default now()
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  name text not null check (length(trim(name)) between 2 and 80),
  spot text not null,                       -- mes. "A blok, 14"
  phone text not null,
  commission_pct numeric(5,2) not null default 15 check (commission_pct between 0 and 100),
  status public.store_status not null default 'pending',
  created_at timestamptz not null default now()
);
create index on public.stores(owner_id);

create table public.categories (
  id int generated always as identity primary key,
  name text not null unique,
  sort int not null default 0
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  category_id int not null references public.categories(id),
  name text not null check (length(trim(name)) between 2 and 120),
  description text not null default '',
  price numeric(10,2) not null check (price > 0),
  old_price numeric(10,2) check (old_price > price),
  status public.product_status not null default 'draft',
  created_at timestamptz not null default now()
);
create index on public.products(store_id);
create index on public.products(category_id, created_at desc) where status = 'active';

-- Her reng + olcu ayrica setirdir, oz stoku ile
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  color text not null,
  color_hex text not null default '#888888' check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  size text not null,
  stock int not null default 0 check (stock >= 0),
  measurements jsonb not null default '{}', -- sm ile, mes. {"sine":53,"uzunluq":72}
  unique (product_id, color, size)
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  path text not null,                       -- Storage yolu: {store_id}/{fayl}
  color text,
  sort int not null default 0
);
create index on public.product_images(product_id, sort);

create table public.delivery_zones (
  id int generated always as identity primary key,
  name text not null unique,
  fee numeric(10,2) not null check (fee >= 0),
  active boolean not null default true
);

create sequence public.order_number_seq start 1001;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default 'SM-' || nextval('public.order_number_seq'),
  idempotency_key uuid not null unique,     -- eyni sifaris iki defe yaranmasin
  customer_id uuid references public.profiles(id) on delete set null, -- qeydiyyatsiz: null
  courier_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  phone text not null,
  address text not null,
  zone_id int not null references public.delivery_zones(id),
  note text not null default '',
  payment public.payment_method not null default 'cash',
  subtotal numeric(10,2) not null default 0,
  delivery_fee numeric(10,2) not null,
  total numeric(10,2) generated always as (subtotal + delivery_fee) stored,
  status public.order_status not null default 'new',
  created_at timestamptz not null default now()
);
create index on public.orders(status, created_at desc);
create index on public.orders(customer_id);
create index on public.orders(courier_id);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  gross numeric(10,2) not null,
  commission numeric(10,2) not null,
  net numeric(10,2) generated always as (gross - commission) stored,
  created_at timestamptz not null default now()
);
create index on public.payouts(store_id);

-- Ad, qiymet ve komissiya sifaris aninda yazilir, sonra deyismir
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  store_id uuid not null references public.stores(id),
  product_name text not null,
  color text not null,
  size text not null,
  unit_price numeric(10,2) not null,
  commission_pct numeric(5,2) not null,
  qty int not null check (qty between 1 and 20),
  status public.item_status not null default 'pending',
  payout_id uuid references public.payouts(id),
  created_at timestamptz not null default now()
);
create index on public.order_items(order_id);
create index on public.order_items(store_id, created_at desc);
create index on public.order_items(variant_id);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.order_status_history(order_id);

-- ---------- Komekci funksiyalar ----------
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin') $$;

create function private.owns_store(s uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.stores where id = s and owner_id = (select auth.uid())) $$;

create function private.owns_product(p uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.products p1 join public.stores s on s.id = p1.store_id
   where p1.id = p and s.owner_id = (select auth.uid())) $$;

create function private.product_is_public(p uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.products p1 join public.stores s on s.id = p1.store_id
   where p1.id = p and p1.status = 'active' and s.status = 'approved') $$;

create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name, phone)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.log_order_status() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_status_history(order_id, status, changed_by) values (new.id, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger order_status_log after insert or update of status on public.orders
  for each row execute function private.log_order_status();

-- ---------- Emeliyyatlar ----------
-- Sifaris: yalniz Next.js serveri cagirir (service_role). Qiymeti brauzer yox, baza hesablayir.
-- p_items: [{"variant_id":"...","qty":1}]
create function public.place_order(p_key uuid, p_customer uuid, p_name text, p_phone text, p_address text,
  p_zone int, p_payment public.payment_method, p_note text, p_items jsonb)
returns public.orders language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record; v record; v_fee numeric;
begin
  select * into o from public.orders where idempotency_key = p_key;
  if found then return o; end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(regexp_replace(coalesce(p_phone,''),'\D','','g')) < 9
     or length(trim(coalesce(p_address,''))) < 6 then raise exception 'INVALID_CONTACT'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'EMPTY_CART'; end if;
  select fee into v_fee from public.delivery_zones where id = p_zone and active;
  if not found then raise exception 'INVALID_ZONE'; end if;

  insert into public.orders(idempotency_key, customer_id, customer_name, phone, address, zone_id, payment, note, delivery_fee)
  values (p_key, p_customer, trim(p_name), trim(p_phone), trim(p_address), p_zone, p_payment, coalesce(p_note,''), v_fee)
  on conflict (idempotency_key) do nothing returning * into o;
  if not found then
    select * into o from public.orders where idempotency_key = p_key;
    return o;
  end if;

  -- id sirasi ile kilidleyirik ki, paralel sifarisler deadlock yaratmasin
  for r in select (e->>'variant_id')::uuid as vid, sum((e->>'qty')::int)::int as qty
           from jsonb_array_elements(p_items) e group by 1 order by 1 loop
    if r.qty is null or r.qty < 1 then raise exception 'INVALID_QTY'; end if;
    select pv.id, pv.color, pv.size, pv.stock, p.name, p.price, p.store_id, s.commission_pct into v
      from public.product_variants pv
      join public.products p on p.id = pv.product_id and p.status = 'active'
      join public.stores s on s.id = p.store_id and s.status = 'approved'
      where pv.id = r.vid for update of pv;
    if not found then raise exception 'NOT_AVAILABLE:%', r.vid; end if;
    if v.stock < r.qty then raise exception 'OUT_OF_STOCK:%', r.vid; end if;
    update public.product_variants set stock = stock - r.qty where id = r.vid;
    insert into public.order_items(order_id, variant_id, store_id, product_name, color, size, unit_price, commission_pct, qty)
    values (o.id, r.vid, v.store_id, v.name, v.color, v.size, v.price, v.commission_pct, r.qty);
  end loop;

  update public.orders set subtotal = (select sum(unit_price * qty) from public.order_items where order_id = o.id)
  where id = o.id returning * into o;
  return o;
end $$;

-- Magaza mali tesdiqleyir. Butun mallar tesdiqlenende sifaris "confirmed" olur.
create function public.confirm_item(p_item uuid, p_available boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.order_items; o public.orders;
begin
  select * into i from public.order_items where id = p_item;
  if not found or not (private.owns_store(i.store_id) or private.is_admin()) then raise exception 'FORBIDDEN'; end if;
  if p_available is null then raise exception 'INVALID_INPUT'; end if;
  select * into o from public.orders where id = i.order_id for update;
  select * into i from public.order_items where id = p_item for update;
  if o.status <> 'new' or i.status <> 'pending' then raise exception 'ALREADY_HANDLED'; end if;
  update public.order_items set status = case when p_available then 'confirmed' else 'unavailable' end::public.item_status where id = p_item;
  if not p_available then update public.product_variants set stock = 0 where id = i.variant_id; end if;
  if not exists (select 1 from public.order_items where order_id = o.id and status <> 'confirmed') then
    update public.orders set status = 'confirmed' where id = o.id;
  end if;
end $$;

-- Admin: her icazeli kecid. Kuryer: yalniz oz sifarisi (yolda / catdirildi / qaytarildi).
create function public.set_order_status(p_order uuid, p_status public.order_status) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; r record;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or not (private.is_admin() or (o.courier_id is not null and o.courier_id = auth.uid()
     and p_status in ('on_the_way','delivered','returned')
     and exists (select 1 from public.profiles where id = auth.uid() and role = 'courier'))) then raise exception 'FORBIDDEN'; end if;
  if not coalesce((o.status = 'new' and p_status = 'cancelled')
    or (o.status = 'confirmed' and p_status in ('on_the_way','cancelled'))
    or (o.status = 'on_the_way' and p_status in ('delivered','returned')), false) then
    raise exception 'INVALID_TRANSITION:% -> %', o.status, p_status; end if;
  if p_status in ('returned','cancelled') then
    for r in select variant_id, qty from public.order_items
             where order_id = p_order and status <> 'unavailable' and variant_id is not null order by variant_id loop
      update public.product_variants set stock = stock + r.qty where id = r.variant_id;
    end loop;
  end if;
  update public.orders set status = p_status where id = p_order;
end $$;

create function public.assign_courier(p_order uuid, p_courier uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  if not exists (select 1 from public.profiles where id = p_courier and role = 'courier') then raise exception 'NOT_A_COURIER'; end if;
  update public.orders set courier_id = p_courier where id = p_order;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create function public.admin_update_store(p_store uuid, p_status public.store_status, p_commission numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.stores set status = p_status, commission_pct = p_commission where id = p_store;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

-- Heftelik hesablasma: catdirilmis ve hele odenilmemis mallar
create function public.create_payout(p_store uuid) returns public.payouts
language plpgsql security definer set search_path = '' as $$
declare p public.payouts; ids uuid[];
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.stores where id = p_store for update;
  select array_agg(i.id) into ids from public.order_items i join public.orders o on o.id = i.order_id
    where i.store_id = p_store and i.payout_id is null and o.status = 'delivered';
  if ids is null then raise exception 'NOTHING_TO_PAY'; end if;
  insert into public.payouts(store_id, gross, commission)
    select p_store, sum(unit_price*qty), sum(round(unit_price*qty*commission_pct/100, 2)) from public.order_items where id = any(ids)
    returning * into p;
  update public.order_items set payout_id = p.id where id = any(ids);
  return p;
end $$;

-- ---------- Giris huquqlari ----------
alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payouts enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

grant execute on function private.is_admin(), private.owns_store(uuid), private.owns_product(uuid), private.product_is_public(uuid)
  to anon, authenticated, service_role;
grant execute on function public.place_order(uuid,uuid,text,text,text,int,public.payment_method,text,jsonb) to service_role;
grant execute on function public.confirm_item(uuid,boolean), public.set_order_status(uuid,public.order_status),
  public.assign_courier(uuid,uuid), public.admin_update_store(uuid,public.store_status,numeric), public.create_payout(uuid) to authenticated;

grant select on public.categories, public.delivery_zones, public.products, public.product_variants, public.product_images to anon, authenticated;
grant select on public.profiles, public.stores, public.orders, public.order_items, public.order_status_history, public.payouts to authenticated;
-- Istifadeci rolunu, magaza ise komissiya ve statusunu ozu deyise bilmez
grant update (full_name, phone) on public.profiles to authenticated;
grant insert (owner_id, name, spot, phone), update (name, spot, phone) on public.stores to authenticated;
grant insert, delete on public.products to authenticated;
grant update (category_id, name, description, price, old_price, status) on public.products to authenticated;
grant insert, update, delete on public.product_variants, public.product_images to authenticated;
grant insert, update, delete on public.categories, public.delivery_zones to authenticated;

create policy "profil: ozu ve admin" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select private.is_admin()));
create policy "profil: ozu deyisir" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Musteri magaza adini ve telefonunu gormur
create policy "magaza: sahibi ve admin gorur" on public.stores for select to authenticated using (owner_id = (select auth.uid()) or (select private.is_admin()));
create policy "magaza: qeydiyyat" on public.stores for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "magaza: sahibi deyisir" on public.stores for update to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_admin())) with check (owner_id = (select auth.uid()) or (select private.is_admin()));

create policy "kateqoriya: hami gorur" on public.categories for select to anon, authenticated using (true);
create policy "kateqoriya: admin" on public.categories for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "zona: hami gorur" on public.delivery_zones for select to anon, authenticated using (true);
create policy "zona: admin" on public.delivery_zones for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "mehsul: gorunen" on public.products for select to anon, authenticated
  using (private.product_is_public(id) or private.owns_store(store_id) or (select private.is_admin()));
create policy "mehsul: elave" on public.products for insert to authenticated with check (private.owns_store(store_id) or (select private.is_admin()));
create policy "mehsul: deyis" on public.products for update to authenticated
  using (private.owns_store(store_id) or (select private.is_admin())) with check (private.owns_store(store_id) or (select private.is_admin()));
create policy "mehsul: sil" on public.products for delete to authenticated using (private.owns_store(store_id) or (select private.is_admin()));

create policy "variant: gorunen" on public.product_variants for select to anon, authenticated using (private.product_is_public(product_id));
create policy "variant: sahibi" on public.product_variants for all to authenticated
  using (private.owns_product(product_id) or (select private.is_admin())) with check (private.owns_product(product_id) or (select private.is_admin()));
create policy "sekil: gorunen" on public.product_images for select to anon, authenticated using (private.product_is_public(product_id));
create policy "sekil: sahibi" on public.product_images for all to authenticated
  using (private.owns_product(product_id) or (select private.is_admin())) with check (private.owns_product(product_id) or (select private.is_admin()));

create policy "sifaris: musteri, kuryer, admin" on public.orders for select to authenticated
  using (customer_id = (select auth.uid()) or courier_id = (select auth.uid()) or (select private.is_admin()));
-- Magaza oz mallarini gorur, musterinin unvanini ve telefonunu gormur
create policy "sifaris mali" on public.order_items for select to authenticated
  using (private.owns_store(store_id) or (select private.is_admin()));
create policy "status tarixcesi" on public.order_status_history for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy "hesablasma" on public.payouts for select to authenticated using (private.owns_store(store_id) or (select private.is_admin()));

-- ---------- Sekil yaddasi ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images','product-images', true, 5242880, array['image/jpeg','image/png','image/webp']);
create policy "sekil fayli: gor" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and ((select private.is_admin()) or exists (select 1 from public.stores s where s.id::text = (storage.foldername(objects.name))[1])));
create policy "sekil fayli: yukle" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and ((select private.is_admin()) or exists (select 1 from public.stores s where s.id::text = (storage.foldername(objects.name))[1])));
create policy "sekil fayli: sil" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and ((select private.is_admin()) or exists (select 1 from public.stores s where s.id::text = (storage.foldername(objects.name))[1])));

-- ---------- Ilkin melumat ----------
insert into public.categories(name, sort) values
  ('Köynək',1),('Futbolka',2),('Polo',3),('Sviter',4),('Gödəkçə',5),('Şalvar',6),('Cins',7),('Palto',8);
insert into public.delivery_zones(name, fee) values ('Bakı',3),('Xırdalan',4),('Masazır',4),('Sumqayıt',5);

commit;

-- Saytda qeydiyyatdan kecenden sonra ozunu admin et (emaili deyis):
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'SENIN_EMAILIN');
