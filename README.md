# Suivi de bébé

App iPhone (web installable) pour noter les biberons, couches, vitamines et températures, synchronisée entre les deux parents, avec rappels par notification.

## Installer sur iPhone
1. Ouvrir l'adresse de l'app dans **Safari**.
2. Bouton **Partager** → **Sur l'écran d'accueil** → **Ajouter**.
3. Ouvrir l'app depuis l'icône « Bébé », créer son compte (e-mail + mot de passe), cliquer sur le lien de confirmation reçu par e-mail, puis se connecter.
4. Premier parent : **Créer la famille**. Le code famille s'affiche dans les réglages.
5. Second parent : mêmes étapes, puis saisir le code famille.
6. Dans l'app : **Notifications → Activer sur ce téléphone**, puis **Envoyer un test**.

## Technique
- Page statique (`index.html`, `app.js`, `style.css`, `sw.js`, `manifest.webmanifest`), hébergée sur GitHub Pages.
- Données : Supabase (projet `suivi-bebe`), accès limité aux membres de la famille (règles RLS).
- Rappels (vitamines, biberon, rendez-vous la veille à 19 h et 1 h avant) : fonction `supabase/functions/rappels`, appelée toutes les 5 minutes par pg_cron.

## Courses & repas (dossier `courses/`)
Deuxième app installable, à l'adresse de Nubi suivie de `courses/` (même compte, même famille) :
- **Repas** : dîner (midi) et souper (soir) pour les 7 prochains jours, case « Mangé », bouton « Proposer des repas » qui
  remplit les cases vides en privilégiant ce qu'on a à la maison.
- **Ce qui manque** : les ingrédients des repas prévus qui ne sont pas à la maison, à ajouter à la liste en un geste.
- **Courses** : liste rangée par rayon, on coche ce qui est dans le caddie, « Terminer les courses » (magasin et montant
  facultatifs) met les articles dans « À la maison » et garde l'historique.
- **À la maison** : ce qu'on a ; « Fini » remet l'article sur la liste.
- **Idées** : une cinquantaine de dîners et soupers (`courses/idees.js`) et les recettes de la famille, classés par ce qu'il
  reste à acheter.

Base : tables `cuisine_items`, `cuisine_meals`, `cuisine_recipes`, `cuisine_trips` (migration `courses_repas`), mêmes
règles d'accès que le reste (`my_families()`), effacées avec la famille.
