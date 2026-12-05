#!/bin/bash
QA=$(cd "$(dirname "$0")" && pwd); cd "$QA"
S=$QA/snapshot-647e993; M=$QA/snapshot-647e993-maj
(cd $S && exec python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1) & A=$!
(cd $M && exec python3 -m http.server 8767 --bind 127.0.0.1 >/dev/null 2>&1) & B=$!
trap 'kill $A $B 2>/dev/null' EXIT; sleep 1
export KB_URL=http://127.0.0.1:8765/ KB_ROOT=$S KB_URL_MAJ=http://127.0.0.1:8767/ KB_ROOT_MAJ=$M
[ -n "${TESTS:-}" ] || (cd $S && node tests/run.mjs > $QA/out/tests-run.log 2>&1; echo "tests/run.mjs exit=$?" >> $QA/out/tests-run.log); tail -3 out/tests-run.log
for t in ${TESTS:-t1-parcours t2-sauvegarde t3-horsligne t4-cas-limites t4b-texte-long-realiste t4c-double-pdf t5-ergonomie t6-securite t7-v1 t8-final t10-adaptatif}; do
  timeout 600 node $t.js > out/$t.log 2>&1; echo "$t: $(tail -1 out/$t.log)"
done
echo DONE
