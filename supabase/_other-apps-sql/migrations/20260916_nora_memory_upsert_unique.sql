-- Pastikan nora_memory punya unique constraint (category, key).
-- Tanpa constraint ini, upsert client (persistExtractedMemories /
-- createPrivateMemory di src/lib/noraMemory.js, `onConflict: "category,key"`)
-- tidak bisa meng-update entry lama — malah selalu insert baris baru, yang
-- bikin satu topik terpecah jadi banyak entry kontradiktif.
--
-- Catatan: satu fakta/topik boleh pakai sekian key slug DIPERBOLEHKAN,
-- yang dilarang oleh constraint ini adalah (category, key) yang sama persis
-- muncul lebih dari sekali. Kalau di database masih ada duplikat
-- (category, key), bersihkan dulu manual sebelum constraint dipasang.
--
-- Idempotent: aman dijalankan walau constraint/index sudah ada.

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.nora_memory'::regclass
      and contype = 'u'
      and conname = 'nora_memory_category_key_unique'
  ) then
    alter table public.nora_memory
      add constraint nora_memory_category_key_unique unique (category, key);
  end if;
end $$;

create index if not exists idx_nora_memory_category_updated
  on public.nora_memory(category, updated_at desc);