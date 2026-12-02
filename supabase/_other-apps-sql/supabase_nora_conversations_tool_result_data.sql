-- Simpan snapshot data kartu tool result (NixFin/NixTrack/NixDate) per pesan
-- agar kartu UI tetap muncul setelah refresh / load history.
-- Format: array of { tool_name, app, args, result, card_mode: "single" | "list" }.
alter table if exists public.nora_conversations
  add column if not exists tool_result_data jsonb;