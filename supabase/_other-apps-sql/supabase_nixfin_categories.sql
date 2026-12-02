-- NixFin categories seed + RLS policy — Supabase
-- Jalankan sekali di Supabase SQL Editor supaya tabel categories NixFin terisi
-- kategori dasar income & expense beserta policy agar aplikasi bisa membaca/menulis.

alter table public.categories enable row level security;

drop policy if exists "public can manage categories" on public.categories;
create policy "public can manage categories"
  on public.categories
  for all
  to anon, authenticated
  using (true)
  with check (true);

insert into public.categories (id, name, user_id, type, icon, color)
select v.id::uuid, v.name, u.id, v.type, v.icon, v.color
from (values
  ('00000000-0000-4000-a001-000000000001', 'Makanan & Minuman', 'expense', '🍜', '#E8B8B0'),
  ('00000000-0000-4000-a001-000000000002', 'Jajan & Kopi', 'expense', '☕', '#F5D365'),
  ('00000000-0000-4000-a001-000000000003', 'Rokok & Vape', 'expense', '🚬', '#C3B8E8'),
  ('00000000-0000-4000-a001-000000000004', 'Internet & Wi-Fi', 'expense', '🌐', '#7ED4E6'),
  ('00000000-0000-4000-a001-000000000005', 'Pulsa & Paket Data', 'expense', '📱', '#8FD9C4'),
  ('00000000-0000-4000-a001-000000000006', 'Bensin & Transportasi', 'expense', '🛵', '#E8B8B0'),
  ('00000000-0000-4000-a001-000000000007', 'Belanja & Minimarket', 'expense', '🛒', '#EDE6D6'),
  ('00000000-0000-4000-a001-000000000008', 'Listrik & Utilitas', 'expense', '⚡', '#F5D365'),
  ('00000000-0000-4000-a001-000000000009', 'Software & Subscription', 'expense', '💻', '#8FD9C4'),
  ('00000000-0000-4000-a001-00000000000a', 'Gear & Storage Editing', 'expense', '🎧', '#7ED4E6'),
  ('00000000-0000-4000-a001-00000000000b', 'Game, Streaming & Hiburan', 'expense', '🎮', '#C3B8E8'),
  ('00000000-0000-4000-a001-00000000000c', 'Kesehatan & Obat', 'expense', '💊', '#8FD9C4'),
  ('00000000-0000-4000-a001-00000000000d', 'Pakaian & Lifestyle', 'expense', '👕', '#EDE6D6'),
  ('00000000-0000-4000-a001-00000000000e', 'Sedekah & Donasi', 'expense', '🤲', '#8FD9C4'),
  ('00000000-0000-4000-a001-00000000000f', 'Pengeluaran Lainnya', 'expense', '🏷️', '#a1a1aa'),
  ('00000000-0000-4000-a001-000000000010', 'Freelance Editor', 'income', '🎬', '#7ED4E6'),
  ('00000000-0000-4000-a001-000000000011', 'Gaji & Honor', 'income', '💼', '#8FD9C4'),
  ('00000000-0000-4000-a001-000000000012', 'Bonus & Tip Klien', 'income', '🎁', '#F5D365'),
  ('00000000-0000-4000-a001-000000000013', 'Investasi & Pasif', 'income', '📈', '#C3B8E8'),
  ('00000000-0000-4000-a001-000000000014', 'Pemasukan Lainnya', 'income', '💵', '#EDE6D6')
) as v(id, name, type, icon, color)
cross join (select id from auth.users order by created_at asc limit 1) u
where not exists (select 1 from public.categories);