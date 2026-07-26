create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.messages
add column if not exists sender_id uuid references auth.users(id) on delete cascade,
add column if not exists receiver_id uuid references auth.users(id) on delete cascade,
add column if not exists body text not null default '',
add column if not exists read_at timestamptz,
add column if not exists created_at timestamptz not null default now();

alter table public.messages enable row level security;

drop policy if exists "Users can read messages they sent or received" on public.messages;
create policy "Users can read messages they sent or received"
on public.messages
for select
to authenticated
using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "Users can send messages as themselves" on public.messages;
create policy "Users can send messages as themselves"
on public.messages
for insert
to authenticated
with check (auth.uid() = sender_id and auth.uid() <> receiver_id);

drop policy if exists "Receivers can mark messages read" on public.messages;
create policy "Receivers can mark messages read"
on public.messages
for update
to authenticated
using (auth.uid() = receiver_id)
with check (auth.uid() = receiver_id);

drop policy if exists "Users can delete their own messages" on public.messages;
create policy "Users can delete their own messages"
on public.messages
for delete
to authenticated
using (auth.uid() = sender_id or auth.uid() = receiver_id);

create index if not exists messages_sender_created_idx
on public.messages (sender_id, created_at desc);

create index if not exists messages_receiver_created_idx
on public.messages (receiver_id, created_at desc);
