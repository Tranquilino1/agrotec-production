import { NextRequest, NextResponse } from 'next/server';
import { executeTurso } from '@/lib/turso';
import { requireAdmin } from '@/lib/security';

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const [usersRes, diagRes, alertsRes, codesRes] = await Promise.all([
      executeTurso('SELECT COUNT(*) as count FROM profiles;'),
      executeTurso('SELECT COUNT(*) as count FROM plant_diagnoses;'),
      executeTurso('SELECT id, disease_name, crop, province, alert_level, description, created_at FROM outbreak_alerts ORDER BY created_at DESC LIMIT 10;'),
      executeTurso('SELECT code, duration_days, price_fcfa, batch_name, is_redeemed, redeemed_by_phone, created_at FROM activation_codes ORDER BY created_at DESC LIMIT 50;'),
    ]);
    const codes = codesRes.rows || [];
    const redeemed = codes.filter((c: any) => c.is_redeemed === 1 || c.is_redeemed === '1').length;
    return NextResponse.json({
      success: true,
      stats: {
        total_farmers: usersRes.rows[0]?.count || 0,
        total_diagnoses: diagRes.rows[0]?.count || 0,
        active_alerts: (alertsRes.rows || []).length,
        available_vouchers: codes.length - redeemed,
        redeemed_vouchers: redeemed,
      },
      recent_alerts: alertsRes.rows || [],
      recent_codes: codes,
    });
  } catch {
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
