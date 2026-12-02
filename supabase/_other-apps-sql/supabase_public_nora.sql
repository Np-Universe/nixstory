-- Public NORA persistence schema
-- Tempel di Supabase SQL Editor lalu run sekali.

create extension if not exists pgcrypto;

create table if not exists public.nora_public_visitors (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null unique,
  public_name text,
  owner_alias text,
  is_owner boolean not null default false,
  owner_verified_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  last_seen_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.nora_public_sessions (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null references public.nora_public_visitors(visitor_id) on delete cascade,
  session_id text not null unique,
  created_at timestamptz not null default timezone('utc', now()),
  last_message_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.nora_public_conversations (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null references public.nora_public_visitors(visitor_id) on delete cascade,
  session_id text references public.nora_public_sessions(session_id) on delete set null,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_nora_public_visitors_last_seen
  on public.nora_public_visitors(last_seen_at desc);

create index if not exists idx_nora_public_sessions_visitor_id
  on public.nora_public_sessions(visitor_id);

create index if not exists idx_nora_public_sessions_last_message_at
  on public.nora_public_sessions(last_message_at desc);

create index if not exists idx_nora_public_conversations_visitor_created
  on public.nora_public_conversations(visitor_id, created_at asc);

create index if not exists idx_nora_public_conversations_session_created
  on public.nora_public_conversations(session_id, created_at asc);

alter table public.nora_public_visitors enable row level security;
alter table public.nora_public_sessions enable row level security;
alter table public.nora_public_conversations enable row level security;

-- NOTE:
-- Karena public page sekarang pakai anon key dan visitor_id dibikin di frontend,
-- policy public di bawah ini sengaja longgar berbasis visitor_id string.
-- Ini cukup buat use case sekarang, tapi idealnya next step dipindah ke edge function
-- atau signed token supaya visitor tidak bisa spoof visitor_id lain.

-- Visitors
 drop policy if exists "public can insert visitors" on public.nora_public_visitors;
 create policy "public can insert visitors"
   on public.nora_public_visitors
   for insert
   to anon, authenticated
   with check (visitor_id is not null and length(visitor_id) > 0);
 
 drop policy if exists "public can update visitors by visitor id" on public.nora_public_visitors;
 create policy "public can update visitors by visitor id"
   on public.nora_public_visitors
   for update
   to anon, authenticated
   using (visitor_id is not null)
   with check (visitor_id is not null);
 
 drop policy if exists "public can read visitors" on public.nora_public_visitors;
 create policy "public can read visitors"
   on public.nora_public_visitors
   for select
   to anon, authenticated
   using (visitor_id is not null);
 
 -- Sessions
 drop policy if exists "public can insert sessions" on public.nora_public_sessions;
 create policy "public can insert sessions"
   on public.nora_public_sessions
   for insert
   to anon, authenticated
   with check (visitor_id is not null and session_id is not null);
 
 drop policy if exists "public can update sessions" on public.nora_public_sessions;
 create policy "public can update sessions"
   on public.nora_public_sessions
   for update
   to anon, authenticated
   using (visitor_id is not null and session_id is not null)
   with check (visitor_id is not null and session_id is not null);
 
 drop policy if exists "public can read sessions" on public.nora_public_sessions;
 create policy "public can read sessions"
   on public.nora_public_sessions
   for select
   to anon, authenticated
   using (visitor_id is not null);
 
 -- Conversations
 drop policy if exists "public can insert conversations" on public.nora_public_conversations;
 create policy "public can insert conversations"
   on public.nora_public_conversations
   for insert
   to anon, authenticated
   with check (visitor_id is not null and role in ('user', 'assistant', 'system'));
 
 drop policy if exists "public can read conversations" on public.nora_public_conversations;
 create policy "public can read conversations"
   on public.nora_public_conversations
   for select
   to anon, authenticated
   using (visitor_id is not null);

-- ==========================================
-- ENABLE REALTIME FOR PUBLIC NORA TABLES
-- ==========================================
-- Jalankan blok perintah SQL ini jika real-time chat di inbox belum berjalan secara otomatis.
-- Supabase memerlukan penambahan tabel secara eksplisit ke publikasi "supabase_realtime".

begin;
  -- Hapus pendaftaran tabel lama jika ada
  alter publication supabase_realtime drop table if exists public.nora_public_conversations;
  alter publication supabase_realtime drop table if exists public.nora_public_visitors;
  alter publication supabase_realtime drop table if exists public.nora_public_sessions;

  -- Daftarkan tabel ke publikasi realtime
  alter publication supabase_realtime add table public.nora_public_conversations;
  alter publication supabase_realtime add table public.nora_public_visitors;
  alter publication supabase_realtime add table public.nora_public_sessions;
commit;
 
 -- Optional helpful RPC-less cleanup / observability queries
 -- select visitor_id, count(*) from public.nora_public_conversations group by visitor_id order by count(*) desc;
