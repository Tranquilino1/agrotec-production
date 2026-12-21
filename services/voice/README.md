# Voz Agrónomo — Kokoro principal + Álvaro alternativo

Elección de Aris (2026-12-21): **Kokoro** principal en servidor propio coste
cero y **Edge Álvaro** como alternativa humanizada. Piper y la voz del
navegador quedan de respaldo.

## Arquitectura

```
App Agrotec (selector de voz, streaming por frases)
  └─ POST /api/tts  (Next.js, token solo en servidor)
       └─ VOICE_SERVER_URL  →  services/voice/server.py (VM propia)
            ├─ Kokoro-82M int8 (Apache-2.0, es: em_alex/ef_dora/em_santa)
            ├─ Edge Álvaro (solo EDGE_TTS_ENABLED=1, texto → Microsoft)
            ├─ Piper es_ES-davefx (MIT, ligero)
            └─ Caché disco por hash SHA-256, TTL 30 días, tope 500 MB
  └─ si todo falla → speechSynthesis del navegador
```

- **Streaming por frases:** el cliente divide el texto en frases, pide la
  primera, la reproduce y precarga la siguiente en paralelo. La primera
  frase suena sin esperar al texto completo.
- **Caché:** frases repetidas (saludos, avisos de seguridad) suenan al
  instante y sin coste de CPU.
- **Privacidad:** el servidor nunca registra el texto; la caché guarda solo
  audio con nombre hash. Con Álvaro el texto se envía a Microsoft: por eso
  va desactivado por defecto y el selector lo avisa.

## Puesta en marcha (VM propia / Oracle Always Free)

```bash
cd services/voice
python3 -m venv venv && ./venv/bin/pip install -r requirements.txt
mkdir -p models voices
curl -L -o models/kokoro-v1.0.int8.onnx \
  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.int8.onnx
curl -L -o models/voices-v1.0.bin \
  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
# Piper: descargar es_ES-davefx-medium.onnx (+ .json) de huggingface.co/rhasspy/piper-voices
VOICE_TOKEN=<secreto> EDGE_TTS_ENABLED=1 ./venv/bin/python server.py
```

En Vercel (Agrotec): `VOICE_SERVER_URL=https://<vm>/` y el mismo
`VOICE_TOKEN` como secretos. Sin esas variables nada se rompe: Kokoro/Piper
responden 503 y el cliente usa la voz del navegador, y **Álvaro funciona
directo desde la función Vercel** (`msedge-tts`, coste cero, sin tarjeta;
solo si el usuario lo elige en el selector, con aviso de que el texto va a
Microsoft; `EDGE_TTS_ENABLED=0` en Vercel lo apaga). No alojar Kokoro en
Vercel serverless: modelo de 89 MB int8 y arranque frío lo hacen lento.

También hay `Dockerfile` listo (modelos dentro de la imagen, usuario no
root, healthcheck): `docker build -t agrotec-voice services/voice` y
`docker run -p 8790:8790 -e VOICE_TOKEN=<secreto> -e EDGE_TTS_ENABLED=1 agrotec-voice`.
Sin Docker en esta VM: imagen no construida aquí, URLs de modelos sí
verificadas (200).

## Latencia medida (VM 1,5 CPU compartidas, 2026-12-21, endpoint real)

Frase de prueba 72 caracteres:

- Kokoro int8: 5,9 s en frío (carga incluida, audio 4,2 s), 4,4 s caliente
  (audio 3,6 s), frase corta de 19 c ≈2,2 s, **caché 0,07 s**. En esta CPU
  compartida sintetiza algo más lento que tiempo real: frases cortas +
  precarga de la siguiente + caché lo hacen usable; en VM dedicada irá mejor.
- Edge Álvaro: 2,8 s vía servidor Python, 2,0 s directo desde Next/Vercel
  (audio 5,9 s, 35 KB MP3); caché instantánea en el servidor Python.
- Piper: 1,9 s (audio 4,4 s), el más rápido en local.
- Fallback probado: Kokoro roto + Edge apagado → Piper (200); Álvaro pedido
  con Edge apagado → Kokoro (200); todo roto → 503 `fallback: browser`;
  sin token → 401.

## Bloqueo honesto: Kokoro público coste cero sin tarjeta

Hoy no hay VM propia donde alojarlo de forma duradera: Oracle Always Free
pide tarjeta de verificación, Fly/Railway piden tarjeta, y Render/Hugging
Face Spaces exigen crear cuenta (sin credenciales disponibles aquí). Esta
VM de Muse no tiene entrada pública permanente. Por eso Kokoro queda
**listo para desplegar** (servicio + Dockerfile + proxy en `/api/tts`) y
Álvaro ya suena en Vercel; en cuanto exista una VM/host, basta poner
`VOICE_SERVER_URL` + `VOICE_TOKEN` en Vercel y Kokoro pasa a principal sin
tocar código.

## Licencias

Kokoro-82M Apache-2.0 · Piper MIT · voces Piper CC según ficha ·
edge-tts es cliente no oficial del servicio de Microsoft: usar Álvaro solo
como alternativa opcional, no como dependencia comercial.
