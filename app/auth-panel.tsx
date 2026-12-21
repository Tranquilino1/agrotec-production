'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CloudUpload, Download, LogOut, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { authConfigured, getBrowserSupabase } from '@/lib/supabase-browser';

const PROVINCES = ['Annobón', 'Bioko Norte', 'Bioko Sur', 'Centro Sur', 'Djibloho', 'Kie-Ntem', 'Litoral', 'Wele-Nzas'];
const CROPS = ['Cacao', 'Café', 'Plátano', 'Yuca', 'Malanga', 'Ñame', 'Piña', 'Papaya', 'Maíz', 'Palma', 'Hortalizas'];

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
    </svg>
  );
}

type Props = {
  province: string;
  history: any[];
  onProvince: (p: string) => void;
  onHistoryMerged: (h: any[]) => void;
  notify: (m: string) => void;
};

export default function AuthPanel({ province, history, onProvince, onHistoryMerged, notify }: Props) {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'ok' | 'error'>('idle');
  const syncedRef = useRef<string>('');
  const configured = authConfigured();

  const syncHistory = useCallback(async (uid: string, local: any[]) => {
    const sb = getBrowserSupabase(); if (!sb) return;
    setSyncState('syncing');
    try {
      const rows = local.filter((e) => e && e.id).map((e) => {
        const { thumb, ...rest } = e; // la miniatura se queda en el móvil: ahorra datos
        return { user_id: uid, client_id: String(e.id), entry: rest, updated_at: new Date().toISOString() };
      });
      if (rows.length) {
        const { error } = await sb.from('user_history').upsert(rows, { onConflict: 'user_id,client_id' });
        if (error) throw error;
      }
      const { data, error } = await sb.from('user_history').select('entry').order('created_at', { ascending: false }).limit(30);
      if (error) throw error;
      const remote = (data || []).map((r: any) => r.entry);
      const byId = new Map<string, any>();
      [...remote, ...local].forEach((e) => { if (e && e.id && !byId.has(String(e.id))) byId.set(String(e.id), e); });
      const merged = Array.from(byId.values()).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 30);
      onHistoryMerged(merged);
      setSyncState('ok');
    } catch { setSyncState('error'); }
  }, [onHistoryMerged]);

  useEffect(() => {
    const sb = getBrowserSupabase(); if (!sb) return;
    let alive = true;
    const load = async (u: any) => {
      if (!alive) return;
      setUser(u);
      if (!u) { setProfile(null); return; }
      const { data } = await sb.from('profiles').select('*').eq('id', u.id).maybeSingle();
      if (!alive) return;
      const p = data || { id: u.id, email: u.email, full_name: u.user_metadata?.full_name || u.user_metadata?.name, avatar_url: u.user_metadata?.avatar_url, province, crops: [] };
      setProfile(p);
      if (p.province && p.province !== province) onProvince(p.province);
      const key = u.id + ':' + history.length;
      if (syncedRef.current !== key) { syncedRef.current = key; syncHistory(u.id, history); }
    };
    sb.auth.getSession().then(({ data }) => load(data.session?.user || null));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => load(session?.user || null));
    return () => { alive = false; sub.subscription.unsubscribe(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nuevas entradas del historial se suben solas si hay sesión
  useEffect(() => {
    if (!user) return;
    const key = user.id + ':' + history.length + ':' + (history[0]?.id || '');
    if (syncedRef.current === key) return;
    const t = setTimeout(() => { syncedRef.current = key; syncHistory(user.id, history); }, 1200);
    return () => clearTimeout(t);
  }, [history, user, syncHistory]);

  const signIn = async () => {
    const sb = getBrowserSupabase();
    if (!sb) { notify('La cuenta Google se activa al completar la configuración del servidor.'); return; }
    setBusy(true);
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: 'select_account' } },
    });
    if (error) { setBusy(false); notify('No se pudo abrir Google. Inténtalo de nuevo.'); }
  };

  const saveProfile = async (patch: any) => {
    const sb = getBrowserSupabase(); if (!sb || !user) return;
    const next = { ...profile, ...patch };
    setProfile(next);
    const { error } = await sb.from('profiles').upsert({
      id: user.id, email: user.email, full_name: next.full_name || null,
      avatar_url: next.avatar_url || null, province: next.province || province,
      crops: next.crops || [], updated_at: new Date().toISOString(),
    });
    if (error) notify('No se pudo guardar el perfil. Revisa tu conexión.');
    else notify('Perfil guardado en tu cuenta.');
  };

  const exportData = async () => {
    const sb = getBrowserSupabase(); if (!sb) return;
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token; if (!token) return;
    const res = await fetch('/api/account/export', { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { notify('No se pudo exportar. Inténtalo de nuevo.'); return; }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'agrotec-mis-datos.json'; a.click();
    URL.revokeObjectURL(a.href);
  };

  const deleteAccount = async () => {
    if (!window.confirm('¿Borrar tu cuenta y todos tus datos del servidor? Esta acción no se puede deshacer.')) return;
    const sb = getBrowserSupabase(); if (!sb) return;
    setBusy(true);
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    const res = await fetch('/api/account/delete', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    setBusy(false);
    if (res.ok) { await sb.auth.signOut(); notify('Cuenta borrada. Puedes seguir como invitado.'); }
    else notify('No se pudo borrar la cuenta. Escríbenos a aidasaas2026@gmail.com');
  };

  if (!user) {
    return (
      <div className="rounded-2xl border border-[#E4D9C8] bg-[#F6F1E7] p-3.5">
        <p className="font-bold text-[14px] flex items-center gap-2"><UserRound className="w-5 h-5 text-[#1E5B3A]" /> Mi cuenta</p>
        <p className="text-[12px] text-[#6F6257] mt-1 leading-relaxed">
          Guarda tu historial y recupéralo en cualquier teléfono. También puedes seguir como invitado.
        </p>
        <button type="button" onClick={signIn} disabled={busy}
          className="mt-3 w-full min-h-[52px] rounded-2xl bg-white border border-[#D8CDB8] shadow-sm font-bold text-[15px] text-[#22392B] flex items-center justify-center gap-3 active:scale-[0.99] transition disabled:opacity-60">
          <GoogleG /> {busy ? 'Abriendo Google…' : 'Continuar con Google'}
        </button>
        <p className="text-[11px] text-[#6F6257] mt-2 flex items-start gap-1.5">
          <ShieldCheck className="w-4 h-4 flex-shrink-0 text-[#1E5B3A]" />
          Solo nombre, correo y foto. Nunca tu contraseña.
          {!configured && ' (Activación en curso en el servidor.)'}
        </p>
      </div>
    );
  }

  const crops: string[] = profile?.crops || [];
  return (
    <div className="rounded-2xl border border-[#1E5B3A]/25 bg-[#F1F6EC] p-3.5">
      <div className="flex items-center gap-3">
        {profile?.avatar_url
          ? <img src={profile.avatar_url} alt="" className="w-12 h-12 rounded-full border-2 border-white shadow" referrerPolicy="no-referrer" />
          : <span className="w-12 h-12 rounded-full bg-[#1E5B3A] text-white grid place-items-center font-extrabold text-lg">{(profile?.full_name || user.email || 'A').slice(0, 1).toUpperCase()}</span>}
        <div className="min-w-0">
          <p className="font-extrabold text-[15px] truncate">{profile?.full_name || 'Agricultor Agrotec'}</p>
          <p className="text-[12px] text-[#6F6257] truncate">{user.email}</p>
          <p className="text-[11px] font-bold text-[#1E5B3A] flex items-center gap-1">
            <CloudUpload className="w-3.5 h-3.5" />
            {syncState === 'syncing' ? 'Guardando…' : syncState === 'ok' ? 'Guardado' : syncState === 'error' ? 'Sin conexión' : 'Cuenta conectada'}
          </p>
        </div>
      </div>

      <label className="block mt-3"><span className="font-semibold text-[13px]">Mi provincia</span>
        <select value={profile?.province || province}
          onChange={(e) => { onProvince(e.target.value); saveProfile({ province: e.target.value }); }}
          className="mt-1 w-full min-h-[48px] rounded-2xl border border-[#E4D9C8] bg-white px-3.5 font-semibold">
          {PROVINCES.map((pr) => <option key={pr} value={pr}>{pr}</option>)}
        </select></label>

      <details className="mt-3"><summary className="font-semibold text-[13px] cursor-pointer min-h-[44px] flex items-center">Mis cultivos y datos</summary><p className="font-semibold text-[13px] mt-1">Cultivos</p>
      <div className="flex flex-wrap gap-1.5 mt-1.5">
        {CROPS.map((c) => {
          const active = crops.includes(c);
          return (
            <button key={c} type="button" aria-pressed={active}
              onClick={() => saveProfile({ crops: active ? crops.filter((x) => x !== c) : [...crops, c] })}
              className={`min-h-[40px] px-3.5 rounded-full font-bold text-[13px] border transition ${active ? 'bg-[#1E5B3A] text-white border-[#1E5B3A]' : 'bg-white text-[#43584A] border-[#D8CDB8]'}`}>
              {c}
            </button>
          );
        })}
      </div>

      <div className="flex gap-2 flex-wrap mt-3.5">
        <button type="button" onClick={exportData} className="min-h-[48px] px-4 rounded-2xl bg-white border border-[#D8CDB8] font-bold text-[13px] flex items-center gap-1.5">
          <Download className="w-4 h-4" /> Mis datos
        </button>
        <button type="button" onClick={async () => { const sb = getBrowserSupabase(); await sb?.auth.signOut(); notify('Sesión cerrada. Sigues como invitado.'); }}
          className="min-h-[48px] px-4 rounded-2xl bg-white border border-[#D8CDB8] font-bold text-[13px] flex items-center gap-1.5">
          <LogOut className="w-4 h-4" /> Cerrar sesión
        </button>
        <button type="button" onClick={deleteAccount} disabled={busy}
          className="min-h-[48px] px-4 rounded-2xl bg-[#FBE9E7] text-[#B42318] font-bold text-[13px] flex items-center gap-1.5 disabled:opacity-60">
          <Trash2 className="w-4 h-4" /> Borrar cuenta
        </button>
      </div></details>
    </div>
  );
}
