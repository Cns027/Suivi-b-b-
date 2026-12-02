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
