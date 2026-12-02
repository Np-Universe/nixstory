-- Register nora_sessions (dan nora_conversations) ke publikasi realtime Supabase.
-- Tujuannya supaya panel riwayat sesi di NoraSidebar auto-update saat ada
-- sesi baru/berubah dari device lain.
--
-- Migrasi ini idempotent: aman dijalankan ulang lewat SQL editor mana pun.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'nora_sessions'
    ) then
      alter publication supabase_realtime add table public.nora_sessions;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'nora_conversations'
    ) then
      alter publication supabase_realtime add table public.nora_conversations;
    end if;
  end if;
end
$$;