# Base de données

Les migrations sont appliquées directement sur le projet Supabase. Les plus récentes :

- `plusieurs_familles` : chaque compte et chaque bébé appartiennent à une famille ; les règles d'accès (RLS)
  ne laissent voir que les données de sa propre famille ; essais de code famille limités à 10 par heure.
- `famille_id_libre` : retire la limite d'une seule famille.
