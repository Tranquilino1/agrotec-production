import { NextRequest, NextResponse } from 'next/server';
import { translateForVoice } from '@/lib/ai-assistant';

// Traduce contenido (diagnóstico, fichas, detalles) al idioma elegido en
// la app para mostrarlo y leerlo en ese idioma, nunca en español.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as any;
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 1200) : '';
  const lang = typeof body?.lang === 'string' ? body.lang.slice(0, 2) : 'es';
  if (!text) return NextResponse.json({ error: 'texto vacío' }, { status: 400 });
  if (lang === 'es') return NextResponse.json({ text, lang });
  try {
    const translated = await translateForVoice(text, lang);
    return NextResponse.json({ text: translated, lang });
  } catch {
    return NextResponse.json({ error: 'traducción no disponible' }, { status: 503 });
  }
}
