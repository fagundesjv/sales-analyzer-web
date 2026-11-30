#!/bin/zsh
# The path against the integrated environment of this machine. Nothing of the key file is read here: node reads it.
cd "$(dirname "$0")"
SCR=/private/tmp/claude-501/-Users-joaovitor-sales-analyzer-backend--claude-worktrees-codex-credits-update-09d3e4/4a65dd0e-a884-4e22-884c-74685a3bc6e0/scratchpad
export SA_INTEGRADO_DIR=$SCR/integrado-estado SA_E2E_MAIL=http://127.0.0.1:4532 SA_E2E_SCAN=true
export SA_E2E_END_TRIAL="cd $SCR/local && node scripts/integrado.mjs estado fim-do-teste \"\$E2E_EMAIL\""
export SA_E2E_CONTROL="cd $SCR/local && node scripts/integrado.mjs" SA_E2E_SAMPLE=$SA_INTEGRADO_DIR/contas.json SA_OPENAPI=$PWD/tests/fixtures/onboarding/openapi-integrado.json
exec node --env-file=$SA_INTEGRADO_DIR/bff.env --env-file-if-exists=$SA_INTEGRADO_DIR/admin.env "$@"
