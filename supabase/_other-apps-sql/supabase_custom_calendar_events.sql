-- Custom calendar events persistence
-- Jalankan sekali di Supabase SQL Editor supaya jadwal custom tersinkron antar perangkat.

create table if not exists public.custom_calendar_events (
  id text primary key,
  title text not null,
  note text,
  base_date date not null,
  repeat_type text not null default 'yearly'
    check (repeat_type in ('none', 'weekly', 'monthly', 'yearly')),
  category text not null default 'schedule'
    check (category in ('schedule', 'event', 'reminder', 'birthday', 'deadline')),
  event_type text not null default 'custom',
  start_time time,
  end_time time,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_custom_calendar_events_base_date
  on public.custom_calendar_events(base_date asc);

-- Kolom jam (Batch 1 NixDate). Null = all-day event (start_time) / event titik waktu tanpa durasi (end_time).
alter table public.custom_calendar_events add column if not exists start_time time;
alter table public.custom_calendar_events add column if not exists end_time time;

-- Kolom lokasi (Batch 3 NixDate). Null = tidak ada lokasi tercatat.
-- Lokasi lama yang mungkin tersimpan di dalam note TIDAK ikut dimigrasi (biarkan apa adanya untuk data lama).
alter table public.custom_calendar_events add column if not exists location text;

alter table public.custom_calendar_events enable row level security;

drop policy if exists "public can manage custom calendar events" on public.custom_calendar_events;
create policy "public can manage custom calendar events"
  on public.custom_calendar_events
  for all
  to anon, authenticated
  using (true)
  with check (true);
