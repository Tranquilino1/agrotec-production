# Regla de despliegues Vercel — Agrotec (2026-12-22)

## Qué pasó
El plan gratuito de Vercel permite 100 despliegues al día entre todos los
proyectos de la cuenta. El 2026-12-22 se superó ese límite porque cada
chunk de la APK (23 archivos base64) se subió en un commit separado y
cada commit disparó su propio despliegue, sumado a los despliegues de
AiDA, EBNA y Doctor Evuna del mismo día. Vercel respondió 402
`api-deployments-free-per-day` y el despliegue final de Agrotec 3.16.22
no pudo crearse. La web siguió funcionando con la 3.16.21; lo único
bloqueado fue publicar la versión nueva hasta que la cuota se reinicia.

## Regla permanente para que no se repita
1. **Un solo commit por release.** Todos los chunks de la APK, version.json,
   descargar.html, QR y portada van en el MISMO commit (push_files con
   todos los archivos a la vez). Nunca un commit por chunk.
2. **ignoreCommand activo** (`scripts/vercel-ignore-build.sh`): si un
   commit solo toca `apk-chunks/`, `docs/` o `*.md`, Vercel cancela el
   despliegue automáticamente. Solo despliega cuando cambia código,
   `public/` o configuración real.
3. **Presupuesto de despliegues:** máximo orientativo de 10 despliegues
   por proyecto y día; antes de una tanda grande, contar los del día.
4. Si Vercel devuelve 402 por límite diario: no reintentar en bucle.
   Programar UN reintento al día siguiente y verificar en vivo
   version.json, SHA de la APK, descargar.html y QR.
5. A futuro, valorar GitHub Releases para la APK y dejar el repo solo
   con la web, eliminando los chunks del repo de despliegue.
