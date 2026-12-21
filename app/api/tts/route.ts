import { NextRequest, NextResponse } from 'next/server';

// Voz Agrónomo: Kokoro (servidor propio) principal, Edge Álvaro alternativo,
// Piper respaldo — la cadena vive en services/voice/server.py.
// Sin VOICE_SERVER_URL se responde 503 y el cliente usa la voz del navegador.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VOICES = new Set(['kokoro', 'alvaro', 'piper']);

export async function POST(req: NextRequest) {
  const base = process.env.VOICE_SERVER_URL;
  if (!base) {
    return NextResponse.json({ error: 'voz no configurada', fallback: 'browser' }, { status: 503 });
  }
  let body: { text?: unknown; voice?: unknown; rate?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'petición no válida' }, { status: 400 });
  }
  const text = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim().slice(0, 600) : '';
  const voice = typeof body.voice === 'string' && VOICES.has(body.voice) ? body.voice : 'kokoro';
  const rate = Math.min(1.3, Math.max(0.8, Number(body.rate) || 1));
  if (!text) return NextResponse.json({ error: 'texto vacío' }, { status: 400 });

  try {
    const upstream = await fetch(`${base.replace(/\/$/, '')}/tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.VOICE_TOKEN ? { Authorization: `Bearer ${process.env.VOICE_TOKEN}` } : {}),
      },
      body: JSON.stringify({ text, voice, rate }),
      signal: AbortSignal.timeout(45000),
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
