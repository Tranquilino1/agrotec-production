# Servidor de voz Agrónomo — Kokoro principal + Álvaro alternativo + Piper.
# Uso: docker build -t agrotec-voice services/voice
#      docker run -p 8790:8790 -e VOICE_TOKEN=<secreto> -e EDGE_TTS_ENABLED=1 agrotec-voice
FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Modelos (Kokoro int8 89 MB + voces 27 MB + Piper 61 MB) en la imagen:
# arranque sin descargas y sin tarjeta en cualquier VM/host de contenedores.
RUN mkdir -p models voices cache && python - <<'PY'
import urllib.request
files = {
    "models/kokoro-v1.0.int8.onnx":
        "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.int8.onnx",
    "models/voices-v1.0.bin":
        "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin",
    "voices/es_ES-davefx-medium.onnx":
        "https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_ES/davefx/medium/es_ES-davefx-medium.onnx",
    "voices/es_ES-davefx-medium.onnx.json":
        "https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_ES/davefx/medium/es_ES-davefx-medium.onnx.json",
}
for dest, url in files.items():
    urllib.request.urlretrieve(url, dest)
    print(dest, "ok")
PY

COPY server.py .
RUN useradd -m voice && chown -R voice /app
USER voice

ENV VOICE_PORT=8790 EDGE_TTS_ENABLED=0
EXPOSE 8790
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8790/health', timeout=4)"
CMD ["python", "server.py"]
