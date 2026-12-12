-- Sayt CRM'dagi o'zgarishlarni realtime ko'rishi uchun (Supabase SQL Editor'da bir marta ishga tushiring).
-- Takror ishga tushirish xavfsiz: allaqachon qo'shilgan jadvallar o'tkazib yuboriladi.
do $$
declare
  t text;
begin
  foreach t in array array[
    'products', 'categories', 'banners', 'settings', 'site_benefits', 'album_images'
  ] loop
    if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = t)
       and not exists (
         select 1 from pg_publication_tables
         where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
       ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Tekshirish:
-- select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1;
