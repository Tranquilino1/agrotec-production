-- Agrotec PRO · Cuentas Google (Supabase Auth OIDC/PKCE) · 2026-12-21
-- Ejecutar en Supabase > SQL Editor. Idempotente.
-- Sin pagos ni suscripciones: eso llegará en la fase de distribución.

-- 1) Perfil real vinculado a auth.users (Google). Teléfono pasa a opcional.
alter table public.profiles alter column phone_number drop not null;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists crops text[] not null default '{}';
alter table public.profiles add column if not exists locale text not null default 'es';
alter table public.profiles add column if not exists consent_at timestamptz;
alter table public.profiles add column if not exists last_login_at timestamptz;
-- Provincia Djibloho incluida en la app
alter table public.profiles drop constraint if exists profiles_province_check;
alter table public.profiles add constraint profiles_province_check
  check (province in ('Litoral','Bioko Norte','Bioko Sur','Centro Sur','Kie-Ntem','Wele-Nzas','Annobón','Djibloho'));

-- 2) Historial sincronizado por usuario (entradas de Mis plantas)
create table if not exists public.user_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  entry jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists user_history_user_idx on public.user_history(user_id, created_at desc);

-- 3) Crear perfil automáticamente al registrarse con Google
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, consent_at, last_login_at)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
          new.raw_user_meta_data->>'avatar_url', now(), now())
  on conflict (id) do update
    set email = excluded.email, last_login_at = now(), updated_at = now();
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4) Row Level Security: cada agricultor solo ve y toca lo suyo
alter table public.profiles enable row level security;
alter table public.user_history enable row level security;
alter table public.plant_diagnoses enable row level security;

drop policy if exists profiles_own on public.profiles;
create policy profiles_own on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists user_history_own on public.user_history;
create policy user_history_own on public.user_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists diagnoses_own_read on public.plant_diagnoses;
create policy diagnoses_own_read on public.plant_diagnoses
  for select using (auth.uid() = user_id);
-- Las inserciones de diagnósticos las hace el servidor (service role),
-- que no está sujeto a RLS. activation_codes queda sin políticas públicas:
alter table public.activation_codes enable row level security;
