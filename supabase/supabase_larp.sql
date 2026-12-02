-- ============================================================================
-- LARP App — Supabase schema
-- Project baru (BUKAN project NixFin/NixoVerse). Single-user app, pola RLS
-- permisif sama dengan tabel private NORA di project lama (known limitation:
-- auth dijaga di UI/front-end gate, bukan di RLS).
-- Jalankan di SQL Editor project Supabase baru milik LARP.
-- ============================================================================

-- ── characters ──────────────────────────────────────────────────────────────
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  character_name text not null,
  user_fictional_name text not null default '',
  story text not null default '',
  personality text not null default '',
  dos_donts text not null default '',
  is_adult boolean not null default false,
  is_paused boolean not null default false,
  profile_image_url text,
  story_direction text,
  scene_state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ── messages ────────────────────────────────────────────────────────────────
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  sender text not null check (sender in ('user', 'ai')),
  kind text not null default 'rp' check (kind in ('rp', 'director')),
  action_text text,
  message_text text not null default '',
  image_url text,
  created_at timestamptz not null default now()
);

create index if not exists messages_character_idx
  on public.messages (character_id, created_at asc);

-- ── auth_gate (baris tunggal — jawaban security question) ─────────────────
create table if not exists public.auth_gate (
  id integer primary key default 1 check (id = 1),
  question text not null,
  answer text not null,
  updated_at timestamptz not null default now()
);

-- Kolom tambahan (jalankan juga terpisah untuk project yang sudah live):
-- alter table public.characters add column if not exists is_adult boolean not null default false;
-- alter table public.characters add column if not exists profile_image_url text;
-- alter table public.characters add column if not exists story_direction text;
-- alter table public.characters add column if not exists scene_state jsonb not null default '{}'::jsonb;
-- alter table public.messages add column if not exists image_url text;
-- alter table public.messages add column if not exists kind text not null default 'rp';

-- ── Storage bucket `character-avatars` (public) dibuat otomatis oleh edge
-- function larp-image saat pemakaian pertama.

-- ── MODE NOVEL (bikin cerita) ─────────────────────────────────────────────
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  premise text not null default '',
  format text not null default 'novel',
  summary text not null default '',
  is_adult boolean not null default false,
  season integer not null default 1,
  season_of uuid references public.stories(id) on delete set null,
  previous_season_id uuid references public.stories(id) on delete set null,
  season_group_id uuid references public.stories(id) on delete set null,
  season_number integer not null default 1,
  legacy_summary text not null default '',
  novel_style text,
  world_state jsonb not null default '{}'::jsonb,
  batch_goal jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.story_pages (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  page_no integer not null,
  content text not null default '',
  direction text,
  world_snapshot jsonb not null default '{}'::jsonb,
  summary_before text,
  created_at timestamptz not null default now(),
  unique (story_id, page_no)
);

alter table public.stories enable row level security;
alter table public.story_pages enable row level security;

drop policy if exists "all_access_stories" on public.stories;
create policy "all_access_stories" on public.stories for all using (true) with check (true);

drop policy if exists "all_access_story_pages" on public.story_pages;
create policy "all_access_story_pages" on public.story_pages for all using (true) with check (true);

-- Untuk project yang SUDAH LIVE (tidak pakai file ini dari nol):
-- Jalankan file terpisah: SQL_LIVE_MIGRATIONS.sql (idempoten, siap run di SQL Editor).
-- Khusus kolom story_pages (live):
-- alter table public.story_pages add column if not exists summary_before text;

-- ── SCAN HALAMAN: catatan kumulatif per halaman (konsistensi lanjutan) ──
create table if not exists public.page_scans (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  page_id uuid not null references public.story_pages(id) on delete cascade,
  page_order integer not null,
  content_hash text not null,
  cumulative_notes jsonb not null default '{}'::jsonb,
  scanned_at timestamptz not null default now(),
  unique (page_id)
);

create index if not exists page_scans_story_idx
  on public.page_scans (story_id, page_order);

-- ── PENGATURAN APLIKASI (key-value) ───────────────────────────────────────
create table if not exists public.app_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

-- ── BLACKLIST FRASA PER CERITA (novel / light novel / komik) ────────────────
create table if not exists public.story_blacklist (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  phrase text not null check (length(btrim(phrase)) >= 2),
  created_at timestamptz not null default now()
);

create unique index if not exists story_blacklist_unique_ci
  on public.story_blacklist (story_id, lower(btrim(phrase)));

create index if not exists story_blacklist_story_idx
  on public.story_blacklist (story_id);

-- ── RLS permisif (single-user) ─────────────────────────────────────────────
alter table public.characters enable row level security;
alter table public.messages enable row level security;
alter table public.auth_gate enable row level security;
alter table public.app_settings enable row level security;
alter table public.page_scans enable row level security;
alter table public.story_blacklist enable row level security;

drop policy if exists "all_access_characters" on public.characters;
create policy "all_access_characters"
  on public.characters for all using (true) with check (true);

drop policy if exists "all_access_messages" on public.messages;
create policy "all_access_messages"
  on public.messages for all using (true) with check (true);

drop policy if exists "all_access_auth_gate" on public.auth_gate;
create policy "all_access_auth_gate"
  on public.auth_gate for all using (true) with check (true);

drop policy if exists "all_access_app_settings" on public.app_settings;
create policy "all_access_app_settings"
  on public.app_settings for all using (true) with check (true);

drop policy if exists "all_access_page_scans" on public.page_scans;
create policy "all_access_page_scans"
  on public.page_scans for all using (true) with check (true);

drop policy if exists "all_access_story_blacklist" on public.story_blacklist;
create policy "all_access_story_blacklist"
  on public.story_blacklist for all using (true) with check (true);

-- Setting global: wariskan blacklist ke season berikutnya (default: ikut)
insert into public.app_settings (key, value)
values ('blacklist_inherit', '1')
on conflict (key) do nothing;

-- Setting global: mode baca cerita (scroll vertikal / per halaman)
insert into public.app_settings (key, value)
values ('reading_mode', 'scroll')
on conflict (key) do nothing;