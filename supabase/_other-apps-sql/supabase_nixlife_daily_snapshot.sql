-- NixLife daily snapshot — Supabase
-- Jalankan sekali di Supabase SQL Editor agar pola & evaluasi NORA tersimpan antar perangkat.

create table if not exists public.nixlife_daily_snapshot (
  snapshot_date date primary key,
  nixtrack_total_projects integer not null default 0,
  nixtrack_active_projects integer not null default 0,
  nixtrack_revenue_paid numeric not null default 0,
  nixtask_total_tasks integer not null default 0,
  nixtask_completed_tasks integer not null default 0,
  nixmood_avg_score numeric,
  nixmood_log_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Migrasi kolom lama (jika tabel sudah ada dengan skema sebelumnya)
alter table public.nixlife_daily_snapshot
  add column if not exists nixtrack_active_projects integer not null default 0;

alter table public.nixlife_daily_snapshot
  add column if not exists nixtrack_revenue_paid numeric not null default 0;

-- Salin data revenue lama ke kolom baru jika ada
update public.nixlife_daily_snapshot
set nixtrack_revenue_paid = coalesce(nixtrack_revenue_paid, 0)
where nixtrack_revenue_paid is null or nixtrack_revenue_paid = 0;

create index if not exists idx_nixlife_snapshot_date
  on public.nixlife_daily_snapshot(snapshot_date desc);

alter table public.nixlife_daily_snapshot enable row level security;

drop policy if exists "public can manage nixlife snapshots" on public.nixlife_daily_snapshot;
create policy "public can manage nixlife snapshots"
  on public.nixlife_daily_snapshot
  for all
  to anon, authenticated
  using (true)
  with check (true);
