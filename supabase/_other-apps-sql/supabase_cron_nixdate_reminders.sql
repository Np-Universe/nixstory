-- NixDate Reminder cron scheduling (Batch 5)
-- FILE INI DIJALANKAN MANUAL di Supabase SQL Editor — JANGAN auto-eksekusi.
--
-- LANGKAH SEBELUMNYA (dilakukan manual oleh Andreas sekali saja):
-- 1. Pastikan extension aktif: Supabase Dashboard -> Database -> Extensions,
--    cari `pg_cron` dan `pg_net`, aktifkan (pengguna default postgres).
-- 2. Set secret Edge Function di esm.sh/supabase settings (Functions -> Secrets):
--      CRON_SCHEDULER_SECRET = <isi manual: secret token yang sama seperti baris di bawah>
--      VAPID_PUBLIC_KEY      = <nilai VITE_VAPID_PUBLIC_KEY dari .env>
--      VAPID_PRIVATE_KEY     = <kunci privat VAPID — di repo TIDAK boleh ada>
--      VAPID_MAILTO          = <alamat kontak VAPID, mis. admin@nixoverse.com>
-- 3. Deploy dulu Edge Function `nixdate-reminders` (supabase/functions/nixdate-reminders),
--    lalu isi placeholder <ISI_MANUAL: ...> di bawah dengan nilai yang benar.

-- Skedul: tiap 1 menit -> panggil Edge Function nixdate-reminders.
-- pg_cron berjalan di zona UTC; hitungan reminder ada di dalam fungsi (WIB via getNowWib()).
select cron.schedule(
  'nixdate-reminders-every-minute',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://wngijnvrnpitpesqbdpm.supabase.co/functions/v1/nixdate-reminders', -- bentuk: https://<REF>.supabase.co/functions/v1/nixdate-reminders
    headers := '{"Content-Type":"application/json","x-cron-secret":"<ISI_MANUAL: secret token CRON_SCHEDULER_SECRET>"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);

-- Verifikasi: select * from cron.job; (atau cron.job_run_details untuk log run terakhir).
-- Hapus jadwal jika perlu:   select cron.unschedule('nixdate-reminders-every-minute');