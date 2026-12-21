'use client';
import { useEffect, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase-browser';

// Retorno de Google vía Supabase: intercambia el código PKCE por sesión
// y vuelve a la app. Sin código o con error, vuelve en modo invitado.
export default function AuthCallback() {
  const [msg, setMsg] = useState('Conectando tu cuenta de Google…');
  useEffect(() => {
    (async () => {
      const sb = getBrowserSupabase();
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      const err = params.get('error_description') || params.get('error');
      try {
        if (!sb) throw new Error('sin configurar');
        if (err) throw new Error(err);
        if (code) {
          const { error } = await sb.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }
        setMsg('Cuenta conectada. Volviendo a tu finca…');
        window.location.replace('/?cuenta=ok#ajustes');
      } catch {
        setMsg('No se pudo conectar. Puedes seguir como invitado.');
        setTimeout(() => window.location.replace('/?cuenta=error#ajustes'), 1600);
      }
    })();
  }, []);
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#F6F1E7', color: '#22392B', fontFamily: 'system-ui', padding: 24, textAlign: 'center' }}>
      <div>
        <p style={{ fontWeight: 800, fontSize: 20 }}>Agrotec PRO</p>
        <p role="status">{msg}</p>
      </div>
    </main>
  );
}
