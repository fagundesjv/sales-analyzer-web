#!/bin/zsh
# Every Web suite on this copy's current bundle, one at a time.
cd "$(dirname "$0")"
B=${B:-.artifacts/previa}; E=logs; mkdir -p $E
export SA_REVIEW_PYTHON=$PWD/../import-venv/bin/python
while pgrep -f capturas/cenas.mjs >/dev/null; do sleep 3; done
start=$(date +%s)
while :; do l=$(sysctl -n vm.loadavg | awk '{print int($2)}'); [ "$l" -lt 14 ] && break; [ $(( $(date +%s)-start )) -gt ${MAX_WAIT:-2400} ] && break; sleep 15; done
echo "esperou $(( $(date +%s)-start )) s, carga $(sysctl -n vm.loadavg)"
run(){ n=$1; shift; if "$@" > "$E/$n.log" 2>&1; then echo "$n OK"; else echo "$n FALHOU, repetindo (logs/$n-falha.log)"; cp "$E/$n.log" "$E/$n-falha.log"; sleep 5; if "$@" > "$E/$n.log" 2>&1; then echo "$n OK na repeticao"; else echo "$n FALHOU de novo"; fi; fi; }
run onboarding node tests/v2-onboarding.mjs $B
run rules node --test tests/v2-onboarding-rules.mjs
run signup-bff node --test tests/v2-signup-bff.mjs
run settings node tests/v2-settings.mjs $B
run empty-states env SA_EXPECT_WHATSAPP_SELF_SERVE=1 node tests/v2-empty-states.mjs $B
run loading-states node tests/v2-loading-states.mjs $B
run whatsapp-connection node tests/v2-whatsapp-connection.mjs $B
run diagnostic-schedule node tests/v2-diagnostic-schedule.mjs $B
run diagnostic-poll node tests/v2-diagnostic-poll.mjs $B
run diagnostic-reconciliation node tests/v2-diagnostic-reconciliation.mjs $B
run outcome-flow node tests/v2-outcome-flow.mjs $B
run attendance node tests/v2-attendance.mjs $B
run cut-point node tests/v2-cut-point.mjs $B
run cut-point-rules node --test tests/v2-cut-point-rules.mjs
run staff node tests/v2-staff.mjs $B
run staff2 node tests/v2-staff2.mjs $B
run staff-preview node tests/v2-staff-preview.mjs $B
run mesa node tests/v2-mesa.mjs $B
run comercial node tests/v2-comercial.mjs $B
run users node tests/v2-users.mjs $B
run overview node tests/v2-overview.mjs $B
run runs node tests/v2-runs.mjs $B
run zoe node tests/v2-zoe.mjs $B
run usage node tests/v2-usage.mjs $B
run analysis node tests/v2-analysis.mjs $B
run menus node tests/v2-menus.mjs $B
run menus-lento env SA_CPU=4 node tests/v2-menus.mjs $B
run terms node tests/v2-terms.mjs $B
run no-terms node tests/v2-no-terms.mjs $B
run staff-rules node --test tests/v2-staff-rules.mjs
run analysis-rules node --test tests/v2-analysis-rules.mjs
run leitura-completa node tests/v2-leitura-completa.mjs $B
run staff-bff node --test tests/v2-staff-bff.mjs
run private-origin node --test tests/v2-private-origin.mjs
python3 tests/fixtures/budget_usage.py $B 4399 >/dev/null 2>&1 & P=$!; sleep 2
run budget-modes node tests/v2-budget-modes.mjs
run page-headers node tests/v2-page-headers.mjs
kill $P 2>/dev/null
echo "rev $(cat $B/REVISION)"
