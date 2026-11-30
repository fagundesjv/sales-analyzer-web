#!/bin/zsh
# Builds only this copy. The frozen Ajustes preview lives one folder above and is never touched.
cd "$(dirname "$0")"; set -e
out=$(NEXT_PUBLIC_SALES_ACCESS_MODE=public NEXT_PUBLIC_SALES_WHATSAPP_SELF_SERVE=enabled npm run package:privado 2>&1) || { echo "$out" | tail -40; exit 1; }
dir=$(echo "$out" | sed -n 's/^Contexto Docker: //p'); rev=$(echo "$out" | sed -n 's/^Revisão dos fontes: //p')
old=$(readlink .artifacts/previa 2>/dev/null || true); ln -sfn "$(basename "$dir")" .artifacts/previa
[ -n "$old" ] && [ "$old" != "$(basename "$dir")" ] && rm -rf ".artifacts/$old" ".artifacts/$old.tar.gz"
echo "$rev"
