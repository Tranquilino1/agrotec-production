# Correcciones P0 de seguridad — Agrotec (2026-12-16)

## Qué se corrigió en código
1. **Secretos fuera del repo**: `lib/supabase.ts` y `lib/turso.ts` ya no tienen
   claves hardcodeadas; leen solo variables de entorno y fallan cerrados si faltan.
2. **Admin autenticado**: `/api/admin/stats` y `/api/admin/codes` (GET/POST)
   exigen `Authorization: Bearer <ADMIN_TOKEN>` (mín. 32 caracteres, comparación
   en tiempo constante). Sin token: 401. Sin configurar: 503. Códigos prepago
   con CSPRNG y validación de parámetros. El panel `/admin` pide el token y lo
   guarda solo en `sessionStorage`.
3. **OTP deshabilitado**: `/api/auth/otp` devuelve 410 modo invitado. Ya no
   devuelve códigos ni acepta código maestro. Reactivar solo con proveedor SMS
   real y sesiones firmadas.
4. **Cuota IA protegida**: rate limit distribuido en Turso por IP+dispositivo
   (diagnose 5/min y 30/día; demo 3/día por IP; assistant 6/min y 40/día;
   canje 5/hora). Rotar `phone_number` ya no reinicia la cuota.
5. **Validación de imagen**: tamaño 1 KB–8 MB, magic bytes JPEG/PNG/WebP,
   dimensiones 64–8000 px vía sharp, provincia/órgano/teléfono validados.
6. **Salida IA saneada**: esquema mínimo, confianza acotada, sin dosis química
   si planta sana o confianza < 0,6, aviso de seguridad. Demos no se guardan
   ni generan alertas; alertas solo con confianza ≥ 0,85.
7. **Canje atómico**: `UPDATE ... WHERE is_redeemed=0` evita doble canje.

## Antes de fusionar a producción (obligatorio)
En Vercel → proyecto `agronomo-ge` → Settings → Environment Variables
(Production + Preview), crear como **Secret**:
- `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_TOKEN` (aleatorio, ≥32 caracteres; guardarlo en gestor de contraseñas)

Sin estas variables el backend falla cerrado: admin 503, sin BD, pero el
diagnóstico IA/local sigue respondiendo con rate limit en memoria.

## Rotación pendiente (los valores viejos estuvieron en GitHub: comprometidos)
1. **Turso**: crear token nuevo en turso.tech → base de datos → Tokens;
   ponerlo en Vercel, redesplegar, verificar y revocar el token antiguo.
2. **Supabase**: Project Settings → API → rotar `service_role` (y anon si se
   quiere); actualizar Vercel, redesplegar y verificar.
3. Purgar historial git si se quiere eliminar los valores viejos del repo
   (reescritura de historial; coordinar porque invalida clones).
4. Activar secret scanning / push protection en GitHub.
5. Invalidar códigos prepago semilla/predecibles y borrar filas demo de
   auditoría en `plant_diagnoses`/`outbreak_alerts`.
