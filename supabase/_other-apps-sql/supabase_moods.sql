-- NixMood persistence — Supabase
-- Jalankan sekali di Supabase SQL Editor supaya mood tersinkron antar perangkat.

create table if not exists public.moods (
  id text primary key,
  score integer not null default 3
    check (score between 1 and 5),
  label text not null default 'Biasa Aja',
  emoji text not null default '😐',
  note text default '',
  date date not null default current_date,
  time text default '00:00',
  timestamp timestamptz not null default timezone('utc', now())
);

create index if not exists idx_moods_date
  on public.moods(date desc);

create index if not exists idx_moods_timestamp
  on public.moods(timestamp desc);

alter table public.moods enable row level security;

drop policy if exists "public can manage moods" on public.moods;
create policy "public can manage moods"
  on public.moods
  for all
  to anon, authenticated
  using (true)
  with check (true);
