-- NORA persistent memory — kumpulan fakta personal Andreas yang NORA baca
-- ulang tiap sesi biar responnya makin personal.
-- Tempel di Supabase SQL Editor lalu run sekali (statement idempotent).
--
-- Konsep: bukan log chat (nora_conversations), bukan pola bahasa visitor
-- publik (nora_knowledge / nora_user_profiles), TAPI fakta terstruktur per
-- kategori yang bisa di-upsert / dilihat / diedit manual.

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- 1. Tabel memory
-- ─────────────────────────────────────────────────────────────
-- category  : profile (identitas dasar Andreas), preferences (cara NORA
--             merespons/berkomunikasi), projects (fakta app/proyek NixoVerse),
--             people (orang relevan yang disebut), topics (minat/kebiasaan
--             /hal berulang lainnya).
-- key       : slug pendek unik per fakta/topik dalam satu kategori.
-- content   : isi faktanya, bentuk singkat kalimat/poin.
-- source_session_id : sesi nora_sessions asal fakta ini ditulis (nullable,
--             traceability saja — tanpa constraint keras kalau sesi dihapus).
create table if not exists public.nora_memory (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  key text not null,
  content text not null,
  source_session_id uuid references public.nora_sessions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nora_memory_category_check
    check (category in ('profile', 'preferences', 'projects', 'people', 'topics')),
  constraint nora_memory_category_key_unique
    unique (category, key)
);

-- ─────────────────────────────────────────────────────────────
-- 2. Index
-- ─────────────────────────────────────────────────────────────
create index if not exists idx_nora_memory_category_updated
  on public.nora_memory(category, updated_at desc);

create index if not exists idx_nora_memory_source_session
  on public.nora_memory(source_session_id);

-- ─────────────────────────────────────────────────────────────
-- 3. RLS
-- ─────────────────────────────────────────────────────────────
alter table public.nora_memory enable row level security;

-- KNOWN LIMITATION (auth):
-- Dashboard privat NixoVerse memakai gate localStorage `nix_auth` (PIN pribadi),
-- dan seluruh query berjalan dengan anon key — tidak ada Supabase Auth /
-- auth.uid() yang match per pengguna. Karena itu RLS di sini sengaja longgar
-- (permisif untuk anon & authenticated), mengikuti pola tabel dashboard privat
-- lain (nora_sessions, nora_conversations, tasks, moods, nora_public_*).
-- JANGAN batasi ke auth.uid() sebelum dashboard benar-benar pindah ke
-- Supabase Auth + edge function dengan verifikasi server-side.

drop policy if exists "private can manage nora memory" on public.nora_memory;
create policy "private can manage nora memory"
  on public.nora_memory
  for all
  to anon, authenticated
  using (true)
  with check (true);