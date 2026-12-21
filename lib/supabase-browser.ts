import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Cliente de navegador para Auth (Google OAuth/OIDC con PKCE).
// Solo usa la URL pública y la clave anon/publishable: la seguridad real
// la imponen PKCE + Row Level Security en Supabase. El secreto de Google
// vive únicamente en el panel de Supabase, nunca en la app ni en Vercel.
let client: SupabaseClient | null = null;

export function authConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getBrowserSupabase(): SupabaseClient | null {
  if (!authConfigured()) return null;
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
      { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } },
    );
  }
  return client;
}
