import { createHash, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { executeTurso } from '@/lib/turso';

export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || req.headers.get('x-real-ip') || 'unknown';
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a); const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Returns an error response, or null when the request is an authorized admin. */
export function requireAdmin(req: NextRequest): NextResponse | null {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected || expected.length < 32) {
    return NextResponse.json({ error: 'Administración no configurada' }, { status: 503 });
  }
  const auth = req.headers.get('authorization') || '';
  const provided = auth.startsWith('Bearer ') ? auth.slice(7) : req.headers.get('x-admin-token') || '';
  if (!provided || !safeEqual(provided, expected)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  return null;
}

const memory = new Map<string, { count: number; start: number }>();
let tableReady = false;

/**
 * Distributed fixed-window rate limit backed by Turso, with an in-memory
 * fallback only when the database is not configured/reachable.
 * Returns true when the request is allowed.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const hashed = createHash('sha256').update(key).digest('hex');
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSeconds);
  try {
    if (!tableReady) {
      await executeTurso('CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start INTEGER NOT NULL);');
      tableReady = true;
    }
    const res = await executeTurso(
      `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN window_start < ? THEN 1 ELSE count + 1 END,
         window_start = CASE WHEN window_start < ? THEN ? ELSE window_start END
       RETURNING count;`,
      [hashed, windowStart, windowStart, windowStart, windowStart],
    );
    const count = Number(res.rows[0]?.count ?? limit + 1);
    return count <= limit;
  } catch {
    const entry = memory.get(hashed);
    if (!entry || entry.start !== windowStart) { memory.set(hashed, { count: 1, start: windowStart }); return true; }
    entry.count += 1;
    return entry.count <= limit;
  }
}

export function tooMany(): NextResponse {
  return NextResponse.json(
    { error: 'Demasiadas solicitudes. Espera un poco e inténtalo de nuevo.' },
    { status: 429, headers: { 'Retry-After': '60' } },
  );
}

const SEVERITIES = new Set(['low', 'moderate', 'critical']);
function text(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/** Validates/sanitizes AI output before it can reach a farmer. Null = reject. */
export function sanitizeDiagnosis(raw: any): any | null {
  if (!raw || typeof raw !== 'object') return null;
  const crop = text(raw.crop_detected, 120);
  const condition = text(raw.condition_detected, 160);
  const description = text(raw.description, 1500);
  const confidence = Number(raw.confidence);
  if (!crop || !condition || !description || !Number.isFinite(confidence)) return null;
  const conf = Math.min(0.98, Math.max(0, confidence));
  const severity = SEVERITIES.has(raw.severity_level) ? raw.severity_level : 'moderate';
  const healthy = raw.is_healthy === true;
  const treatments = raw.treatments && typeof raw.treatments === 'object' ? { ...raw.treatments } : {};
  // No chemical dosage on healthy plants or low-confidence diagnoses.
  if (healthy || conf < 0.6) {
    treatments.chemical_commercial = {
      active_ingredient: 'No aplicar producto químico con este nivel de certeza',
      dosage_backpack_15L: 'Confirmar primero con un técnico agrícola o una foto más clara',
      coverage_estimate: '', cost_estimate_fcfa: 0,
    };
    treatments.chemical = 'No aplicar producto químico sin confirmación técnica.';
  }
  return {
    ...raw,
    crop_detected: crop,
    condition_detected: condition,
    description,
    is_healthy: healthy,
    severity_level: healthy ? 'low' : severity,
    severity_percentage: Math.min(100, Math.max(0, Number(raw.severity_percentage) || 0)),
    confidence: conf,
    symptoms: Array.isArray(raw.symptoms) ? raw.symptoms.slice(0, 8).map((s: unknown) => text(s, 240)).filter(Boolean) : [],
    treatments,
    safety_notice: 'Diagnóstico orientativo por IA. Confirma dosis y producto con la etiqueta oficial y un técnico agrícola antes de aplicar.',
  };
}
