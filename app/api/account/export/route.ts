import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Exportación de datos del usuario autenticado (perfil + historial),
// leída con su propio token: RLS garantiza que solo ve lo suyo.
export async function GET(req: NextRequest) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return NextResponse.json({ error: 'Sesión requerida' }, { status: 401 });
  const sb = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: userData, error } = await sb.auth.getUser(token);
  if (error || !userData.user) return NextResponse.json({ error: 'Sesión no válida' }, { status: 401 });
  const [{ data: profile }, { data: history }] = await Promise.all([
    sb.from('profiles').select('*').eq('id', userData.user.id).maybeSingle(),
    sb.from('user_history').select('client_id,entry,created_at,updated_at').order('created_at', { ascending: false }),
  ]);
  return NextResponse.json(
    { exported_at: new Date().toISOString(), account: { id: userData.user.id, email: userData.user.email }, profile, history: history || [] },
    { headers: { 'Content-Disposition': 'attachment; filename="agrotec-mis-datos.json"' } },
  );
}
