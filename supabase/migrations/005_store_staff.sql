-- Magaza saticilari: sahib devet edir, satici qebul edir.
-- Satici: mal ve stok, sifaris tesdiqi ve legvi. Yalniz sahib: qiymet deyismek, statistika, odenisler, magaza melumati, saticilar.
begin;

create table public.store_staff (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  login text not null,                       -- sahibin yazdigi nomre ve ya email
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (store_id, user_id)
);
create unique index store_staff_one_store on public.store_staff(user_id) where accepted_at is not null;
alter table public.store_staff enable row level security;
revoke all on public.store_staff from anon, authenticated;
grant all on public.store_staff to service_role;
grant select on public.store_staff to authenticated;
create policy "satici: ozu gorur" on public.store_staff for select to authenticated using (user_id = (select auth.uid()));

-- Kohne "owns" yoxlamasi mal ve sifaris qaydalarinda istifade olunur: indi sahib + satici demekdir
alter function private.owns_store(uuid) rename to works_in_store;
alter function private.owns_product(uuid) rename to works_on_product;
create or replace function private.works_in_store(s uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.stores where id = s and owner_id = (select auth.uid()))
  or exists (select 1 from public.store_staff where store_id = s and user_id = (select auth.uid()) and accepted_at is not null) $$;
create or replace function private.works_on_product(p uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.products where id = p and private.works_in_store(store_id)) $$;
-- Yalniz sahib (store_stats bunu cagirir)
create function private.owns_store(s uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.stores where id = s and owner_id = (select auth.uid())) $$;

drop policy "hesablasma" on public.payouts;
create policy "hesablasma" on public.payouts for select to authenticated using (private.owns_store(store_id) or (select private.is_admin()));
drop policy "mehsul: sil" on public.products;
create policy "mehsul: sil" on public.products for delete to authenticated
  using (private.owns_store(store_id) or (private.works_in_store(store_id) and status = 'draft') or (select private.is_admin()));
create policy "magaza: satici gorur" on public.stores for select to authenticated using (private.works_in_store(id));

-- Bildirisler saticiya da gedir
create function private.store_people(p_store uuid) returns uuid[] language sql stable security definer set search_path = '' as
$$ select array_agg(u) from (select owner_id u from public.stores where id = p_store
  union select user_id from public.store_staff where store_id = p_store and accepted_at is not null) x $$;
create or replace function private.order_sellers(p_order uuid) returns uuid[] language sql stable security definer set search_path = '' as
$$ select array_agg(distinct u) from public.order_items i cross join lateral unnest(private.store_people(i.store_id)) u where i.order_id = p_order and i.status <> 'unavailable' $$;

do $$
declare d text; n text;
begin
  foreach n in array array['public.confirm_item(uuid,boolean)', 'public.store_cancel_item(uuid,text,boolean)'] loop
    d := pg_get_functiondef(n::regprocedure);
    if position('private.owns_store' in d) = 0 then raise exception 'unexpected body: %', n; end if;
    execute replace(d, 'private.owns_store', 'private.works_in_store');
  end loop;
  d := pg_get_functiondef('public.return_to_store(uuid,uuid)'::regprocedure);
  if position('(select array_agg(owner_id) from public.stores where id = p_store)' in d) = 0 then raise exception 'unexpected body: return_to_store'; end if;
  execute replace(d, '(select array_agg(owner_id) from public.stores where id = p_store)', 'private.store_people(p_store)');
  d := pg_get_functiondef('public.admin_set_courier(text,boolean)'::regprocedure);
  if position('exists (select 1 from public.stores where owner_id = u)' in d) = 0 then raise exception 'unexpected body: admin_set_courier'; end if;
  execute replace(d, 'exists (select 1 from public.stores where owner_id = u)',
    '(exists (select 1 from public.stores where owner_id = u) or exists (select 1 from public.store_staff where user_id = u and accepted_at is not null))');
end $$;

-- Satici movcud malin qiymetini deyise bilmez; yeni mal elave edende sahib xeber alir
create function private.guard_price() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.price is distinct from old.price or new.old_price is distinct from old.old_price)
    and auth.uid() is not null and not private.owns_store(new.store_id) and not private.is_admin() then raise exception 'OWNER_ONLY'; end if;
  return new;
end $$;
create trigger product_price_guard before update on public.products for each row execute function private.guard_price();
create function private.on_product_live() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'draft' and new.status = 'active' and exists (select 1 from public.store_staff where store_id = new.store_id and user_id = auth.uid() and accepted_at is not null) then
    perform private.notify((select array[owner_id] from public.stores where id = new.store_id), 'Satıcı yeni mal əlavə etdi',
      new.name || ', ' || new.price || ' ₼', '/shop/products/' || new.id);
  end if;
  return new;
end $$;
create trigger product_live_notice after update of status on public.products for each row execute function private.on_product_live();

-- ---------- Devet, qebul, cixarma ----------
create function public.staff_invite(p_login text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.stores; u uuid; r public.user_role; d text := right(regexp_replace(coalesce(p_login,''), '\D', '', 'g'), 9);
begin
  select * into s from public.stores where owner_id = auth.uid() order by created_at limit 1;
  if not found then raise exception 'FORBIDDEN'; end if;
  if position('@' in coalesce(p_login,'')) > 0 then
    select p.id, p.role into u, r from auth.users a join public.profiles p on p.id = a.id where lower(a.email) = lower(trim(p_login));
  elsif length(d) = 9 then
    select p.id, p.role into u, r from auth.users a join public.profiles p on p.id = a.id where a.email like '994' || d || '@%' limit 1;
  end if;
  if u is null then raise exception 'STAFF_NOT_FOUND'; end if;
  if exists (select 1 from public.store_staff where store_id = s.id and user_id = u) then raise exception 'STAFF_EXISTS'; end if;
  if r <> 'customer' or exists (select 1 from public.stores where owner_id = u)
    or exists (select 1 from public.store_staff where user_id = u and accepted_at is not null) then raise exception 'STAFF_BUSY'; end if;
  if (select count(*) from public.store_staff where store_id = s.id) >= 20 then raise exception 'STAFF_LIMIT'; end if;
  insert into public.store_staff(store_id, user_id, login) values (s.id, u, left(trim(p_login), 100));
  perform private.notify(array[u], s.name || ' səni satıcı kimi dəvət edir', 'Qəbul etmək üçün profilini aç.', '/profile');
end $$;

create function public.staff_answer(p_store uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); who text;
begin
  if not exists (select 1 from public.store_staff where store_id = p_store and user_id = me and accepted_at is null) then raise exception 'INVALID_TRANSITION'; end if;
  select coalesce(full_name, 'Satıcı') into who from public.profiles where id = me;
  if p_accept then
    if exists (select 1 from public.stores where owner_id = me) or exists (select 1 from public.store_staff where user_id = me and accepted_at is not null)
      or not exists (select 1 from public.profiles where id = me and role = 'customer') then raise exception 'STAFF_BUSY'; end if;
    update public.store_staff set accepted_at = now() where store_id = p_store and user_id = me;
  else
    delete from public.store_staff where store_id = p_store and user_id = me;
  end if;
  perform private.notify((select array[owner_id] from public.stores where id = p_store), who || case when p_accept then ' dəvəti qəbul etdi' else ' dəvətdən imtina etdi' end, '', '/shop/staff');
end $$;

-- Sahib (ve ya admin) cixarir, satici ozu de cixa biler
create function public.staff_remove(p_store uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (p_user = auth.uid() or private.owns_store(p_store) or private.is_admin()) then raise exception 'FORBIDDEN'; end if;
  delete from public.store_staff where store_id = p_store and user_id = p_user;
end $$;

-- Ad yalniz devet qebul edilenden sonra gorunur
create function public.staff_list() returns table(user_id uuid, login text, full_name text, phone text, accepted boolean)
language sql stable security definer set search_path = '' as $$
  select t.user_id, t.login, case when t.accepted_at is not null then p.full_name end, case when t.accepted_at is not null then p.phone end, t.accepted_at is not null
  from public.store_staff t join public.stores s on s.id = t.store_id join public.profiles p on p.id = t.user_id
  where s.owner_id = auth.uid() order by t.created_at $$;
create function public.my_invites() returns table(store_id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name from public.store_staff t join public.stores s on s.id = t.store_id
  where t.user_id = auth.uid() and t.accepted_at is null order by t.created_at $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.owns_store(uuid), private.works_in_store(uuid), private.works_on_product(uuid), private.product_is_public(uuid)
  to anon, authenticated, service_role;
revoke execute on function public.staff_invite(text), public.staff_answer(uuid,boolean), public.staff_remove(uuid,uuid), public.staff_list(), public.my_invites() from public, anon, authenticated;
grant execute on function public.staff_invite(text), public.staff_answer(uuid,boolean), public.staff_remove(uuid,uuid), public.staff_list(), public.my_invites() to authenticated;

commit;
