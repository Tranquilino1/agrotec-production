import { NextRequest, NextResponse } from 'next/server';
import { clientIp, rateLimit, tooMany } from '@/lib/security';
import {
  FICHAS_SALUD,
  SALUD_DISCLAIMER,
  SALUD_RULES_VERSION,
  evaluarSalud,
  normalizarTexto,
} from '@/lib/salud';

/**
 * Salud GE — orientación sanitaria determinista (sin diagnóstico ni prescripción).
 *
 * POST /api/salud
 * {
 *   "sintomas": ["fiebre", "escalofríos"]   // o "texto": "tengo fiebre desde ayer"
 *   "edad_anos": 4, "edad_meses": 48,        // opcionales
 *   "embarazo": false,                       // opcional
 *   "temperatura_c": 38.6,                   // opcional
 *   "presion_sistolica": 150, "presion_diastolica": 95,
 *   "duracion_dias": 2,
 *   "client_id": "android"
 * }
 *
 * GET /api/salud            -> catálogo de fichas
 * GET /api/salud?ficha=paludismo -> una ficha
 *
 * Rate limit: 30 peticiones/minuto por IP + client_id (lib/security, Turso
 * con respaldo en memoria), igual que /api/assistant.
 */

const PROVINCES = new Set([
  'Annobón', 'Bioko Norte', 'Bioko Sur', 'Centro Sur', 'Djibloho',
  'Kie-Ntem', 'Litoral', 'Wele-Nzas',
]);

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function num(value: unknown, min: number, max: number): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.replace(',', '.')) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

export async function GET(req: NextRequest) {
  const ip = clientIp(req);
  if (!(await rateLimit(`salud:get:${ip}`, 60, 60))) return tooMany();

  const fichaId = cleanText(req.nextUrl.searchParams.get('ficha'), 60);
  if (fichaId) {
    const ficha = FICHAS_SALUD.find((f) => f.id === fichaId);
    if (!ficha) {
      return NextResponse.json(
        { error: 'Ficha no encontrada.', fichas_disponibles: FICHAS_SALUD.map((f) => f.id) },
        { status: 404 },
      );
    }
    return NextResponse.json({ success: true, ficha, disclaimer: SALUD_DISCLAIMER, version_reglas: SALUD_RULES_VERSION });
  }

  return NextResponse.json({
    success: true,
    servicio: 'Salud GE — orientación sobre signos de alarma (sin diagnóstico ni prescripción)',
    uso: 'POST /api/salud con { sintomas: [...], edad_anos?, embarazo?, temperatura_c?, presion_sistolica?, presion_diastolica?, duracion_dias? }',
    fichas: FICHAS_SALUD,
    disclaimer: SALUD_DISCLAIMER,
    version_reglas: SALUD_RULES_VERSION,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Consulta no válida: envía un objeto JSON.' }, { status: 400 });
    }
    const b = body as Record<string, unknown>;

    const sintomas = Array.isArray(b.sintomas)
      ? b.sintomas.slice(0, 20).map((s) => cleanText(s, 120)).filter(Boolean)
      : [];
    const textoLibre = cleanText(b.texto ?? b.descripcion ?? b.consulta, 1000);
    const texto = [sintomas.join(', '), textoLibre].filter(Boolean).join('. ');

    const edadAnos = num(b.edad_anos ?? b.edad, 0, 120);
    let edadMeses = num(b.edad_meses, 0, 1440);
    if (edadMeses === null && edadAnos !== null) edadMeses = Math.round(edadAnos * 12);

    const temperaturaC = num(b.temperatura_c ?? b.temperatura, 30, 45);
    const sistolica = num(b.presion_sistolica ?? b.sistolica, 50, 300);
    const diastolica = num(b.presion_diastolica ?? b.diastolica, 30, 200);
    const duracionDias = num(b.duracion_dias, 0, 3650);

    const hayDatos = Boolean(texto) || temperaturaC !== null || sistolica !== null || diastolica !== null;
    if (!hayDatos) {
      return NextResponse.json(
        {
          error:
            'Describe los síntomas (campo "sintomas" o "texto") o aporta temperatura_c / presión arterial. ' +
            'Ejemplo: { "sintomas": ["fiebre", "escalofríos"], "edad_anos": 4, "temperatura_c": 38.6 }',
        },
        { status: 400 },
      );
    }

    const clientId = cleanText(b.client_id, 80) || 'anon';
    const ip = clientIp(req);
    if (!(await rateLimit(`salud:min:${ip}:${clientId}`, 30, 60))) return tooMany();

    const embarazo =
      b.embarazo === true || /\bembaraz/.test(normalizarTexto(texto));
    const provinciaRaw = cleanText(b.provincia, 60);
    const provincia = PROVINCES.has(provinciaRaw) ? provinciaRaw : 'Guinea Ecuatorial';

    const resultado = evaluarSalud({
      texto,
      edadAnos,
      edadMeses,
      embarazo,
      temperaturaC,
      sistolica,
      diastolica,
      duracionDias,
    });

    return NextResponse.json({ success: true, provincia, ...resultado });
  } catch (error) {
    console.warn('[Salud GE] error interno');
    return NextResponse.json(
      {
        error:
          'El servicio de orientación no está disponible ahora mismo. ' +
          'Si hay signos de alarma, acude de inmediato al centro de salud u hospital más cercano.',
      },
      { status: 503 },
    );
  }
}
