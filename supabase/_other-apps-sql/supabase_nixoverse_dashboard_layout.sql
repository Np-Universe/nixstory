-- NixoVerse Dashboard Layout — Supabase
-- Jalankan sekali di Supabase SQL Editor supaya layout custom
-- (drag & resize) dashboard desktop bisa tersimpan & dipulihkan.

create table if not exists public.nixoverse_dashboard_layout (
  id uuid primary key default gen_random_uuid(),
  card_key text not null unique,          -- 'nixtrack', 'nixfin', 'niztask', dll
  x integer not null default 0,
  y integer not null default 0,
  w integer not null default 4,
  h integer not null default 2,
  updated_at timestamptz not null default now()
);

-- updated_at dikirim eksplisit dari aplikasi (pola sama dgn tabel lain),
-- jadi tidak butuh trigger/function khusus di DB.
-- Aplikasi memakai anon key (tanpa login Supabase — auth-nya PIN NixoVerse
-- di sisi frontend). Pola yang sama dipakai semua tabel di project ini:
-- RLS aktif dengan policy permissive untuk anon & authenticated.
alter table public.nixoverse_dashboard_layout enable row level security;

drop policy if exists "public can manage nixoverse_dashboard_layout" on public.nixoverse_dashboard_layout;
create policy "public can manage nixoverse_dashboard_layout"
  on public.nixoverse_dashboard_layout
  for all
  to anon, authenticated
  using (true)
  with check (true);
