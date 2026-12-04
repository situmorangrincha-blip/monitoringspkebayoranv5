-- Sales Monitor: satu tabel untuk semua data (per depo x tim x slot). Jalankan sekali di Supabase > SQL Editor.
create table if not exists public.slots (
  depot text not null,
  team text not null,            -- 'arjuna' | 'bima' | '*' (database SKU milik depo)
  slot text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (depot, team, slot)
);
-- Kunci aman: tabel hanya bisa dibaca/ditulis lewat Vercel Function (kunci rahasia). Browser tidak punya akses langsung.
alter table public.slots enable row level security;
