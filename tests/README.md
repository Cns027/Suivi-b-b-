# Tests

`tests/run.sh` ouvre l'app dans Chromium (Playwright) avec une fausse base de données
(`fake-supabase.js`) et vérifie chaque écran : aucune donnée réelle n'est utilisée.

Il faut Node.js, Playwright et Python 3 (pour le petit serveur web local sur le port 8772).

| Test | Ce qu'il vérifie |
|---|---|
| t11 | Noter un biberon, le retrouver dans le journal |
| f1 | Noter une couche avec selles pâles |
| f2 | Noter un médicament, alerte de prochaine prise |
| mb, mb2 | Ajouter un deuxième bébé, ses mesures |
| gr, eau, kf, kb | Mode « grand » (1 à 3 ans) : repas, eau, boutons de l'accueil |
| al, tl | Allaitement, tire-lait, boutons selon l'alimentation |
| sc | Défilement de l'accueil et du journal |
| ge, gn, rot3 | Courbes de croissance, modifier une mesure |
| th | Palettes de couleurs |
| vi | Inscription, case d'accord, création de la famille |
| age | Calcul de l'âge |
| med | Mise en page de la fenêtre Médicament |
| rot2 | Navigation entre les onglets |
| cs | Fenêtre d'accord (RGPD) |
| fam | Membres de la famille, nouveau code |
| res | Résumé pour le pédiatre (écran et PDF) |
| onb | Premier lancement guidé |
| bk | Rappel de garder une copie sur le téléphone |
| popotes | Popotes avant 1 an, aliments goûtés, réactions |
| sauvegardes | Retrouver une note effacée |
| direct | Notes de l'autre parent en direct, heure d'hier soir notée après minuit |
| maj | Mise à jour automatique : au calme seulement, sans boucle, et même numéro dans app.js et sw.js |
| agenda | Liste « À venir » : 4 rendez-vous au plus, par mois |

`tests/base/sauvegardes.sh` teste la migration des sauvegardes sur une base PostgreSQL locale et temporaire.

| Test | Vérifie |
|---|---|
| bulle | La bulle du repère d'Appert passe devant les boutons |
| fonts | Polices locales, aucune requête vers un autre site |
