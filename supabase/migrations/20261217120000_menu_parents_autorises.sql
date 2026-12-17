-- Parents reliés : menu de la crèche (14 jours au plus) avec les allergies notées par la crèche pour leur enfant.
create or replace function public.parent_menus(p_baby uuid, p_from date, p_to date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('creche_baby', l.creche_baby, 'creche', f.name,
           'allergens', coalesce(cb.profile->'allergens', '[]'::jsonb),
           'menus', (select coalesce(jsonb_agg(jsonb_build_object('day', m.day, 'items', m.items) order by m.day), '[]'::jsonb)
                     from public.menus m where m.family_id = cb.family_id and m.day between p_from and least(p_to, p_from + 13)))
         order by l.linked_at), '[]'::jsonb)
  from public.creche_links l
  join public.babies cb on cb.id = l.creche_baby join public.family f on f.id = cb.family_id
  where l.baby_id = p_baby and public.is_my_family_kid(p_baby)
$$;
revoke all on function public.parent_menus(uuid, date, date) from public, anon;
grant execute on function public.parent_menus(uuid, date, date) to authenticated;

-- Crèche : personnes autorisées à venir chercher l'enfant, telles que les parents reliés les ont notées
-- (fiche de leur enfant, profile.pickup : [{name, rel, phone}]).
create or replace function public.creche_pickups(p_baby uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('pickup', coalesce(b.profile->'pickup', '[]'::jsonb)) order by l.linked_at), '[]'::jsonb)
  from public.creche_links l join public.babies b on b.id = l.baby_id
  where l.creche_baby = p_baby and public.is_my_creche_kid(p_baby)
$$;
revoke all on function public.creche_pickups(uuid) from public, anon;
grant execute on function public.creche_pickups(uuid) to authenticated;
