# Agrotec PRO · Configuración de acceso con Google (una sola vez)

Arquitectura: **Google OIDC → Supabase Auth (PKCE) → perfil e historial con RLS**.
La app nunca ve contraseñas de Google ni el secreto OAuth: el secreto vive
solo en el panel de Supabase. Sin pagos ni suscripciones en esta fase.

## 1. Google Cloud Console (cuenta AiDA: aidasaas2026@gmail.com)
1. Crear proyecto **Agrotec PRO** en https://console.cloud.google.com
2. APIs y servicios → Pantalla de consentimiento OAuth:
   - Tipo: Externo. Nombre: **Agrotec PRO**. Correo de asistencia: aidasaas2026@gmail.com
   - Dominios autorizados: `agrotec-production.vercel.app`, `supabase.co`
   - Enlaces: privacidad `https://agrotec-production.vercel.app/privacidad.html`,
     términos `https://agrotec-production.vercel.app/terminos.html`
   - Permisos (scopes): solo `openid`, `email`, `profile` (no sensibles, sin revisión de Google).
   - Publicar la app (modo producción).
3. Credenciales → Crear credenciales → ID de cliente OAuth → **Aplicación web**:
   - Orígenes JavaScript autorizados: `https://agrotec-production.vercel.app`
   - URI de redirección autorizada (exacta):
     `https://epifjpbwbnphlhhfhigm.supabase.co/auth/v1/callback`
4. Guardar **Client ID** y **Client Secret** para el paso 2 (no van en el código).

## 2. Supabase (proyecto epifjpbwbnphlhhfhigm)
1. Authentication → Providers → **Google**: activar, pegar Client ID y Secret, guardar.
2. Authentication → URL Configuration:
   - Site URL: `https://agrotec-production.vercel.app`
   - Redirect URLs: `https://agrotec-production.vercel.app/auth/callback`,
     `http://localhost:3000/auth/callback` (pruebas)
3. SQL Editor: ejecutar `supabase/migrations/20261221_google_profiles.sql`
   (perfil, historial sincronizado, trigger de alta y RLS por usuario).
4. Authentication → Settings: confirmar expiración de sesión y rotación de
   refresh tokens activadas (por defecto).

## 3. Vercel (ya existentes, verificar)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (públicas, seguras con RLS)
- `SUPABASE_SERVICE_ROLE_KEY` (solo servidor: borrado de cuenta y diagnósticos)

## 4. Verificación
1. Abrir la app → Ajustes → **Continuar con Google** → elegir cuenta.
2. Debe volver a `/?cuenta=ok#ajustes` con foto, nombre y correo.
3. Elegir provincia y cultivos → Guardar perfil → recargar: persiste.
4. Diagnosticar una planta: la entrada aparece en Mis plantas y se sincroniza
   (tabla `user_history`). En otro teléfono con la misma cuenta, se recupera.
5. Exportar mis datos (JSON) y Borrar mi cuenta funcionan; sin cuenta, el
   modo invitado sigue intacto.

## Android (APK)
La APK carga la web oficial, así que el acceso Google funciona igual dentro
de la app. Si en el futuro se pasa a app nativa, se añadirá el esquema de
redirección propio y el Client ID de Android (SHA-1 de la clave de firma).
