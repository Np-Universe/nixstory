-- NORA personal push: dukungan FCM (Android native via Capacitor) di samping Web Push (VAPID)

alter table public.personal_push_subscriptions
  add column if not exists fcm_token text,
  add column if not exists platform text default 'web';
  -- platform: 'web' (Web Push/VAPID, subscription lama) atau
  --           'android' (FCM, token baru)

create unique index if not exists idx_personal_push_sub_fcm_token
  on public.personal_push_subscriptions(fcm_token)
  where fcm_token is not null;

-- Row Android (FCM) TIDAK punya endpoint/subscription Web Push.
-- Kolom subscription & endpoint HARUS nullable (Web Push lama tetap terisi untuk platform='web').
-- TANPA ini, insert FCM gagal "null value in column ... violates not-null constraint".
alter table public.personal_push_subscriptions
  alter column subscription drop not null,
  alter column endpoint drop not null;