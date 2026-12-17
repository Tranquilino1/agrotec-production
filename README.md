> [!IMPORTANT]
> **Mapa de repositorios Agrotec — no confundir**
>
> - **`agrotec-production` (este repo):** backend web en Vercel, API `/api/diagnose` y `/api/assistant`, modelo local del servidor, iOS (`ios/`, rama `feature/agrotec-ios`) y releases/descargas APK.
> - **[`AGROTEC-GUINEA`](https://github.com/Tranquilino1/AGROTEC-GUINEA):** app Android/código móvil y presentación pública del proyecto.
>
> No renombrar `agrotec-production`: rompería enlaces, releases y la conexión con Vercel.

# Agrotec — IA Agrícola Guinea Ecuatorial 🇬🇶🌱

Aplicación Web Progresiva (PWA) de diagnóstico agrícola por Inteligencia Artificial y Panel de Control Administrativo diseñado para **Guinea Ecuatorial**, creada por **AiDA**.

## Estado y reglas vigentes (2026-12-17, última actualización)

- **Proyecto separado de Doctor Evuna / Salud Guinea:** repos, backends,
  claves y despliegues independientes. No mezclar.
- **Producción:** https://agrotec-production.vercel.app · Tienda:
  https://tranquilino1.github.io/agrotec-production/
- **Android:** Agrotec **3.3 corregida** (`versionCode 9` / 3.3.0), APK
  firmada v2+v3 instalable, 47 MB, SHA-256
  `84f7a7ca16e4227ed6199dec45f95ed0cbf5485e312ba3cb4a77b6e0f1b7d471`;
  AAB firmado para Google Play. La 3.3 anterior daba error de instalación
  (`resources.arsc` comprimido): ignorarla/borrarla de Descargas.
- **Voz:** Gemini Live por defecto en diagnóstico/tratamiento/asistente
  (PWA en producción y APK 3.2+; token efímero del servidor, modelo
  `gemini-4-live`, interrupción natural; TTS básico solo respaldo sin
  conexión, con aviso en pantalla). Iconos profesionales grises
  (play/pausa/stop/sonido/papelera) y navegación inferior centrada.
- **Historial:** eliminar diagnóstico/fotos o todo el historial
  permanentemente, con confirmación.
- **Acceso usuarios comunes: 30 días, como estaba.** Decisión de Aris
  (2026-12-17): **no bloquear al día 7**; la idea quedó descartada
  («olvídalo»). Sigue el **modo ilimitado de escaneos hasta que Aris
  decida lo contrario** (antiabuso 30/min).
- **Consumo IA:** aviso al 50/75/90 % del presupuesto combinado
  Agrotec+Doctor Evuna (monitor cada 6 h); al 50 % se avisa a Aris para
  cancelar el uso libre / pasar a suscripción. Nada se cancela solo.
- **REA (2026-12-17):** sin secretos en la APK; pendiente puerta de
  calidad de foto antes de clasificar y aligerar runtimes/ABI.
- **Venta:** suscripción mensual por Google Play; paquete Play listo.
  Pendiente: cuenta Play Console (25 USD una vez, sin oferta estudiante),
  Play Billing, privacidad en HTTPS, prueba cerrada Play, prueba real
  cámara/voz en Galaxy A14 y rotación de secretos antiguos
  Supabase/Turso (aplazada por Aris, no reabrir sin su petición).


---

## 🌟 Características Principales

1. **Instalable como PWA en Android e iOS:**
   * Sin necesidad de Google Play Store. Se instala directamente desde el navegador Chrome, Safari o Edge con un toque en "Añadir a pantalla de inicio".
   * Iconos oficiales optimizados (192x192, 512x512 y SVG vectorial).
2. **Modo Fuera de Línea (Offline) con Service Worker:**
   * En zonas selváticas o remotas de Bioko y Río Muni sin cobertura 3G/4G, el Service Worker activa la pantalla [`public/offline.html`](public/offline.html) con guías agronómicas de emergencia para Cacao, Yuca y Plátano.
3. **Visión por IA Universal (+300.000 Plantas):**
   * Motor de visión con proveedores gratuitos en cascada (Gemini, OpenRouter/Muse Ember, Groq y Cloudflare Workers AI) para diagnosticar plantas, hongos, plagas y deficiencias sin coste mientras no se agoten las cuotas gratuitas.
4. **Diseño Futurista Glassmorphism:**
   * Interfaz acrílica translúcida con acentos nacionales de Guinea Ecuatorial (Verde bosque, Azul ecuatorial, Rojo libertad y Blanco puro).
5. **Panel Administrativo Integrado:**
   * Vista de administrador para ver estadísticas de agricultores en Guinea Ecuatorial, ingresos en FCFA y generar lotes de tarjetas prepago imprimibles.

---

## 🚀 Despliegue en Vercel en 2 Minutos

### 1. Variables de Entorno (Environment Variables) en Vercel
En tu panel de Vercel (Settings > Environment Variables), añade:

* Proveedores de IA gratuitos en cascada: copia los nombres de [`.env.example`](.env.example). Como mínimo configura una clave entre `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY` o las credenciales de Cloudflare. El orden se controla con `AI_PROVIDER_ORDER`.
* `NEXT_PUBLIC_SUPABASE_URL`: URL de tu proyecto en Supabase (ej: `https://xyz.supabase.co`).
* `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Clave anónima pública de Supabase.
* `SUPABASE_SERVICE_ROLE_KEY`: Clave de servicio de administración de Supabase.

### 2. Configurar la Base de Datos en Supabase
1. Entra en tu panel de **Supabase** y ve al **SQL Editor**.
2. Copia y pega el contenido del archivo [`supabase/schema.sql`](supabase/schema.sql).
3. Haz clic en **Run**. ¡Todas las tablas, índices, códigos de prueba y funciones de canje quedarán creadas automáticamente!

### 3. Probar en Desarrollo Local
```bash
cd agronomo_pwa
npm install
npm run dev
```
Abre en tu navegador: **`http://localhost:3000`**
