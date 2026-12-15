-- Nouveau type d'événement : bain (« bai »).
alter table public.events drop constraint events_type_check;
alter table public.events add constraint events_type_check
  check (type = any (array['bib','cou','vit','tmp','slp','med','rep','pot','sei','tir','eau','bai']));
