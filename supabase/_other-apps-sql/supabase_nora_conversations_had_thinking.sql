-- =====================================================================
-- NORA AI: Tambah kolom had_thinking pada tabel nora_conversations
-- Menandai secara ringan bahwa pesan asisten dihasilkan dengan proses reasoning
-- Default false, tanpa menyimpan teks thinking (reasoning internal tetap ephemeral)
-- =====================================================================

alter table if exists public.nora_conversations
  add column if not exists had_thinking boolean not null default false;

comment on column public.nora_conversations.had_thinking is 'Penanda analitik/debug apakah respons pernah melalui proses reasoning NORA';
