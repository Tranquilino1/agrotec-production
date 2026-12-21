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
`VOICE_TOKEN` como secretos. Sin esas variables la app usa la voz del
navegador y nada se rompe. No alojar Kokoro en Vercel serverless: modelo de
89 MB int8 y arranque frío lo hacen lento.

## Latencia medida (VM 1,5 CPU compartidas, 2026-12-21)

- Kokoro int8: carga 1,2 s; síntesis ≈0,8× tiempo real (frase de 6 s en
  ~5 s en frío compartido; residente y por frases, la primera frase corta
  llega en 1–3 s; con caché, instantánea).
- Edge Álvaro: ~2,6 s con red para el texto completo de prueba.
- Piper: 3,7–4,9 s carga+síntesis en frío; residente <1–2 s/frase.

En una VM dedicada (Oracle Always Free ARM) Kokoro rinde mejor que en esta
máquina compartida. Aun así el diseño asume frases cortas + caché.

## Licencias

Kokoro-82M Apache-2.0 · Piper MIT · voces Piper CC según ficha ·
edge-tts es cliente no oficial del servicio de Microsoft: usar Álvaro solo
como alternativa opcional, no como dependencia comercial.
