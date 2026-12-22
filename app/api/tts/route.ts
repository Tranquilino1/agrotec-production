import { NextRequest, NextResponse } from 'next/server';
import { translateForVoice } from '@/lib/ai-assistant';

// Voz Agrónomo: Kokoro (servidor propio) principal, Edge Álvaro alternativo,
// Piper respaldo — la cadena vive en services/voice/server.py.
// Sin VOICE_SERVER_URL (aún sin VM propia coste cero):
//   - voice=alvaro  → Álvaro directo desde esta función Vercel (coste cero,
//     sin tarjeta). Solo cuando el usuario lo elige en el selector: el texto
//     se envía a Microsoft y la UI lo avisa. EDGE_TTS_ENABLED=0 lo apaga.
//   - kokoro/piper  → 503 y el cliente usa la voz del navegador. Kokoro
//     nunca cae en silencio a Microsoft.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const VOICES = new Set(['kokoro', 'alvaro', 'piper']);

// Límite simple por IP (instancia serverless): frena abuso del endpoint
// público; el límite serio vive en services/voice/server.py.
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 30;
}

// Voz principal y de respaldo por idioma: si una falla (p. ej. la rusa),
// se prueba la segunda del MISMO idioma, nunca otra lengua.
const EDGE_VOICES: Record<string, string[]> = {
  es: ['es-ES-AlvaroNeural', 'es-ES-ElviraNeural'],
  fr: ['fr-FR-HenriNeural', 'fr-FR-DeniseNeural'],
  en: ['en-GB-RyanNeural', 'en-GB-SoniaNeural'],
  pt: ['pt-PT-DuarteNeural', 'pt-PT-RaquelNeural'],
  de: ['de-DE-ConradNeural', 'de-DE-KatjaNeural'],
  ru: ['ru-RU-SvetlanaNeural', 'ru-RU-DmitryNeural'],
  zh: ['zh-CN-YunxiNeural', 'zh-CN-XiaoxiaoNeural'],
};
async function synthVoice(text: string, rate: number, voiceName: string): Promise<Buffer> {
  const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const pct = Math.round((rate - 1) * 100);
  const { audioStream } = tts.toStream(text, {
    rate: `${pct >= 0 ? '+' : ''}${pct}%`,
  });
  const chunks: Buffer[] = [];
  const collect = (async () => {
    for await (const chunk of audioStream) chunks.push(chunk as Buffer);
  })();
  await Promise.race([
    collect,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 30_000)),
  ]);
  const audio = Buffer.concat(chunks);
  if (!audio.length) throw new Error('audio vacío');
  return audio;
}
async function synthAlvaro(text: string, rate: number, lang = 'es'): Promise<Buffer> {
  const voices = EDGE_VOICES[lang] || EDGE_VOICES.es;
  let lastError: unknown = null;
  for (const v of voices) {
    try { return await synthVoice(text, rate, v); } catch (e) { lastError = e; }
  }
  throw lastError instanceof Error ? lastError : new Error('voz no disponible');
}

export async function POST(req: NextRequest) {
  let body: { text?: unknown; voice?: unknown; rate?: unknown; lang?: unknown; translate?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'petición no válida' }, { status: 400 });
  }
  let text = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim().slice(0, 600) : '';
  const voice = typeof body.voice === 'string' && VOICES.has(body.voice) ? body.voice : 'kokoro';
  const rate = Math.min(1.3, Math.max(0.8, Number(body.rate) || 1));
  const lang = typeof body.lang === 'string' && EDGE_VOICES[body.lang.slice(0, 2)] ? body.lang.slice(0, 2) : 'es';
  if (!text) return NextResponse.json({ error: 'texto vacío' }, { status: 400 });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (rateLimited(ip)) {
    return NextResponse.json({ error: 'demasiadas peticiones', fallback: 'browser' }, { status: 429 });
  }

  const base = process.env.VOICE_SERVER_URL;
  if (base) {
    try {
      const upstream = await fetch(`${base.replace(/\/$/, '')}/tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.VOICE_TOKEN ? { Authorization: `Bearer ${process.env.VOICE_TOKEN}` } : {}),
        },
        body: JSON.stringify({ text, voice, rate }),
        signal: AbortSignal.timeout(45_000),
      });
      if (!upstream.ok || !upstream.body) {
        return NextResponse.json({ error: 'voz no disponible', fallback: 'browser' }, { status: 503 });
      }
      return new NextResponse(upstream.body, {
        headers: {
          'Content-Type': upstream.headers.get('Content-Type') || 'audio/wav',
          'X-Voice-Engine': upstream.headers.get('X-Voice-Engine') || voice,
          'X-Cache': upstream.headers.get('X-Cache') || 'MISS',
          'Cache-Control': 'private, max-age=86400',
        },
      });
    } catch {
      return NextResponse.json({ error: 'voz no disponible', fallback: 'browser' }, { status: 503 });
    }
  }

  if (voice === 'alvaro' && process.env.EDGE_TTS_ENABLED !== '0') {
    try {
      // Contenido en español (diagnóstico/fichas/legal/noticias): se traduce
      // antes de leer, para que la voz hable el idioma elegido de verdad.
      if (body.translate === true && lang !== 'es') text = await translateForVoice(text, lang);
      const audio = await synthAlvaro(text, rate, lang);
      return new NextResponse(new Uint8Array(audio), {
        headers: {
          'Content-Type': 'audio/mpeg',
          'X-Voice-Engine': 'alvaro',
          'X-Voice-Lang': lang,
          'X-Cache': 'MISS',
          'Cache-Control': 'private, max-age=86400',
        },
      });
    } catch (e) {
      console.error('[tts] alvaro falló:', e instanceof Error ? e.message : 'error');
      return NextResponse.json({ error: 'voz no disponible', fallback: 'browser' }, { status: 503 });
    }
  }

  return NextResponse.json({ error: 'voz no configurada', fallback: 'browser' }, { status: 503 });
}
