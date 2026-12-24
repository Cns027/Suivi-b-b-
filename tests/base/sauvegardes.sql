create function pg_temp.ok(c boolean, m text) returns text language plpgsql as $$ begin if c is not true then raise exception 'ÉCHEC : %', m; end if; return 'ok ' || m; end $$;
insert into auth.users select ('00000000-0000-0000-0000-00000000000' || i)::uuid from generate_series(1, 4) i;
insert into public.family (id, code, name, kind) values (1, 'A', 'Martin', 'famille'), (2, 'B', 'Autre', 'famille'), (3, 'C', 'Crèche', 'creche');
insert into public.members (user_id, family_id, joined_at) values ('00000000-0000-0000-0000-000000000001', 1, '2026-01-01'), ('00000000-0000-0000-0000-000000000004', 1, '2026-01-01'), ('00000000-0000-0000-0000-000000000002', 2, '2026-01-01');
insert into public.babies (id, name, family_id, settings) values ('b0000000-0000-0000-0000-000000000001', 'Eli', 1, '{"popo":"oui"}'), ('b0000000-0000-0000-0000-000000000002', 'Zoé', 1, '{}'), ('b0000000-0000-0000-0000-000000000003', 'Tom', 2, '{}'), ('b0000000-0000-0000-0000-000000000004', 'Lapin', 3, '{}');
insert into public.events (id, t, type, ml, baby_id, created_by, c) select ('e0000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, '2026-10-01'::timestamptz + i * interval '6 hours', 'bib', 100 + i, 'b0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', 37.25 from generate_series(1, 300) i;
insert into public.events (id, t, type, baby_id, rid) values ('ec000000-0000-0000-0000-000000000001', '2026-12-10', 'slp', 'b0000000-0000-0000-0000-000000000001', 'creche:x:2026-12-10:y');
insert into public.events (t, type, ml, baby_id) select '2026-12-01'::timestamptz + i * interval '1 hour', 'bib', 90, 'b0000000-0000-0000-0000-000000000002' from generate_series(1, 40) i;
insert into public.growth (measured_on, weight_g, length_cm, baby_id) values ('2026-12-01', 5200, 58.5, 'b0000000-0000-0000-0000-000000000002');
insert into public.milestones (id, on_date, title, baby_id) values ('a0000000-0000-0000-0000-000000000001', '2026-12-02', 'Premier rire', 'b0000000-0000-0000-0000-000000000001');
insert into public.events (t, type, ml, baby_id) values ('2026-12-01', 'bib', 77, 'b0000000-0000-0000-0000-000000000003');

select pg_temp.ok(backup.nuit('2026-12-10') = '{"familles": 2, "erreurs": 0}', 'première nuit, sans les crèches');
select pg_temp.ok(backup.copier(1, '2026-12-10') is null, 'pas deux copies le même jour');
create temp table avant as select count(*) n from backup.chunk;
select backup.nuit('2026-12-11');
select pg_temp.ok((select count(*) from backup.chunk) = (select n from avant), 'rien de changé : rien de recopié');
create temp table orig as select to_jsonb(e) j from public.events e where ml in (105, 106) order by id;
-- on efface deux notes, un souvenir, une copie de crèche, et on modifie une note
delete from public.events where ml in (105, 106); delete from public.events where rid like 'creche:%'; delete from public.milestones;
update public.events set ml = 555 where ml = 110;
select backup.nuit('2026-12-12');
select pg_temp.ok(jsonb_array_length(backup.etat(1, '2026-12-11')->'events:2026-10') = jsonb_array_length(backup.etat(1, '2026-12-12')->'events:2026-10') + 2, 'chaque jour garde son contenu');
select pg_temp.ok(backup.etat(1, '2026-12-11')->'events:2026-10' @> '[{"ml":110}]' and not backup.etat(1, '2026-12-12')->'events:2026-10' @> '[{"ml":110}]', 'ancienne valeur encore lisible');

-- droits : un autre compte, un visiteur, et le schéma des copies
set role authenticated;
do $$ begin perform * from backup.chunk; raise exception 'ouvert'; exception when insufficient_privilege then null; end $$;
do $$ begin perform backup.nuit(); raise exception 'ouvert'; exception when insufficient_privilege then null; end $$;
set test.uid = '00000000-0000-0000-0000-000000000002';
do $$ begin perform public.deleted_items(1); raise exception 'ouvert'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.restore_items(1, array['e0000000-0000-0000-0000-000000000005']::uuid[]); raise exception 'ouvert'; exception when insufficient_privilege then null; end $$;
select pg_temp.ok(public.restore_items(2, array['e0000000-0000-0000-0000-000000000005']::uuid[]) = 0, 'impossible de prendre la note d''une autre famille');
do $$ begin perform public.admin_backup(); raise exception 'ouvert'; exception when raise_exception then if sqlerrm = 'ouvert' then raise; end if; end $$;
reset role; set role anon;
do $$ begin perform public.deleted_items(1); raise exception 'ouvert'; exception when insufficient_privilege then null; end $$;
reset role; set role authenticated; set test.uid = '00000000-0000-0000-0000-000000000001';
select pg_temp.ok(public.backup_status(1)->>'at' is not null, 'date de la dernière copie');
select pg_temp.ok(jsonb_array_length(public.deleted_items(1)) = 3, 'trois éléments effacés, sans la copie de la crèche');
select pg_temp.ok(public.restore_items(1, array['e0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001']::uuid[]) = 2, 'deux éléments récupérés');
select pg_temp.ok(jsonb_array_length(public.deleted_items(1)) = 1, 'il en reste un');
select pg_temp.ok(public.restore_items(1, array['e0000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000010']::uuid[]) = 1, 'une note existante n''est pas touchée');
reset role;
select pg_temp.ok((select ml from public.events where id = 'e0000000-0000-0000-0000-000000000010') = 555, 'note modifiée gardée');
select pg_temp.ok((select jsonb_agg(j order by j->>'id') from orig) = (select jsonb_agg(to_jsonb(e) order by e.id::text) from public.events e where ml in (105, 106)), 'notes récupérées identiques');

-- un bébé retiré revient avec tout son suivi ; l'auteur a supprimé son compte entre-temps
delete from public.events where id = 'e0000000-0000-0000-0000-000000000007';
delete from public.babies where name = 'Zoé'; select backup.nuit('2026-12-13'); delete from auth.users where id = '00000000-0000-0000-0000-000000000004';
set role authenticated;
select pg_temp.ok((select x->>'n' from jsonb_array_elements(public.deleted_items(1)) x where x->>'tbl' = 'babies') = '41', 'bébé retiré : 41 notes');
select pg_temp.ok(public.restore_items(1, array['b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000007']::uuid[]) = 43, 'bébé et suivi récupérés');
reset role;
select pg_temp.ok((select count(*) from public.events e join public.babies b on b.id = baby_id where b.name = 'Zoé' and b.family_id = 1) = 40 and (select weight_g from public.growth) = 5200, 'suivi complet');
select pg_temp.ok((select created_by is null from public.events where id = 'e0000000-0000-0000-0000-000000000007'), 'auteur parti : note gardée');

-- une personne arrivée après ne voit pas ce qui a été effacé avant
insert into public.members (user_id, family_id, joined_at) values ('00000000-0000-0000-0000-000000000003', 1, '2026-12-13 10:00+00');
delete from public.milestones; select backup.nuit('2026-12-14'); set test.uid = '00000000-0000-0000-0000-000000000003';
select pg_temp.ok(jsonb_array_length(public.deleted_items(1)) = 0, 'nouvelle personne : rien d''avant son arrivée');
set test.uid = '00000000-0000-0000-0000-000000000001'; select pg_temp.ok(jsonb_array_length(public.deleted_items(1)) = 1, 'la première le voit');

-- 14 jours : le souvenir effacé (vu le 13) disparaît la nuit du 27, les données actuelles restent
select backup.nuit(d::date) from generate_series('2026-12-15'::date, '2026-12-26', '1 day') d;
select pg_temp.ok(jsonb_array_length(public.deleted_items(1)) = 1, 'encore là le 26');
select backup.nuit('2026-12-27');
select pg_temp.ok(jsonb_array_length(public.deleted_items(1)) = 0 and (select count(distinct day) from backup.run) = 14, 'parti le 27, 14 copies gardées');
select pg_temp.ok(jsonb_array_length(backup.etat(1, '2026-12-27')->'events:2026-10') = (select count(*) from public.events where to_char(t at time zone 'UTC', 'YYYY-MM') = '2026-10'), 'données actuelles toujours copiées');
-- une nuit manquée ne crée pas de faux contenu, une famille supprimée emporte ses copies
set test.admin = 'oui'; select pg_temp.ok((public.admin_backup()->>'copiees')::int = 2 and (public.admin_backup()->>'familles')::int = 2, 'administration');
delete from public.family where id = 1;
select pg_temp.ok(not exists (select 1 from backup.chunk where family_id = 1) and not exists (select 1 from backup.run where family_id = 1) and exists (select 1 from backup.chunk where family_id = 2), 'famille supprimée : copies effacées');

-- taille et vitesse : un an de notes (8 000) sur 14 nuits
insert into public.events (t, type, ml, note, baby_id) select '2026-01-01'::timestamptz + i * interval '65 minutes', 'bib', 120, 'note ' || i, 'b0000000-0000-0000-0000-000000000003' from generate_series(1, 8000) i;
do $$ declare t0 timestamptz := clock_timestamp(); begin
  for i in 1..14 loop insert into public.events (t, type, ml, baby_id) values ('2026-12-28'::date + i, 'bib', i, 'b0000000-0000-0000-0000-000000000003'); perform backup.nuit('2026-12-28'::date + i); end loop;
  raise notice '14 nuits : % ms, copies % , données %', round(extract(epoch from clock_timestamp() - t0) * 1000), pg_size_pretty(pg_total_relation_size('backup.chunk')), pg_size_pretty(pg_total_relation_size('public.events'));
  t0 := clock_timestamp(); delete from public.events where ml between 1 and 9; set test.uid = '00000000-0000-0000-0000-000000000002'; perform public.deleted_items(2); raise notice 'liste : % ms', round(extract(epoch from clock_timestamp() - t0) * 1000);
end $$;
