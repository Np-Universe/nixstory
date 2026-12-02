-- NixDrive — Pustaka file & halaman share publik — Supabase
-- Jalankan sekali di Supabase SQL Editor.
-- Single-user app tanpa Supabase Auth -> RLS "allow all" (sama seperti semua tabel lain di project).
-- Konteks mixed storage: file kecil (wallpaper/gambar) di-upload ke bucket 'nixdrive';
-- file besar/program disimpan sebagai external link (storage_type = 'link', TIDAK di-upload).

-- ==========================================
-- 1) TABEL nixdrive_collections (kumpulan/folder)
-- ==========================================
create table if not exists public.nixdrive_collections (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  share_slug text not null unique,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_nixdrive_collections_share_slug
  on public.nixdrive_collections(share_slug);

alter table public.nixdrive_collections enable row level security;

drop policy if exists "public can manage nixdrive_collections" on public.nixdrive_collections;
create policy "public can manage nixdrive_collections"
  on public.nixdrive_collections
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- ==========================================
-- 2) TABEL nixdrive_items
-- ==========================================
create table if not exists public.nixdrive_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid references public.nixdrive_collections(id) on delete set null,
  name text not null,
  type text not null default 'other'
    check (type in ('wallpaper', 'program', 'other')),
  storage_type text not null default 'upload'
    check (storage_type in ('upload', 'link')),
  file_url text not null,
  thumbnail_url text,
  file_size bigint,
  share_slug text not null unique,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_nixdrive_items_collection_id
  on public.nixdrive_items(collection_id);
create index if not exists idx_nixdrive_items_share_slug
  on public.nixdrive_items(share_slug);
create index if not exists idx_nixdrive_items_created_at
  on public.nixdrive_items(created_at desc);

alter table public.nixdrive_items enable row level security;

drop policy if exists "public can manage nixdrive_items" on public.nixdrive_items;
create policy "public can manage nixdrive_items"
  on public.nixdrive_items
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- ==========================================
-- 3) STORAGE BUCKET 'nixdrive'
--    Public-read (dipakai halaman share publik).
--    Write/update/delete dijaga di lapisan UI (auth PIN NixoVerse 4554),
--    konsisten dengan seluruh tabel project yang memakai RLS "allow all"
--    karena ini aplikasi single-user tanpa Supabase Auth.
--    Batas upload: 50 MB per file (file besar harus pakai external link).
-- ==========================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nixdrive', 'nixdrive', true, 52428800, null)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public read: siapa pun bisa baca/melihat objek (halaman share publik).
drop policy if exists "nixdrive public read" on storage.objects;
create policy "nixdrive public read"
  on storage.objects for select
  using (bucket_id = 'nixdrive');

-- Write/update/delete: hanya dari aplikasi (di balik PIN NixoVerse).
drop policy if exists "nixdrive app write" on storage.objects;
create policy "nixdrive app write"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'nixdrive');

drop policy if exists "nixdrive app update" on storage.objects;
create policy "nixdrive app update"
  on storage.objects for update
  to anon, authenticated
  using (bucket_id = 'nixdrive')
  with check (bucket_id = 'nixdrive');

drop policy if exists "nixdrive app delete" on storage.objects;
create policy "nixdrive app delete"
  on storage.objects for delete
  to anon, authenticated
  using (bucket_id = 'nixdrive');