-- =============================================================================
-- THE HUNT — Supabase Schema Migration (Hybrid Express + Supabase Architecture)
-- Project ref: xrzqpitjduszfzdejshc
--
-- REVIEW ONLY: Do not run automatically without owner approval.
-- Run this script in the Supabase SQL Editor when ready to provision tables,
-- Row Level Security (RLS) policies, and Supabase Realtime publications.
-- =============================================================================

-- 1. Helper trigger function for automatic updated_at timestamps
create or replace function public.set_hunt_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Private Co-op Rooms table
create table if not exists public.coop_rooms (
  room_code text primary key,
  is_private boolean not null default true,
  host_uid uuid,
  phase text not null default 'lobby'
    check (phase in ('lobby', 'playing', 'gameover', 'victory')),
  max_players integer not null default 8
    check (max_players between 2 and 8),
  start_level integer not null default 0
    check (start_level between 0 and 9),
  current_level integer not null default 0
    check (current_level between 0 and 9),
  level_seed bigint not null default 1,
  level_enemy_assignments jsonb not null default '{}'::jsonb,
  solved_puzzle_indices integer[] not null default '{}',
  exit_unlocked boolean not null default false,
  collected_items integer[] not null default '{}',
  collected_cups integer[] not null default '{}',
  collected_redbulls integer[] not null default '{}',
  collected_bandages integer[] not null default '{}',
  collected_specials text[] not null default '{}',
  elapsed_seconds real not null default 0,
  total_collected_all_levels integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_coop_rooms_updated_at on public.coop_rooms;
create trigger trg_coop_rooms_updated_at
before update on public.coop_rooms
for each row execute function public.set_hunt_updated_at();

create index if not exists idx_coop_rooms_updated_at
  on public.coop_rooms (updated_at desc);

-- 3. Room Players Roster & Per-Player Co-op State
create table if not exists public.coop_room_players (
  id uuid primary key,
  room_code text not null references public.coop_rooms(room_code) on delete cascade,
  user_uid uuid,
  display_name text not null,
  skin text not null default 'hazmat'
    check (skin in ('hazmat', 'medic', 'scout', 'engineer')),
  is_host boolean not null default false,
  ready boolean not null default false,
  connected boolean not null default true,
  status text not null default 'alive'
    check (status in ('alive', 'downed', 'eliminated')),
  bandages integer not null default 0,
  downed_seconds_left real not null default 0,
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_coop_room_players_updated_at on public.coop_room_players;
create trigger trg_coop_room_players_updated_at
before update on public.coop_room_players
for each row execute function public.set_hunt_updated_at();

create index if not exists idx_coop_room_players_room_code
  on public.coop_room_players (room_code);

create index if not exists idx_coop_room_players_user_uid
  on public.coop_room_players (user_uid);

-- 4. Enable Row Level Security (RLS)
alter table public.coop_rooms enable row level security;
alter table public.coop_room_players enable row level security;

-- Rooms policies (Anonymous Auth & authenticated players)
drop policy if exists "coop_rooms_select_auth" on public.coop_rooms;
create policy "coop_rooms_select_auth"
  on public.coop_rooms
  for select
  to authenticated
  using (true);

drop policy if exists "coop_rooms_insert_host" on public.coop_rooms;
create policy "coop_rooms_insert_host"
  on public.coop_rooms
  for insert
  to authenticated
  with check (host_uid = auth.uid());

drop policy if exists "coop_rooms_update_host" on public.coop_rooms;
create policy "coop_rooms_update_host"
  on public.coop_rooms
  for update
  to authenticated
  using (host_uid = auth.uid())
  with check (host_uid = auth.uid());

drop policy if exists "coop_rooms_delete_host" on public.coop_rooms;
create policy "coop_rooms_delete_host"
  on public.coop_rooms
  for delete
  to authenticated
  using (host_uid = auth.uid());

-- Room players policies (player owns own row; host can sync/kick players in room)
drop policy if exists "coop_room_players_select_auth" on public.coop_room_players;
create policy "coop_room_players_select_auth"
  on public.coop_room_players
  for select
  to authenticated
  using (true);

drop policy if exists "coop_room_players_insert_self" on public.coop_room_players;
create policy "coop_room_players_insert_self"
  on public.coop_room_players
  for insert
  to authenticated
  with check (user_uid = auth.uid());

drop policy if exists "coop_room_players_update_self_or_host" on public.coop_room_players;
create policy "coop_room_players_update_self_or_host"
  on public.coop_room_players
  for update
  to authenticated
  using (
    user_uid = auth.uid()
    or exists (
      select 1 from public.coop_rooms r
      where r.room_code = coop_room_players.room_code
        and r.host_uid = auth.uid()
    )
  )
  with check (
    user_uid = auth.uid()
    or exists (
      select 1 from public.coop_rooms r
      where r.room_code = coop_room_players.room_code
        and r.host_uid = auth.uid()
    )
  );

drop policy if exists "coop_room_players_delete_self_or_host" on public.coop_room_players;
create policy "coop_room_players_delete_self_or_host"
  on public.coop_room_players
  for delete
  to authenticated
  using (
    user_uid = auth.uid()
    or exists (
      select 1 from public.coop_rooms r
      where r.room_code = coop_room_players.room_code
        and r.host_uid = auth.uid()
    )
  );

-- 5. Enable Supabase Realtime synchronization for rooms & roster
alter table public.coop_rooms replica identity full;
alter table public.coop_room_players replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'coop_rooms'
  ) then
    alter publication supabase_realtime add table public.coop_rooms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'coop_room_players'
  ) then
    alter publication supabase_realtime add table public.coop_room_players;
  end if;
end $$;
