-- NORA private session/conversation management — dashboard privat
-- Tempel di Supabase SQL Editor lalu run sekali.
--
-- Tujuan:
-- 1. nora_sessions            -> header/container tiap percakapan (title, preview, timestamps)
-- 2. nora_conversations.session_id (nullable FK) -> pasang tiap pesan ke session
-- 3. Migrasi history lama (session_id NULL) ke session "Percakapan Lama"
-- 4. RLS longgar + known limitation (dashboard pakai localStorage PIN, bukan Supabase Auth)

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- 1. Tabel session
-- ─────────────────────────────────────────────────────────────
create table if not exists public.nora_sessions (
  id uuid primary key default gen_random_uuid(),
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_preview text
);

-- Kolom session_id di nora_conversations: nullable untuk backward compat dengan
-- row lama yang di-migrasi ("Percakapan Lama"). INSERT baru dari aplikasi WAJIB
-- mengisi session_id (lihat noraPrivate.js / NoraSidebar.jsx).
-- on delete set null mengikuti pola nora_public_conversations (session dihapus
-- → pesan tidak ikut terhapus, menjadi orphan yang aman).
alter table if exists public.nora_conversations
  add column if not exists session_id uuid
  references public.nora_sessions(id) on delete set null;

-- ─────────────────────────────────────────────────────────────
-- 2. Index
-- ─────────────────────────────────────────────────────────────
create index if not exists idx_nora_sessions_updated_at
  on public.nora_sessions(updated_at desc);

create index if not exists idx_nora_conversations_session_created
  on public.nora_conversations(session_id, created_at asc);

-- ─────────────────────────────────────────────────────────────
-- 3. Migrasi history lama -> session "Percakapan Lama"
--    (idempotent: hanya membuat sekali, dan hanya memigrasi row yang masih NULL)
-- ─────────────────────────────────────────────────────────────
insert into public.nora_sessions (title, created_at, updated_at, last_message_preview)
select
  'Percakapan Lama',
  coalesce(min(created_at), now()),
  coalesce(max(created_at), now()),
  (select content
   from public.nora_conversations con
   where con.session_id is null
   order by con.created_at desc
   limit 1)
from public.nora_conversations
where not exists (
  select 1 from public.nora_sessions where title = 'Percakapan Lama'
);

update public.nora_conversations
set session_id = (select id from public.nora_sessions where title = 'Percakapan Lama' limit 1)
where session_id is null;

-- ─────────────────────────────────────────────────────────────
-- 4. RLS
-- ─────────────────────────────────────────────────────────────
alter table public.nora_sessions enable row level security;
alter table public.nora_conversations enable row level security;

-- KNOWN LIMITATION (auth):
-- Dashboard privat NixoVerse memakai gate localStorage `nix_auth` (PIN pribadi),
-- dan seluruh query berjalan dengan anon key — tidak ada Supabase Auth /
-- auth.uid() yang match per pengguna. Karena itu RLS di sini sengaja longgar
-- (permisif untuk anon & authenticated), mengikuti pola tabel dashboard privat
-- lain (tasks, moods, nora_public_*) dan komentar serupa di supabase_public_nora.sql.
-- JANGAN batasi ke auth.uid() sebelum dashboard benar-benar pindah ke
-- Supabase Auth + edge function dengan verifikasi server-side.

drop policy if exists "private can manage nora sessions" on public.nora_sessions;
create policy "private can manage nora sessions"
  on public.nora_sessions
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "private can manage nora conversations" on public.nora_conversations;
create policy "private can manage nora conversations"
  on public.nora_conversations
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- Optional observability:
-- select s.title, count(c.id) as messages, max(c.created_at) as last_msg
-- from public.nora_sessions s
-- left join public.nora_conversations c on c.session_id = s.id
-- group by s.id, s.title order by max(c.created_at) desc nulls last;