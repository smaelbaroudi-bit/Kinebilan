#!/bin/bash
# Non-régression KinéBilan : fige un instantané du dépôt (git archive, lecture seule), le sert, exécute les scénarios.
# Usage : ./run-all.sh [/chemin/depot]   — résultats dans out/
set -u
QA=$(cd "$(dirname "$0")" && pwd)
REPO=${1:-$(cd "$(dirname "$0")/../.." && pwd)}
REV=$(git -C "$REPO" rev-parse --short HEAD)
SNAP="$QA/snapshot-$REV"
[ -d "$SNAP" ] || { mkdir -p "$SNAP" && git -C "$REPO" archive HEAD | tar -x -C "$SNAP"; }
PORT=${PORT:-8765}
(cd "$SNAP" && exec python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1) & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
export KB_URL="http://127.0.0.1:$PORT/" KB_ROOT="$SNAP"
mkdir -p "$QA/out"; echo "$REV" > "$QA/out/REVISION"
cd "$QA"
for t in t1-parcours t2-sauvegarde t3-horsligne t4-cas-limites t4b-texte-long-realiste t4c-double-pdf t5-ergonomie t6-securite t7-v1 t9-fiche-papier t10-adaptatif t11-recette-v1.1; do
  [ -f "$t.js" ] || continue
  echo "=== $t ($REV)"; timeout 600 node "$t.js" > "out/$t.log" 2>&1; tail -1 "out/$t.log"
done
