import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { executeTurso, batchTurso } from '@/lib/turso';
import { requireAdmin } from '@/lib/security';

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const result = await executeTurso(
      'SELECT code, duration_days, price_fcfa, batch_name, is_redeemed, redeemed_by_phone, created_at FROM activation_codes ORDER BY created_at DESC LIMIT 100;',
    );
    return NextResponse.json({ success: true, codes: result.rows });
  } catch {
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const body = await req.json().catch(() => ({}));
    const count = Math.min(500, Math.max(1, Math.floor(Number(body.count) || 10)));
    const durationDays = [7, 30, 90, 365].includes(Number(body.duration_days)) ? Number(body.duration_days) : 30;
    const price = Math.min(1_000_000, Math.max(0, Math.floor(Number(body.price_fcfa) || 2000)));
    const batch = typeof body.batch_name === 'string' ? body.batch_name.slice(0, 80) : 'Lote-Malabo-Bata';
    const statements: { sql: string; args: any[] }[] = [];
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      // CSPRNG suffix: 8 chars from a 32-symbol alphabet (~40 bits).
      const suffix = Array.from(randomBytes(8)).map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
      const code = `GE-${durationDays}D-${suffix}`;
      codes.push(code);
      statements.push({
        sql: 'INSERT INTO activation_codes (id, code, duration_days, price_fcfa, batch_name, is_redeemed) VALUES (?, ?, ?, ?, ?, 0);',
        args: [crypto.randomUUID(), code, durationDays, price, batch],
      });
    }
    await batchTurso(statements);
    return NextResponse.json({ success: true, message: `${count} códigos creados`, codes });
  } catch {
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
