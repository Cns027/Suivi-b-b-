-- Sauvegardes automatiques : chaque nuit, une copie des données de chaque famille, gardée 14 jours.
-- Les copies sont dans le schéma « backup », invisible depuis l'app (non exposé, aucun droit pour anon et authenticated).
-- Le journal est découpé par mois : un morceau qui n'a pas changé n'est pas recopié, on prolonge seulement sa date.
-- Supprimer une famille (ou le compte de son dernier membre) efface aussi ses copies, tout de suite.
create schema if not exists backup;
revoke all on schema backup from public, anon, authenticated;

create table backup.chunk (
  id bigint generated always as identity primary key,
  family_id int not null references public.family(id) on delete cascade,
  k text not null,                 -- « events:2026-12 », « babies », « growth »…
  first_day date not null,         -- contenu valable de first_day
  last_day date not null,          -- à last_day (compris)
  hash text not null,
  data jsonb not null
);
create index chunk_family on backup.chunk (family_id, k, last_day);
create table backup.run (
  family_id int not null references public.family(id) on delete cascade,
  day date not null,
  at timestamptz not null default now(),
  n int not null,
  primary key (family_id, day)
);
alter table backup.chunk enable row level security;
alter table backup.run enable row level security;

-- Données actuelles d'une famille, par morceaux.
create function backup.actuel(f int) returns table (k text, data jsonb, n bigint)
language sql stable set search_path = '' set timezone = 'UTC' as $$
  select 'family', jsonb_agg(to_jsonb(x) - 'code'), count(*) from public.family x where x.id = f having count(*) > 0
  union all select 'babies', jsonb_agg(to_jsonb(x) order by x.id), count(*) from public.babies x where x.family_id = f having count(*) > 0
  union all select 'events:' || to_char(x.t, 'YYYY-MM'), jsonb_agg(to_jsonb(x) order by x.id), count(*)
    from public.events x join public.babies b on b.id = x.baby_id where b.family_id = f group by 1
  union all select 'growth', jsonb_agg(to_jsonb(x) order by x.id), count(*) from public.growth x join public.babies b on b.id = x.baby_id where b.family_id = f having count(*) > 0
  union all select 'vaccines', jsonb_agg(to_jsonb(x) order by x.id), count(*) from public.vaccines x join public.babies b on b.id = x.baby_id where b.family_id = f having count(*) > 0
  union all select 'milestones', jsonb_agg(to_jsonb(x) order by x.id), count(*) from public.milestones x join public.babies b on b.id = x.baby_id where b.family_id = f having count(*) > 0
  union all select 'appointments', jsonb_agg(to_jsonb(x) order by x.id), count(*) from public.appointments x join public.babies b on b.id = x.baby_id where b.family_id = f having count(*) > 0
  union all select 'questions', jsonb_agg(to_jsonb(x) order by x.id), count(*) from public.questions x join public.babies b on b.id = x.baby_id where b.family_id = f having count(*) > 0
$$;

-- Copie d'une famille pour un jour donné (une seule fois par jour).
create function backup.copier(f int, d date) returns int
language plpgsql set search_path = '' as $$
declare r record; h text; prev date; total int := 0;
begin
  if exists (select 1 from backup.run x where x.family_id = f and x.day >= d) then return null; end if;
  select max(x.day) into prev from backup.run x where x.family_id = f;
  for r in select * from backup.actuel(f) loop
    h := md5(r.data::text);
    update backup.chunk c set last_day = d where c.family_id = f and c.k = r.k and c.hash = h and c.last_day = prev;
    if not found then insert into backup.chunk (family_id, k, first_day, last_day, hash, data) values (f, r.k, d, d, h, r.data); end if;
    total := total + r.n;
  end loop;
  insert into backup.run (family_id, day, n) values (f, d, total);
  return total;
end $$;

-- Lancée chaque nuit : une famille en erreur n'empêche pas les autres. Les copies de plus de 14 jours sont effacées.
create function backup.nuit(d date default (now() at time zone 'Europe/Brussels')::date) returns jsonb
language plpgsql set search_path = '' as $$
declare f int; ok int := 0; ko int := 0;
begin
  for f in select id from public.family where kind = 'famille' order by id loop
    begin perform backup.copier(f, d); ok := ok + 1;
    exception when others then ko := ko + 1; raise warning 'sauvegarde famille % : %', f, sqlerrm; end;
  end loop;
  delete from backup.chunk where last_day <= d - 14;
  delete from backup.run where day <= d - 14;
  return jsonb_build_object('familles', ok, 'erreurs', ko);
end $$;

-- Pour un dépannage à la main (éditeur SQL) : tout ce que contenait une famille un jour donné.
create function backup.etat(f int, d date) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_object_agg(k, data) from backup.chunk where family_id = f and first_day <= d and last_day >= d
$$;

-- Ce qui est dans une copie mais n'existe plus dans l'app (dernière version connue).
create function backup.manquants(f int, apres date) returns table (tbl text, id uuid, baby uuid, rec jsonb, vu date)
language sql stable set search_path = '' as $$
  with l as (
    select distinct on (split_part(c.k, ':', 1), x.value->>'id') split_part(c.k, ':', 1) tbl, (x.value->>'id')::uuid id,
      coalesce(x.value->>'baby_id', x.value->>'id')::uuid baby, x.value rec, c.last_day vu
    from backup.chunk c cross join lateral jsonb_array_elements(c.data) x
    where c.family_id = f and c.k <> 'family' and c.last_day > apres
    order by split_part(c.k, ':', 1), x.value->>'id', c.last_day desc)
  select * from l where not case l.tbl
    when 'babies' then exists (select 1 from public.babies p where p.id = l.id)
    when 'events' then exists (select 1 from public.events p where p.id = l.id)
    when 'growth' then exists (select 1 from public.growth p where p.id = l.id)
    when 'vaccines' then exists (select 1 from public.vaccines p where p.id = l.id)
    when 'milestones' then exists (select 1 from public.milestones p where p.id = l.id)
    when 'appointments' then exists (select 1 from public.appointments p where p.id = l.id)
    when 'questions' then exists (select 1 from public.questions p where p.id = l.id)
    else true end
$$;

-- Jour d'arrivée de la personne connectée : elle ne voit pas ce qui a été effacé avant.
create function backup.arrivee(f int) returns date language plpgsql stable set search_path = '' as $$
declare j date;
begin
  select (m.joined_at at time zone 'Europe/Brussels')::date into j from public.members m where m.family_id = f and m.user_id = auth.uid();
  if j is null then raise exception 'Vous ne faites pas partie de cette famille' using errcode = '42501'; end if;
  return j;
end $$;

create function backup.remettre(p_tbl text, p_rows jsonb) returns int language plpgsql set search_path = '' as $$
declare n int;
begin
  if p_rows is null or p_tbl not in ('babies', 'events', 'growth', 'vaccines', 'milestones', 'appointments', 'questions') then return 0; end if;
  execute format('insert into public.%I select (jsonb_populate_recordset(null::public.%I, $1)).* on conflict (id) do nothing', p_tbl, p_tbl) using p_rows;
  get diagnostics n = row_count;
  return n;
end $$;

-- App : date de la dernière copie d'une famille.
create function public.backup_status(p_family int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform backup.arrivee(p_family);
  return (select jsonb_build_object('at', r.at, 'n', r.n) from backup.run r where r.family_id = p_family order by r.day desc limit 1);
end $$;

-- App : notes effacées que l'on peut encore récupérer (les 300 plus récentes). Les copies venues de la crèche n'y sont pas :
-- un nouvel envoi de la journée les remplace. Un bébé retiré compte pour une ligne, avec le nombre de ses notes.
create function public.deleted_items(p_family int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare j date := backup.arrivee(p_family);
begin
  return (with m as materialized (select * from backup.manquants(p_family, j)),
    l as (select m.*, case when m.tbl = 'babies' then (select count(*) from m c where c.baby = m.id and c.tbl <> 'babies' and c.vu >= m.vu) end n,
        coalesce(m.rec->>'t', m.rec->>'at', m.rec->>'measured_on', m.rec->>'given_on', m.rec->>'on_date', m.rec->>'created_at') quand
      from m where m.tbl = 'babies' or (coalesce(m.rec->>'rid', '') not like 'creche:%'
        and exists (select 1 from public.babies b where b.id = m.baby and b.family_id = p_family))
      order by (m.tbl = 'babies') desc, quand desc limit 300)
    select coalesce(jsonb_agg(jsonb_build_object('tbl', tbl, 'id', id, 'rec', rec, 'vu', vu, 'n', n) order by (tbl = 'babies') desc, quand desc), '[]'::jsonb) from l);
end $$;

-- App : remet les éléments choisis. Rien d'existant n'est modifié. Un bébé revient avec tout son suivi.
create function public.restore_items(p_family int, p_ids uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare j date := backup.arrivee(p_family); n int := 0; r record;
begin
  for r in
    with m as materialized (select * from backup.manquants(p_family, j)),
      bb as (select id, vu from m where tbl = 'babies' and id = any(p_ids)),
      ch as (select m.tbl, m.rec from m
        where (m.tbl = 'babies' and m.id in (select id from bb))
           or (m.tbl <> 'babies' and exists (select 1 from bb where bb.id = m.baby and m.vu >= bb.vu))
           or (m.tbl <> 'babies' and m.id = any(p_ids) and exists (select 1 from public.babies b where b.id = m.baby and b.family_id = p_family)))
    select tbl, jsonb_agg(case when tbl = 'babies' then rec || jsonb_build_object('family_id', p_family)
        when rec->>'created_by' is not null and not exists (select 1 from auth.users u where u.id = (rec->>'created_by')::uuid) then rec || '{"created_by": null}'
        else rec end) rows
    from ch group by tbl order by (tbl = 'babies') desc
  loop n := n + backup.remettre(r.tbl, r.rows); end loop;
  return n;
end $$;

-- Administration : état des sauvegardes (des nombres, jamais le contenu).
create function public.admin_backup() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d date;
begin
  perform public.admin_check();
  select max(day) into d from backup.run;
  return jsonb_build_object('dernier', (select max(at) from backup.run), 'familles', (select count(*) from public.family where kind = 'famille' and created_at < (select min(at) from backup.run where day = d)),
    'copiees', (select count(*) from backup.run where day = d), 'jours', (select count(distinct day) from backup.run),
    'taille', pg_catalog.pg_total_relation_size('backup.chunk'));
end $$;

revoke all on all functions in schema backup from public, anon, authenticated;
revoke all on all tables in schema backup from public, anon, authenticated;
revoke all on function public.backup_status(int), public.deleted_items(int), public.restore_items(int, uuid[]), public.admin_backup() from public, anon;
grant execute on function public.backup_status(int), public.deleted_items(int), public.restore_items(int, uuid[]), public.admin_backup() to authenticated;

select cron.schedule('sauvegarde-nuit', '40 1 * * *', 'select backup.nuit()');
