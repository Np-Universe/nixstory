-- NORA tool permissions — gate izin eksekusi write-tools (allow once, always, session)
-- Tempel di Supabase SQL Editor lalu run sekali (statement idempotent).

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- 1. Tabel nora_tool_permissions
-- ─────────────────────────────────────────────────────────────
-- tool_name  : nama tool yang butuh izin (misal: create_event, update_event, delete_event).
-- scope      : 'always' (berlaku permanen di semua sesi) atau 'session' (berlaku hanya di sesi tertentu).
-- session_id : foreign key ke nora_sessions(id), HANYA diisi kalau scope='session', null kalau scope='always'.
create table if not exists public.nora_tool_permissions (
  id uuid primary key default gen_random_uuid(),
  tool_name text not null,
  scope text not null check (scope in ('always', 'session')),
  session_id uuid references public.nora_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint nora_tool_permissions_session_check check (
    (scope = 'session' and session_id is not null) or
    (scope = 'always' and session_id is null)
  )
);

-- ─────────────────────────────────────────────────────────────
-- 2. Index
-- ─────────────────────────────────────────────────────────────
create index if not exists idx_nora_tool_permissions_lookup
  on public.nora_tool_permissions (tool_name, scope);

create index if not exists idx_nora_tool_permissions_session
  on public.nora_tool_permissions (session_id);

-- ─────────────────────────────────────────────────────────────
-- 3. RLS (konsisten dengan tabel nora_* lain di NixoVerse)
-- ─────────────────────────────────────────────────────────────
alter table public.nora_tool_permissions enable row level security;

drop policy if exists "allow all nora tool permissions" on public.nora_tool_permissions;
create policy "allow all nora tool permissions"
  on public.nora_tool_permissions
  for all
  to anon, authenticated
  using (true)
  with check (true);
