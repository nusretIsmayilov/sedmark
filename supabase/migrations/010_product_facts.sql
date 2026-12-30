-- Malın qısa məlumatı: {"material":"Pambıq","fit":"Düz"}. Açarlar src/lib/facts.ts-dədir, hamısı istəyə görədir.
begin;
alter table public.products add column facts jsonb not null default '{}'
  constraint products_facts_check check (jsonb_typeof(facts) = 'object' and length(facts::text) <= 1000);
-- Satıcı yalnız icazə verilmiş sütunları dəyişə bilir (RLS qaydaları olduğu kimi qalır)
grant update (facts) on public.products to authenticated;
commit;
