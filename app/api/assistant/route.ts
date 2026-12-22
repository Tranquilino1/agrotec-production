import { NextRequest, NextResponse } from 'next/server';
import { answerWithFreeProviders } from '@/lib/ai-assistant';
import { clientIp, rateLimit, tooMany } from '@/lib/security';
import { recordUsage } from '@/lib/usage';

const PROVINCES = new Set([
  'Annobón', 'Bioko Norte', 'Bioko Sur', 'Centro Sur', 'Djibloho',
  'Kie-Ntem', 'Litoral', 'Wele-Nzas',
]);

// Best-effort per-instance throttle; the client also keeps a single request in flight.
const recentByClient = new Map<string, number[]>();

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function diagnosisContext(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const d = value as Record<string, unknown>;
  const parts = [
    ['Cultivo', cleanText(d.crop, 120)],
    ['Condición', cleanText(d.condition, 160)],
    ['Severidad', cleanText(d.severity, 60)],
    ['Órgano', cleanText(d.organ, 60)],
    ['Descripción', cleanText(d.description, 600)],
    ['Tratamiento', cleanText(d.treatment, 900)],
  ].filter(([, text]) => text);
  return parts.map(([label, text]) => `${label}: ${text}`).join('\n').slice(0, 1800);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Consulta no válida.' }, { status: 400 });
    }

    const question = cleanText((body as any).question, 800);
    if (question.length < 3) {
      return NextResponse.json({ error: 'Escribe una consulta agrícola un poco más completa.' }, { status: 400 });
    }

    const clientId = cleanText((body as any).client_id, 80) || 'android';
    const ip = clientIp(req);
    if (!(await rateLimit(`assistant:min:${ip}:${clientId}`, 30, 60))) return tooMany();
    // Unlimited mode: no daily assistant cap.
    const now = Date.now();
    const recent = (recentByClient.get(clientId) || []).filter((t) => now - t < 60_000);
    if (recent.length >= 60) {
      return NextResponse.json(
        { error: 'Has hecho muchas consultas seguidas. Espera un minuto e inténtalo de nuevo.' },
        { status: 429 },
      );
    }
    recent.push(now);
    recentByClient.set(clientId, recent);

    const provinceRaw = cleanText((body as any).province, 60);
    const province = PROVINCES.has(provinceRaw) ? provinceRaw : 'Guinea Ecuatorial';
    const historyRaw = Array.isArray((body as any).history) ? (body as any).history.slice(-6) : [];
    const history = historyRaw
      .map((item: any) => ({
        role: item?.role === 'assistant' ? 'assistant' as const : 'user' as const,
        content: cleanText(item?.content, 700),
      }))
      .filter((item: any) => item.content);

    const language = cleanText((body as any).language, 8) || 'es';
    const result = await answerWithFreeProviders({
      question,
      language,
      province,
      diagnosisContext: diagnosisContext((body as any).diagnosis),
      history,
    });

    await recordUsage('assistant');
    return NextResponse.json({
      success: true,
      answer: result.answer,
      suggested_questions: result.suggested_questions,
    });
  } catch (error) {
    console.warn('[Agrotec assistant] no disponible');
    return NextResponse.json(
      { error: 'La asistente no está disponible ahora mismo. Tu consulta se ha conservado; inténtalo de nuevo en unos minutos.' },
      { status: 503 },
    );
  }
}
