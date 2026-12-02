-- NixFin pockets & transfers + pockets column for transactions — Supabase
-- Jalankan sekali di Supabase SQL Editor.
-- Single-user app tanpa Supabase Auth -> RLS "allow all" (sama seperti transactions).

-- ==========================================
-- 1) TABEL pockets
-- ==========================================
create table if not exists public.pockets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('utama', 'tabungan', 'custom')),
  icon text,
  color text,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.pockets enable row level security;

drop policy if exists "public can manage pockets" on public.pockets;
create policy "public can manage pockets"
  on public.pockets
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- ==========================================
-- 2) TABEL transfers
-- ==========================================
create table if not exists public.transfers (
  id uuid primary key default gen_random_uuid(),
  from_pocket_id uuid not null references public.pockets(id) on delete restrict,
  to_pocket_id uuid not null references public.pockets(id) on delete restrict,
  amount numeric not null check (amount > 0),
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_transfers_from_pocket
  on public.transfers(from_pocket_id);
create index if not exists idx_transfers_to_pocket
  on public.transfers(to_pocket_id);

alter table public.transfers enable row level security;

drop policy if exists "public can manage transfers" on public.transfers;
create policy "public can manage transfers"
  on public.transfers
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- ==========================================
-- 3) KOLOM pocket_id pada transactions (nullable dulu)
-- ==========================================
alter table public.transactions
  add column if not exists pocket_id uuid references public.pockets(id);

create index if not exists idx_transactions_pocket_id
  on public.transactions(pocket_id);

-- ==========================================
-- 4) SEED 2 pocket default
-- ==========================================
insert into public.pockets (name, type, icon, color)
select v.name, v.type, v.icon, v.color
from (values
  ('Saldo Utama', 'utama', '👛', '#8FD9C4'),
  ('Tabungan', 'tabungan', '🏦', '#F5D365')
) as v(name, type, icon, color)
where not exists (select 1 from public.pockets);

-- Map transaksi lama ke pocket "Saldo Utama"
-- (hanya transaksi yang belum punya pocket_id)
update public.transactions
set pocket_id = (
  select id from public.pockets where type = 'utama' order by created_at asc limit 1
)
where pocket_id is null;

-- ==========================================
-- 5) PENCEGAH: pocket default (utama/tabungan) tidak boleh dihapus
--    Sebagai pengaman di level DB, selain penanganan di UI.
-- ==========================================
create or replace function public.prevent_delete_protected_pocket()
returns trigger as $$
begin
  if old.type in ('utama', 'tabungan') then
    raise exception 'Pocket "%" bertipe % tidak boleh dihapus.', old.name, old.type;
  end if;
  return old;
end;
$$ language plpgsql;

drop trigger if exists trg_prevent_delete_protected_pocket on public.pockets;
create trigger trg_prevent_delete_protected_pocket
  before delete on public.pockets
  for each row
  execute function public.prevent_delete_protected_pocket();
