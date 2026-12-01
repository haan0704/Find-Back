-- FIND BACK: jalankan seluruh file ini di Supabase Dashboard > SQL Editor.
-- Skema awal untuk MVP. Tinjau ulang kebijakan sebelum dipakai secara luas.

create extension if not exists pgcrypto;

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  report_type text not null check (report_type in ('lost', 'found')),
  title text not null check (char_length(title) between 2 and 90),
  category text not null,
  description text not null check (char_length(description) between 10 and 1200),
  location text not null check (char_length(location) between 2 and 160),
  event_date date not null,
  photo_url text,
  status text not null default 'open' check (status in ('open', 'claimed', 'returned')),
  created_at timestamptz not null default now()
);

create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  claimant_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (char_length(message) between 10 and 700),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  unique (item_id, claimant_id)
);

create index if not exists items_created_at_idx on public.items (created_at desc);
create index if not exists items_search_idx on public.items (report_type, category, status);
create index if not exists claims_item_id_idx on public.claims (item_id);
create index if not exists claims_claimant_id_idx on public.claims (claimant_id);

alter table public.items enable row level security;
alter table public.claims enable row level security;

-- Laporan barang dapat dibaca publik, tetapi hanya pemilik yang boleh mengubah/menghapus.
drop policy if exists "items are public to read" on public.items;
create policy "items are public to read"
on public.items for select
using (true);

drop policy if exists "signed in users can create own item" on public.items;
create policy "signed in users can create own item"
on public.items for insert to authenticated
with check (auth.uid() = owner_id);

drop policy if exists "owners can update own item" on public.items;
create policy "owners can update own item"
on public.items for update to authenticated
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

drop policy if exists "owners can delete own item" on public.items;
create policy "owners can delete own item"
on public.items for delete to authenticated
using (auth.uid() = owner_id);

-- Klaim hanya dapat dibaca oleh pengaju atau pemilik laporan terkait.
drop policy if exists "claimant and item owner can read claim" on public.claims;
create policy "claimant and item owner can read claim"
on public.claims for select to authenticated
using (
  auth.uid() = claimant_id
  or exists (
    select 1 from public.items i
    where i.id = claims.item_id and i.owner_id = auth.uid()
  )
);

drop policy if exists "users can create claim for other open items" on public.claims;
create policy "users can create claim for other open items"
on public.claims for insert to authenticated
with check (
  auth.uid() = claimant_id
  and exists (
    select 1 from public.items i
    where i.id = claims.item_id
      and i.status = 'open'
      and i.owner_id <> auth.uid()
  )
);

drop policy if exists "item owners can review claims" on public.claims;
create policy "item owners can review claims"
on public.claims for update to authenticated
using (
  exists (
    select 1 from public.items i
    where i.id = claims.item_id and i.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.items i
    where i.id = claims.item_id and i.owner_id = auth.uid()
  )
);

-- Saat pemilik menyetujui klaim, status barang berubah menjadi claimed.
create or replace function public.set_item_claimed_after_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    update public.items set status = 'claimed' where id = new.item_id;
  end if;
  return new;
end;
$$;

drop trigger if exists claims_approval_updates_item on public.claims;
create trigger claims_approval_updates_item
after update of status on public.claims
for each row execute function public.set_item_claimed_after_approval();

-- Bucket foto laporan bersifat publik agar foto barang bisa dilihat di daftar.
-- Upload/update/delete dibatasi ke folder dengan nama user UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos', 'item-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "item photos are publicly readable" on storage.objects;
create policy "item photos are publicly readable"
on storage.objects for select
using (bucket_id = 'item-photos');

drop policy if exists "users upload to own item photo folder" on storage.objects;
create policy "users upload to own item photo folder"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'item-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "users update own item photos" on storage.objects;
create policy "users update own item photos"
on storage.objects for update to authenticated
using (
  bucket_id = 'item-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'item-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "users delete own item photos" on storage.objects;
create policy "users delete own item photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'item-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);
