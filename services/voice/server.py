#!/usr/bin/env python3
"""Servidor de voz Agrónomo — coste cero, alojado propio.

Motores (cadena de respaldo):
  1. Kokoro-82M (Apache-2.0) — principal, servidor propio, español.
  2. Edge Álvaro (es-ES-AlvaroNeural) — alternativa humanizada, SOLO si
     EDGE_TTS_ENABLED=1. Es un servicio de Microsoft no oficial para
     producción comercial: el texto sale a Microsoft. Desactivado por defecto.
  3. Piper (MIT) — respaldo ligero local.
El navegador (speechSynthesis) es el último respaldo en el cliente.

Privacidad: nunca se registra el texto; la caché guarda solo audio con
nombre hash SHA-256 (sin texto), con TTL y tope de tamaño.
"""
import hashlib, io, json, os, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = int(os.environ.get("VOICE_PORT", "8790"))
TOKEN = os.environ.get("VOICE_TOKEN", "")
EDGE_ENABLED = os.environ.get("EDGE_TTS_ENABLED", "0") == "1"
CACHE_DIR = Path(os.environ.get("VOICE_CACHE_DIR", Path(__file__).parent / "cache"))
CACHE_TTL = int(os.environ.get("VOICE_CACHE_TTL_DAYS", "30")) * 86400
CACHE_MAX = int(os.environ.get("VOICE_CACHE_MAX_MB", "500")) * 1024 * 1024
KOKORO_MODEL = os.environ.get("KOKORO_MODEL", "models/kokoro-v1.0.int8.onnx")
KOKORO_VOICES = os.environ.get("KOKORO_VOICES", "models/voices-v1.0.bin")
KOKORO_VOICE = os.environ.get("KOKORO_VOICE", "em_alex")  # ef_dora | em_santa
PIPER_VOICE = os.environ.get("PIPER_VOICE", "voices/es_ES-davefx-medium.onnx")
EDGE_VOICE = os.environ.get("EDGE_VOICE", "es-ES-AlvaroNeural")
MAX_CHARS = 600
CACHE_DIR.mkdir(parents=True, exist_ok=True)

_lock = threading.Lock()
_engines = {}
_hits = {}


def log(msg):  # sin texto del usuario, nunca
    print(f"[voice] {msg}", flush=True)


def get_kokoro():
    if "kokoro" not in _engines:
        import espeakng_loader
        os.environ.setdefault("PHONEMIZER_ESPEAK_LIBRARY", espeakng_loader.get_library_path())
        os.environ.setdefault("ESPEAK_DATA_PATH", espeakng_loader.get_data_path())
        from kokoro_onnx import Kokoro
        _engines["kokoro"] = Kokoro(KOKORO_MODEL, KOKORO_VOICES)
    return _engines["kokoro"]


def get_piper():
    if "piper" not in _engines:
        try:
            from piper_tts import PiperVoice  # piper-tts >= 1.3
        except ImportError:
            from piper.voice import PiperVoice
        _engines["piper"] = PiperVoice.load(PIPER_VOICE)
    return _engines["piper"]


def synth_kokoro(text, rate):
    import soundfile as sf
    samples, sr = get_kokoro().create(text, voice=KOKORO_VOICE, speed=rate, lang="es")
    buf = io.BytesIO(); sf.write(buf, samples, sr, format="WAV", subtype="PCM_16")
    return buf.getvalue(), "audio/wav", "wav"


def synth_piper(text, rate):
    import wave
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        get_piper().synthesize_wav(text, wf)
    return buf.getvalue(), "audio/wav", "wav"


def synth_edge(text, rate):
    import asyncio, edge_tts
    pct = int(round((rate - 1) * 100))
    async def run():
        out = b""
        async for chunk in edge_tts.Communicate(text, EDGE_VOICE, rate=f"{pct:+d}%").stream():
            if chunk["type"] == "audio":
                out += chunk["data"]
        return out
    return asyncio.run(run()), "audio/mpeg", "mp3"


SYNTH = {"kokoro": synth_kokoro, "alvaro": synth_edge, "piper": synth_piper}
CHAIN = ["kokoro", "alvaro", "piper"]


def cache_key(engine, text, rate):
    return hashlib.sha256(f"{engine}|{rate:.2f}|{text}".encode()).hexdigest()


def cache_get(key):
    for ext, mime in (("wav", "audio/wav"), ("mp3", "audio/mpeg")):
        p = CACHE_DIR / f"{key}.{ext}"
        if p.exists():
            if time.time() - p.stat().st_mtime > CACHE_TTL:
                p.unlink(missing_ok=True); return None
            p.touch()
            return p.read_bytes(), mime
    return None


def cache_put(key, data, ext):
    (CACHE_DIR / f"{key}.{ext}").write_bytes(data)
    files = sorted(CACHE_DIR.glob("*.*"), key=lambda p: p.stat().st_mtime)
    total = sum(p.stat().st_size for p in files)
    for p in files:  # LRU por mtime
        if total <= CACHE_MAX:
            break
        total -= p.stat().st_size; p.unlink(missing_ok=True)


def synthesize(text, voice, rate):
    """Devuelve (audio, mime, motor_usado, cache_hit). Cadena de respaldo."""
    order = [voice] + [e for e in CHAIN if e != voice]
    last_err = None
    for engine in order:
        if engine == "alvaro" and not EDGE_ENABLED:
            continue
        key = cache_key(engine, text, rate)
        hit = cache_get(key)
        if hit:
            return hit[0], hit[1], engine, True
        try:
            with _lock:  # kokoro/piper no son thread-safe
                data, mime, ext = SYNTH[engine](text, rate)
            if not data:
                raise RuntimeError("audio vacío")
            cache_put(key, data, ext)
            return data, mime, engine, False
        except Exception as e:  # noqa: BLE001 — respaldo al siguiente motor
            last_err = e
            log(f"motor {engine} falló ({type(e).__name__}), probando respaldo")
    raise RuntimeError(f"sin motor de voz disponible: {last_err}")


class Handler(BaseHTTPRequestHandler):
    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers(); self.wfile.write(body)

    def _auth(self):
        return not TOKEN or self.headers.get("Authorization") == f"Bearer {TOKEN}"

    def do_GET(self):
        if self.path == "/health":
            self._json(200, {"ok": True, "engines": {
                "kokoro": Path(KOKORO_MODEL).exists(),
                "alvaro": EDGE_ENABLED,
                "piper": Path(PIPER_VOICE).exists()},
                "cache_files": len(list(CACHE_DIR.glob("*.*")))})
        elif self.path == "/voices":
            self._json(200, {"voices": [
                {"id": "kokoro", "label": "Kokoro · servidor propio", "available": True},
                {"id": "alvaro", "label": "Álvaro · Microsoft Edge", "available": EDGE_ENABLED},
                {"id": "piper", "label": "Piper · ligero local", "available": True},
                {"id": "browser", "label": "Voz del navegador", "available": True}]})
        else:
            self._json(404, {"error": "no encontrado"})

    def do_POST(self):
        if self.path != "/tts":
            return self._json(404, {"error": "no encontrado"})
        if not self._auth():
            return self._json(401, {"error": "no autorizado"})
        now = time.time()
        ip = self.client_address[0]
        _hits[ip] = [t for t in _hits.get(ip, []) if now - t < 60]
        if len(_hits[ip]) >= 60:
            return self._json(429, {"error": "demasiadas peticiones"})
        _hits[ip].append(now)
        try:
            payload = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            text = " ".join(str(payload.get("text", "")).split())[:MAX_CHARS]
            voice = payload.get("voice", "kokoro")
            rate = min(1.3, max(0.8, float(payload.get("rate", 1.0))))
            if not text or voice not in ("kokoro", "alvaro", "piper"):
                return self._json(400, {"error": "texto o voz no válidos"})
            t0 = time.time()
            data, mime, engine, hit = synthesize(text, voice, rate)
            ms = int((time.time() - t0) * 1000)
            log(f"{engine} {'HIT' if hit else 'MISS'} {len(text)} chars {ms}ms")
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("X-Voice-Engine", engine)
            self.send_header("X-Cache", "HIT" if hit else "MISS")
            self.send_header("Cache-Control", "private, max-age=86400")
            self.end_headers(); self.wfile.write(data)
        except Exception as e:  # noqa: BLE001
            log(f"error tts: {type(e).__name__}")
            self._json(503, {"error": "voz no disponible", "fallback": "browser"})

    def log_message(self, *args):  # sin logs de acceso con rutas/texto
        pass


if __name__ == "__main__":
    log(f"escuchando :{PORT} kokoro={KOKORO_VOICE} edge={'sí' if EDGE_ENABLED else 'no'}")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
