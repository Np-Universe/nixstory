-- NixTask persistence — Supabase
-- Jalankan sekali di Supabase SQL Editor supaya task tersinkron antar perangkat.

create table if not exists public.tasks (
  id text primary key,
  title text not null,
  description text default '',
  due_date date,
  status text not null default 'To Do'
    check (status in ('To Do', 'In Progress', 'Done')),
  priority text not null default 'Sedang'
    check (priority in ('Tinggi', 'Sedang', 'Rendah')),
  category text not null default 'Proyek',
  subtasks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_tasks_due_date
  on public.tasks(due_date asc);

create index if not exists idx_tasks_status
  on public.tasks(status);

create index if not exists idx_tasks_created_at
  on public.tasks(created_at desc);

alter table public.tasks enable row level security;

drop policy if exists "public can manage tasks" on public.tasks;
create policy "public can manage tasks"
  on public.tasks
  for all
  to anon, authenticated
  using (true)
  with check (true);
