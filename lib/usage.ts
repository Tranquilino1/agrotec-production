/**
 * Contador de consumo IA — Agrotec.
 * Unidades ponderadas para el monitor combinado (Agrotec + Doctor Evuna):
 * avisar a Aris al 50% del presupuesto mensual gratuito.
 * Persistencia: tabla Turso api_usage_events (misma BD del proyecto).
 * Sin datos personales: solo app, tipo de evento y unidades.
 */
import { executeTurso } from '@/lib/turso';

export const USAGE_WEIGHTS: Record<string, number> = {
  diagnose: 1,
  assistant: 0.4,
  'voz-live': 3,
};

let tableReady = false;
async function ensureTable() {
  if (tableReady) return;
  await executeTurso(
    'CREATE TABLE IF NOT EXISTS api_usage_events (id INTEGER PRIMARY KEY AUTOINCREMENT, app TEXT, kind TEXT, units REAL, created_at TEXT)',
  );
  tableReady = true;
}

export async function recordUsage(kind: string) {
  try {
    await ensureTable();
    await executeTurso(
      'INSERT INTO api_usage_events (app, kind, units, created_at) VALUES (?, ?, ?, ?)',
      ['agrotec', kind, USAGE_WEIGHTS[kind] ?? 1, new Date().toISOString()],
    );
  } catch {
    /* nunca bloquear al usuario por el contador */
  }
}

export async function usageSummary(month: string) {
  await ensureTable();
  const res = await executeTurso(
    "SELECT kind, COUNT(*) AS events, COALESCE(SUM(units),0) AS units FROM api_usage_events WHERE app='agrotec' AND substr(created_at,1,7)=? GROUP BY kind",
    [month],
  );
  const byKind: Record<string, { events: number; units: number }> = {};
  let units = 0;
  for (const r of res.rows || []) {
    const kind = String(r.kind);
    const u = Number(r.units || 0);
    byKind[kind] = { events: Number(r.events || 0), units: u };
    units += u;
  }
  // Diagnósticos del mes anteriores al contador también consumieron cuota.
  let diagnosesMonth = 0;
  try {
    const d = await executeTurso(
      'SELECT COUNT(*) AS count FROM plant_diagnoses WHERE substr(created_at,1,7)=?',
      [month],
    );
    diagnosesMonth = Number(d.rows?.[0]?.count || 0);
  } catch {}
  return {
    app: 'agrotec',
    month,
    units,
    byKind,
    diagnoses_month: diagnosesMonth,
    source: 'turso',
  };
}
