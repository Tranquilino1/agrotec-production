import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/security';
import { usageSummary } from '@/lib/usage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/admin/usage?month=YYYY-MM — Bearer ADMIN_TOKEN. */
export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const month =
    req.nextUrl.searchParams.get('month') || new Date().toISOString().slice(0, 7);
  try {
    return NextResponse.json(await usageSummary(month), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
