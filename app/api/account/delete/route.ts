import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';

// Borrado total de cuenta: exige sesión válida (Bearer) y usa la clave de
// servicio solo en servidor. Borra auth.users; el perfil y el historial
// caen en cascada por las claves foráneas.
export async function POST(req: NextRequest) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Sesión requerida' }, { status: 401 });
  try {
    const admin = getServiceSupabase();
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return NextResponse.json({ error: 'Sesión no válida' }, { status: 401 });
    const { error: delError } = await admin.auth.admin.deleteUser(data.user.id);
    if (delError) throw delError;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'No se pudo borrar la cuenta. Escríbenos a aidasaas2026@gmail.com' }, { status: 500 });
  }
}
