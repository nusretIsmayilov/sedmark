-- Kuryerin sehifesi kiril elifbasinda: latin oxumayan kuryerler ucun. Yalniz admin yandirir.
begin;
alter table public.profiles add column cyrillic boolean not null default false;
create function public.admin_set_cyrillic(p_user uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN'; end if;
  update public.profiles set cyrillic = p_on where id = p_user and role = 'courier';
  if not found then raise exception 'NOT_A_COURIER'; end if;
end $$;
revoke all on function public.admin_set_cyrillic(uuid, boolean) from public, anon;
grant execute on function public.admin_set_cyrillic(uuid, boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
