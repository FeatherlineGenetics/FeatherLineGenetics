create table if not exists public.bird_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Unnamed bird',
  species text not null default 'Other',
  mutation text default '',
  photo text default '',
  created_at timestamptz not null default now()
);

alter table public.bird_profiles enable row level security;

drop policy if exists "Users can view their own bird profiles" on public.bird_profiles;
create policy "Users can view their own bird profiles"
on public.bird_profiles
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can add their own bird profiles" on public.bird_profiles;
create policy "Users can add their own bird profiles"
on public.bird_profiles
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own bird profiles" on public.bird_profiles;
create policy "Users can update their own bird profiles"
on public.bird_profiles
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own bird profiles" on public.bird_profiles;
create policy "Users can delete their own bird profiles"
on public.bird_profiles
for delete
to authenticated
using (auth.uid() = user_id);

create index if not exists bird_profiles_user_id_created_at_idx
on public.bird_profiles (user_id, created_at desc);
