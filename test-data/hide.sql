-- Bütün test mağazalarını saytdan gizlədir (heç nə silinmir). Geri açmaq üçün 'suspended' yerinə 'approved' yaz.
update public.stores set status = 'suspended' where id::text like '7e57%';
