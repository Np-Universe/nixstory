-- ============================================================
-- LARP — MIGRASI PROJECT LIVE (jalanin sekali di SQL Editor)
-- Idempoten: aman dijalankan berulang.
-- ============================================================

-- ── 1. Kolom stories yang belum ada di project lama ─────────
alter table public.stories add column if not exists is_adult boolean not null default false;
alter table public.stories add column if not exists summary text not null default '';
alter table public.stories add column if not exists format text not null default 'novel';
alter table public.stories add column if not exists season integer not null default 1;
alter table public.stories add column if not exists season_of uuid references public.stories(id) on delete set null;
alter table public.stories add column if not exists world_state jsonb not null default '{}'::jsonb;
alter table public.stories add column if not exists novel_style text;

-- ── 2. Story Bible: snapshot world per halaman ──────────────
alter table public.story_pages add column if not exists world_snapshot jsonb not null default '{}'::jsonb;
-- Snapshot ringkasan sebelum halaman (untuk hapus halaman terakhir yang aman)
alter table public.story_pages add column if not exists summary_before text;

-- ── 3. Season bersambung ────────────────────────────────────
alter table public.stories add column if not exists previous_season_id uuid references public.stories(id) on delete set null;
alter table public.stories add column if not exists season_group_id uuid references public.stories(id) on delete set null;
alter table public.stories add column if not exists season_number integer not null default 1;
alter table public.stories add column if not exists legacy_summary text not null default '';

-- Backfill dari kolom lama (seasons yang sudah dibuat masih pakai season/season_of)
update public.stories set season_number = greatest(coalesce(season, 1), 1);
update public.stories set previous_season_id = season_of where previous_season_id is null and season_of is not null;
update public.stories set season_group_id = coalesce(
  (select b.season_group_id from public.stories b where b.id = public.stories.previous_season_id),
  previous_season_id,
  id
) where season_group_id is null and previous_season_id is not null;
update public.stories set season_group_id = id where season_group_id is null;

-- ── 4. Scan Halaman: catatan kumulatif per halaman (konsistensi lanjutan) ──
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
create index if not exists page_scans_story_idx on public.page_scans (story_id, page_order);
alter table public.page_scans enable row level security;
drop policy if exists "all_access_page_scans" on public.page_scans;
create policy "all_access_page_scans"
  on public.page_scans for all using (true) with check (true);

-- ── 5. Pengaturan aplikasi (pemilihan model AI via Settings page) ──────────
create table if not exists public.app_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
drop policy if exists "all_access_app_settings" on public.app_settings;
create policy "all_access_app_settings"
  on public.app_settings for all using (true) with check (true);

-- ── 6. Blacklist frasa per cerita (novel / light novel / komik) ─────────────
create table if not exists public.story_blacklist (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  phrase text not null check (length(btrim(phrase)) >= 2),
  created_at timestamptz not null default now()
);
-- Unik per (story, frasa) case-insensitive setelah trim
create unique index if not exists story_blacklist_unique_ci
  on public.story_blacklist (story_id, lower(btrim(phrase)));
create index if not exists story_blacklist_story_idx on public.story_blacklist (story_id);
alter table public.story_blacklist enable row level security;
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

-- ── 7. Mode "cerita lengkap sekaligus" (batch generation) ───────────────────
-- Menyimpan target halaman + outline (rencana per halaman) yang di-encrypt.
-- Bentuk: {"enc":"enc1:..."} bila dienkripsi client, atau objek polos.
alter table public.stories add column if not exists batch_goal jsonb;