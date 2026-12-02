-- NixDate Reminder & Notification persistence (Batch 5)
-- Jalankan sekali di Supabase SQL Editor supaya reminder NixDate tersinkron antar perangkat.

-- 1) Preferensi reminder di custom_calendar_events
-- datetime=null -> tidak ada reminder
-- reminder_minutes_before int: menit SEBELUM onset (HANYA untuk event ber-jam / start_time terisi).
--   nilai wajar: 0 (saat waktunya), 15, 30, 60, 1440 (H-1). nilai lain tetap diterima.
--   remind_at = (base_date + start_time) - reminder_minutes_before (WIB).
-- reminder_allday_mode text: mode khusus event all-day (start_time kosong).
--   null                     = tidak ada reminder all-day
--   'morning_same_day'       = pagi hari yang sama jam 08.00 WIB
--   'evening_before'         = malam H-1 jam 20.00 WIB
-- Untuk event all-day, remind_at = onset mode tsb (reminder_minutes_before diabaikan).
alter table public.custom_calendar_events
  add column if not exists reminder_minutes_before int;
alter table public.custom_calendar_events
  add column if not exists reminder_allday_mode text
    check (reminder_allday_mode in ('morning_same_day', 'evening_before'));

-- 2) Dedup per kejadian (aman untuk event berulang, cegah double-send)
--    1 baris per (event, tanggal kejadian). CASCADE otomatis saat event dihapus.
create table if not exists public.event_reminder_sends (
  event_id        text not null references public.custom_calendar_events(id) on delete cascade,
  occurrence_date date not null,
  sent_at         timestamptz not null default timezone('utc', now()),
  primary key (event_id, occurrence_date)
);

-- 3) Subscription perangkat personal Andreas (multi-device: satu row per device, unique per endpoint).
--    TERPISAH dari push_subscriptions milik klien (NixTrack) yang dikunci per client_hash.
create table if not exists public.personal_push_subscriptions (
  id           uuid primary key default gen_random_uuid(),
  device_label text,
  subscription jsonb not null,
  endpoint     text not null,
  created_at   timestamptz not null default timezone('utc', now()),
  updated_at   timestamptz not null default timezone('utc', now())
);
create unique index if not exists idx_personal_push_sub_endpoint
  on public.personal_push_subscriptions(endpoint);

-- RLS AKTIF dengan policy buka — konsisten dengan custom_calendar_events yang sudah
-- diperbaiki (JANGAN tiru pola lama tanpa RLS).
alter table public.event_reminder_sends enable row level security;
drop policy if exists "allow all" on public.event_reminder_sends;
create policy "allow all"
  on public.event_reminder_sends
  for all
  to anon, authenticated
  using (true)
  with check (true);

alter table public.personal_push_subscriptions enable row level security;
drop policy if exists "allow all" on public.personal_push_subscriptions;
create policy "allow all"
  on public.personal_push_subscriptions
  for all
  to anon, authenticated
  using (true)
  with check (true);