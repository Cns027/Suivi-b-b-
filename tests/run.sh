#!/usr/bin/env bash
# Lance tous les tests de l'app dans Chromium (Playwright) avec une fausse base de données
# (fake-supabase.js) : aucune donnée réelle n'est lue ni modifiée.
# Usage : tests/run.sh            (tous les tests)
#         tests/run.sh fam res    (seulement ceux-là)
cd "$(dirname "$0")/.." || exit 1
T="$(pwd)/tests"
curl -s -o /dev/null localhost:8772/ || { nohup setsid python3 -m http.server 8772 >/dev/null 2>&1 & sleep 1; }
ALL="t11 f1 f2 mb mb2 gr al tl kf eau th sc ge gn rot2 rot3 vi age med kb cs fam res onb bk bulle fams famsa creche creche2 tuto admin admin2 jour jour2 accueil nubi nubi2 sommeil bain nuit menup pf essentiel couleur fonts ecrans nubi3 allege popotes sauvegardes direct maj agenda"
fail=0
for t in ${@:-$ALL}; do
  out=$(timeout 150 node "$T/$t.js" "$T" 2>&1)
  if [ "$t" = fonts ]; then echo "$out" | grep -q "external hosts \[\]" && r="errors []" || r="$out"; else r=$(echo "$out" | grep -o 'errors.*' | tail -1); fi
  if [ "$r" = "errors []" ]; then echo "ok    $t"; else echo "ÉCHEC $t : $r"; fail=1; fi
done
exit $fail
