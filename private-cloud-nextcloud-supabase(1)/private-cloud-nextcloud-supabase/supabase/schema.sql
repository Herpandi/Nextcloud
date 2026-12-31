-- Jalankan seluruh SQL ini di Supabase Dashboard > SQL Editor.
create table if not exists public.cloud_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  storage_path text not null unique,
  size_bytes bigint not null default 0,
  content_type text not null default 'application/octet-stream',
  created_at timestamptz not null default now()
);

alter table public.cloud_files enable row level security;

drop policy if exists "Users can view their own files" on public.cloud_files;
create policy "Users can view their own files"
on public.cloud_files for select to authenticated
using (auth.uid() = owner_id);

-- Insert/delete metadata dilakukan Edge Function memakai service role setelah
-- memverifikasi JWT pengguna. Jangan buat policy publik untuk tabel ini.

create index if not exists cloud_files_owner_created_idx
on public.cloud_files(owner_id, created_at desc);
