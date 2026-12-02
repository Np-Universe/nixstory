-- ─────────────────────────────────────────────────────────────────────────────
-- NORA X JOURNAL (nora_journal)
-- Buku harian perjalanan hidup: curhat, emosi, konteks, dan insight dari chat
-- dengan NORA. Frame klinis lengkap agar bisa diperlihatkan ke psikolog.
--
-- PRIVACY NOTE: Dashboard memakai localStorage gate "nix_auth" (bukan Supabase
-- Auth). Semua query berjalan dengan anon key, maka RLS sengaja permissive
-- (mirror nora_memory / nora_vault). KNOWN LIMITATION sampai migrasi
-- Supabase Auth. Dipakai lewat nora_journal_add / persist journal di frontend.
-- ─────────────────────────────────────────────────────────────────────────────

-- ═════════════════════════════════════════════════════════════════════════
-- TABLE: nora_journal
-- ═════════════════════════════════════════════════════════════════════════
create table if not exists public.nora_journal (
  id uuid primary key default gen_random_uuid(),

  -- tanggal kejadian (hari cerita itu terjadi, bukan hari disimpan)
  entry_date date not null default current_date,

  title text not null default '',

  -- narasi panjang / curhat / perjalanan hari itu
  narrative text not null default '',

  -- ── frame klinis ──
  mood_level integer default 3 check (mood_level between 1 and 5),
  emotions text[] not null default '{}',
  emotional_intensity integer check (emotional_intensity between 1 and 10),
  triggers text default '',
  thoughts text default '',
  behavior text default '',
  impacts jsonb not null default '{}',
  insights text default '',

  -- ── konteks hidup ──
  life_domain text default 'personal'
    check (life_domain in ('personal','work','relationship','family','health','finance')),
  projects text[] not null default '{}',
  people text[] not null default '{}',
  tags text[] not null default '{}',

  -- provenance
  source text not null default 'nora'
    check (source in ('nora','manual')),
  source_session_id uuid,
  source_ref text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- index pembacaan umum (timeline desc)
create index if not exists nora_journal_entry_date_idx
  on public.nora_journal (entry_date desc);
create index if not exists nora_journal_created_at_idx
  on public.nora_journal (created_at desc);
create index if not exists nora_journal_life_domain_idx
  on public.nora_journal (life_domain);
create index if not exists nora_journal_tags_idx
  on public.nora_journal using gin (tags);
create index if not exists nora_journal_projects_idx
  on public.nora_journal using gin (projects);
create index if not exists nora_journal_people_idx
  on public.nora_journal using gin (people);

-- ═════════════════════════════════════════════════════════════════════════
-- RLS: permissive (anon + authenticated) — lihat PRIVACY NOTE di atas
-- ═════════════════════════════════════════════════════════════════════════
alter table public.nora_journal enable row level security;

drop policy if exists "private can manage nora journal" on public.nora_journal;
create policy "private can manage nora journal"
  on public.nora_journal
  for all
  to anon, authenticated
  using (true)
  with check (true);