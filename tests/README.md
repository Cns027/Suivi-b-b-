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
| bk | Rappel de sauvegarde |
| bulle | La bulle du repère d'Appert passe devant les boutons |
| courses | App Courses & repas (fausse base `fake-cuisine.js`) : ce qui manque pour les repas prévus, proposer des repas, liste par rayon, terminer les courses, à la maison, idées, recette maison, échange de deux repas, écrans connexion / sans famille |
| fonts | Polices locales, aucune requête vers un autre site |
