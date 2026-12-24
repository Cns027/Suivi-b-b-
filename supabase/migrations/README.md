# Base de données

Les migrations sont appliquées directement sur le projet Supabase. Les plus récentes :

- `plusieurs_familles` : chaque compte et chaque bébé appartiennent à une famille ; les règles d'accès (RLS)
  ne laissent voir que les données de sa propre famille ; essais de code famille limités à 10 par heure.
- `famille_id_libre` : retire la limite d'une seule famille.
- `rgpd_consentements` : table `consents` (preuve du consentement : version de la politique acceptée, date serveur,
  origine). Remplie automatiquement à l'inscription (trigger sur `auth.users`) et par la fonction `accept_policy`
  quand un compte accepte une nouvelle version. Les utilisateurs ne peuvent que lire leurs propres lignes.
- `rgpd_conservation_inactifs` : colonne `members.last_seen` (mise à jour par `touch_seen()` à l'ouverture de l'app)
  et fonction `purge_inactive()` lancée le 1er de chaque mois (pg_cron `purge-inactifs`) : supprime les comptes
  inutilisés depuis 3 ans et les familles dont plus aucun membre n'est actif. `select purge_inactive(true)` fait
  un essai sans rien supprimer.
- `famille_gestion` : `new_family_code()` donne un nouveau code à la famille (l'ancien ne permet plus de la
  rejoindre) ; `remove_member(uuid)` retire une personne arrivée après soi et supprime ses abonnements aux
  notifications.
- `plusieurs_familles_par_compte` : un compte peut faire partie de plusieurs familles (clé de `members` =
  compte + famille, 20 familles au plus). `my_families()` donne toutes les familles du compte et sert à toutes
  les règles d'accès ; `my_family()` reste pour l'ancienne version de l'app (première famille rejointe).
  Colonne `family.name` (« Famille Martin »). `new_family_code(p_family)` et `remove_member(p_user, p_family)`
  agissent sur une famille précise ; `leave_family(p_family)` quitte une famille et l'efface si plus personne
  n'en fait partie. La fonction `rappels` efface, à la suppression d'un compte, chaque famille dont il était le
  dernier membre.
- `espace_creche_menus` (essai) : `family.kind` (`famille` ou `creche`, non modifiable par l'app). Une crèche est une
  famille de type crèche : le personnel la rejoint avec son code, les enfants inscrits sont ses bébés (allergies dans
  `profile.allergens`). Table `menus` (une ligne par crèche et par jour, plats dans `items`, mêmes règles d'accès que
  le reste). `create_creche(p_name)` crée l'espace sans bébé. Les plats notés pour un enfant sont des événements
  `rep` avec `rid = 'menu:<jour>:<repas>.<plat>'`.
- `espace_administration` : table `admins` (comptes administrateurs, illisible par l'app). `is_admin()` dit si le
  compte connecté est administrateur (affiche le bouton Administration). Les fonctions `admin_*` vérifient ce rôle à
  chaque appel et ne renvoient que des nombres, le nom des crèches et l'état du service : `admin_stats()`,
  `admin_creches()`, `admin_set_creche(p_family, p_status, p_dpa)` (statut essai / pilote / payant et contrat RGPD,
  table `creche_suivi`), `admin_set_annonce(p_text)` (table `annonce`, lisible par tous les comptes connectés : bandeau
  en haut de l'app), `admin_purge_preview()` (essai à blanc de `purge_inactive`), `admin_delete_account(p_email,
  p_dry)` (suppression sur demande RGPD, refusée pour son propre compte) et `admin_journal()` (table `admin_log`,
  sans adresse e-mail). Ajouter un administrateur : `insert into admins (user_id) select id from auth.users where
  lower(email) = '…';`
- `creche_transmissions` : chaque enfant inscrit à une crèche a un code parents (`creche_codes`, lisible par le
  personnel ; `creche_child_code(p_baby, p_new)`). Les parents le saisissent sur la fiche de leur enfant :
  `link_creche(p_code, p_baby)` (10 essais par heure, 4 familles au plus par enfant) crée un lien dans
  `creche_links` (lu et retiré par la crèche ou les parents). Table `transmissions` (humeur et mot du jour, par
  enfant ; `sent_at` et `notified_at` modifiables seulement par les fonctions). `send_transmission(p_baby, p_day)`
  copie la journée de l'enfant à la crèche dans le journal de chaque enfant relié (`rid = 'creche:<enfant>:<jour>:<événement>'`,
  un nouvel envoi remplace la copie). `my_creche_links()` et `parent_transmission(p_baby, p_day)` donnent aux
  parents le nom de la crèche, l'humeur et le mot. La fonction `rappels` prévient les parents une fois par envoi.
- `creche_accueil_presence` : colonnes `transmissions.arrived_at` et `left_at` (arrivée et départ du jour, notées par
  le personnel, envoyées aux parents avec la journée ; `parent_transmission` les renvoie). Le groupe et les jours de
  présence d'un enfant sont dans `babies.profile` (`group`, `days` : 1 = lundi … 5 = vendredi).
- `sauvegardes` : chaque nuit (pg_cron `sauvegarde-nuit`, 1 h 40 UTC), `backup.nuit()` copie les données de chaque famille
  dans le schéma `backup` (invisible depuis l'app ; pas les espaces crèche), gardées 14 jours. Le journal est découpé par
  mois et seul ce qui a changé est recopié. `backup_status(p_family)`, `deleted_items(p_family)` et `restore_items(p_family,
  p_ids)` servent à l'écran « Notes effacées » ; `admin_backup()` à l'administration. Supprimer une famille efface ses copies.
  Dépannage à la main : `select backup.etat(<famille>, '<jour>')` donne tout le contenu d'un jour. Ces copies sont dans la
  même base : elles ne protègent pas de la perte du projet Supabase lui-même. Une nouvelle colonne obligatoire dans une
  table copiée doit être prévue dans `backup.remettre`.
