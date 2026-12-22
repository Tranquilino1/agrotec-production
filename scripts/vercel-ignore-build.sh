#!/usr/bin/env bash
# Ignored Build Step de Vercel: exit 0 = NO desplegar, exit 1 = desplegar.
# Regla Agrotec (2026-12-22): subir chunks de APK nunca debe disparar un
# despliegue por chunk. Si el commit solo toca apk-chunks/ o documentacion,
# se cancela el despliegue. Cualquier otro cambio despliega normal.
set -u
if ! git rev-parse HEAD^ >/dev/null 2>&1; then
  exit 1
fi
changed=$(git diff --name-only HEAD^ HEAD)
if [ -z "$changed" ]; then
  exit 0
fi
while IFS= read -r f; do
  case "$f" in
    apk-chunks/*|docs/*|*.md) ;;
    *) exit 1 ;;
  esac
done <<EOF
$changed
EOF
echo "Solo chunks/documentacion: despliegue cancelado para no gastar cuota Vercel."
exit 0
