-- NORA Vault — catatan markdown dengan wiki-link [[...]] ala Obsidian.
-- Data terpisah dari nora_memory & NixNotes; RLS permisif (anon) meniru pola nora_memory.
-- Jalankan sekali di Supabase SQL Editor.
--
-- KNOWN LIMITATION (auth):
-- Sama seperti nora_memory: dashboard privat NixoVerse pakai gate localStorage
-- `nix_auth`, query berjalan dengan anon key. RLS di sini sengaja longgar
-- sebelum migrasi ke Supabase Auth.

-- 1. Tabel vault
create table if not exists public.nora_vault (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  content text not null default '',
  tags text[] not null default '{}',
  source text not null default 'user_create'
    check (source in ('user_create', 'nora_chat', 'memory_migration')),
  source_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_nora_vault_slug
  on public.nora_vault(slug);

create index if not exists idx_nora_vault_updated
  on public.nora_vault(updated_at desc);

create index if not exists idx_nora_vault_tags
  on public.nora_vault using gin(tags);

-- 2. Tabel links (edges [[link]])
create table if not exists public.nora_vault_links (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.nora_vault(id) on delete cascade,
  target_slug text not null,
  label text not null default '',
  created_at timestamptz not null default now(),
  unique(source_id, target_slug)
);

create index if not exists idx_vault_links_source
  on public.nora_vault_links(source_id);

create index if not exists idx_vault_links_target
  on public.nora_vault_links(target_slug);

-- 3. RLS (permisif — anon, meniru nora_memory)
alter table public.nora_vault enable row level security;
alter table public.nora_vault_links enable row level security;

drop policy if exists "private can manage nora vault" on public.nora_vault;
create policy "private can manage nora vault"
  on public.nora_vault
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "private can manage nora vault links" on public.nora_vault_links;
create policy "private can manage nora vault links"
  on public.nora_vault_links
  for all
  to anon, authenticated
  using (true)
  with check (true);