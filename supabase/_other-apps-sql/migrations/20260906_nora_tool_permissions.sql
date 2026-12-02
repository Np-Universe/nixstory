-- NORA tool permissions — gate izin eksekusi write-tools (allow once, always, session)

create extension if not exists pgcrypto;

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

create index if not exists idx_nora_tool_permissions_lookup
  on public.nora_tool_permissions (tool_name, scope);

create index if not exists idx_nora_tool_permissions_session
  on public.nora_tool_permissions (session_id);

alter table public.nora_tool_permissions enable row level security;

drop policy if exists "allow all nora tool permissions" on public.nora_tool_permissions;
create policy "allow all nora tool permissions"
  on public.nora_tool_permissions
  for all
  to anon, authenticated
  using (true)
  with check (true);
