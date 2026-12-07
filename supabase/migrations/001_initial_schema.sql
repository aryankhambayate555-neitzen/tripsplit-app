-- TripSplit Initial Schema (Postgres + Supabase Auth + RLS + Realtime)
-- Run this entire script in the Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. Core tables
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  origin text not null check (char_length(trim(origin)) > 0),
  destination text not null check (char_length(trim(destination)) > 0),
  start_date date not null,
  end_date date not null,
  base_currency text not null default 'INR',
  join_code text not null unique,
  status text not null default 'active' check (status in ('active', 'closed')),
  created_by uuid not null references auth.users(id) on delete cascade,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_dates_valid check (end_date >= start_date)
);

create table if not exists public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null check (char_length(trim(display_name)) > 0),
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists trip_members_trip_user_uidx
  on public.trip_members (trip_id, user_id)
  where user_id is not null;

create table if not exists public.trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  stop_order integer not null check (stop_order >= 0),
  arrival_at timestamptz,
  departure_at timestamptz,
  stay_duration_minutes integer check (stay_duration_minutes is null or stay_duration_minutes >= 0),
  notes text not null default '',
  travel_mode_to_next text check (
    travel_mode_to_next is null or
    travel_mode_to_next in ('car', 'bus', 'train', 'flight', 'bike', 'walking')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trip_stops_order_unique unique (trip_id, stop_order) deferrable initially deferred
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  amount_paise bigint not null check (amount_paise > 0),
  category text not null check (
    category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')
  ),
  expense_date date not null,
  payer_member_id uuid not null references public.trip_members(id) on delete restrict,
  split_type text not null check (split_type in ('equal', 'exact')),
  is_fixed_cost boolean not null default false,
  admin_override boolean not null default false,
  version integer not null default 1,
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses(id) on delete cascade,
  member_id uuid not null references public.trip_members(id) on delete cascade,
  amount_paise bigint not null check (amount_paise >= 0),
  unique (expense_id, member_id)
);

-- Helpful indexes
create index if not exists trip_stops_trip_order_idx on public.trip_stops (trip_id, stop_order);
create index if not exists expenses_trip_date_idx on public.expenses (trip_id, expense_date desc);
create index if not exists expense_splits_expense_idx on public.expense_splits (expense_id);

-- 2. Updated-at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trips_set_updated_at on public.trips;
create trigger trips_set_updated_at
  before update on public.trips
  for each row execute function public.set_updated_at();

drop trigger if exists trip_stops_set_updated_at on public.trip_stops;
create trigger trip_stops_set_updated_at
  before update on public.trip_stops
  for each row execute function public.set_updated_at();

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

-- 3. Membership helper functions (SECURITY DEFINER avoids infinite RLS recursion)
create or replace function public.is_trip_member(p_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_trip_admin(p_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id and user_id = auth.uid() and role = 'admin'
  );
$$;

-- 4. Enable Row Level Security (RLS)
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_stops enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;

-- Trips policies
drop policy if exists "trips_select_members" on public.trips;
create policy "trips_select_members" on public.trips
  for select using (public.is_trip_member(id));

drop policy if exists "trips_insert_auth" on public.trips;
create policy "trips_insert_auth" on public.trips
  for insert with check (auth.uid() = created_by);

drop policy if exists "trips_update_admin" on public.trips;
create policy "trips_update_admin" on public.trips
  for update using (public.is_trip_admin(id))
  with check (public.is_trip_admin(id));

-- Trip members policies
drop policy if exists "trip_members_select_members" on public.trip_members;
create policy "trip_members_select_members" on public.trip_members
  for select using (public.is_trip_member(trip_id));

drop policy if exists "trip_members_insert_admin" on public.trip_members;
create policy "trip_members_insert_admin" on public.trip_members
  for insert with check (public.is_trip_admin(trip_id));

drop policy if exists "trip_members_update_admin" on public.trip_members;
create policy "trip_members_update_admin" on public.trip_members
  for update using (public.is_trip_admin(trip_id))
  with check (public.is_trip_admin(trip_id));

drop policy if exists "trip_members_delete_admin" on public.trip_members;
create policy "trip_members_delete_admin" on public.trip_members
  for delete using (public.is_trip_admin(trip_id));

-- Trip stops policies (collaborative for active trip members)
drop policy if exists "trip_stops_select_members" on public.trip_stops;
create policy "trip_stops_select_members" on public.trip_stops
  for select using (public.is_trip_member(trip_id));

drop policy if exists "trip_stops_modify_members" on public.trip_stops;
create policy "trip_stops_modify_members" on public.trip_stops
  for all using (public.is_trip_member(trip_id))
  with check (public.is_trip_member(trip_id));

-- Expenses policies (collaborative for trip members)
drop policy if exists "expenses_select_members" on public.expenses;
create policy "expenses_select_members" on public.expenses
  for select using (public.is_trip_member(trip_id));

drop policy if exists "expenses_modify_members" on public.expenses;
create policy "expenses_modify_members" on public.expenses
  for all using (public.is_trip_member(trip_id))
  with check (public.is_trip_member(trip_id));

-- Expense splits policies
drop policy if exists "expense_splits_select_members" on public.expense_splits;
create policy "expense_splits_select_members" on public.expense_splits
  for select using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id and public.is_trip_member(e.trip_id)
    )
  );

drop policy if exists "expense_splits_modify_members" on public.expense_splits;
create policy "expense_splits_modify_members" on public.expense_splits
  for all using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id and public.is_trip_member(e.trip_id)
    )
  )
  with check (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id and public.is_trip_member(e.trip_id)
    )
  );

-- 5. Atomic RPC Functions (prevent race conditions & enforce invariants)

-- Create trip + admin member + origin/destination stops in one transaction
create or replace function public.create_trip_with_defaults(
  p_name text,
  p_origin text,
  p_destination text,
  p_start_date date,
  p_end_date date,
  p_base_currency text,
  p_creator_name text,
  p_initial_mode text default 'train'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip_id uuid;
  v_code text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Generate unique 6-char uppercase code
  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.trips where join_code = v_code);
  end loop;

  insert into public.trips (name, origin, destination, start_date, end_date, base_currency, join_code, created_by)
  values (trim(p_name), trim(p_origin), trim(p_destination), p_start_date, p_end_date, upper(trim(p_base_currency)), v_code, v_user_id)
  returning id into v_trip_id;

  insert into public.trip_members (trip_id, user_id, display_name, role, joined_at)
  values (v_trip_id, v_user_id, coalesce(nullif(trim(p_creator_name), ''), 'Trip Admin'), 'admin', now());

  insert into public.trip_stops (trip_id, name, stop_order, travel_mode_to_next, notes)
  values
    (v_trip_id, trim(p_origin), 0, coalesce(p_initial_mode, 'train'), 'Trip starting point'),
    (v_trip_id, trim(p_destination), 1, null, 'Final destination');

  return v_trip_id;
end;
$$;

-- Preview trip info by join code before joining
create or replace function public.get_trip_preview_by_code(p_join_code text)
returns table (
  id uuid,
  name text,
  origin text,
  destination text,
  start_date date,
  end_date date,
  base_currency text,
  status text,
  member_count bigint
)
language sql
security definer
set search_path = public
as $$
  select
    t.id,
    t.name,
    t.origin,
    t.destination,
    t.start_date,
    t.end_date,
    t.base_currency,
    t.status,
    (select count(*) from public.trip_members m where m.trip_id = t.id) as member_count
  from public.trips t
  where upper(t.join_code) = upper(trim(p_join_code))
  limit 1;
$$;

-- Join an ongoing trip using its code (records joined_at automatically)
create or replace function public.join_trip_by_code(
  p_join_code text,
  p_display_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip public.trips%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_trip
  from public.trips
  where upper(join_code) = upper(trim(p_join_code))
  limit 1;

  if not found then
    raise exception 'Invalid trip join code';
  end if;

  if exists (
    select 1 from public.trip_members
    where trip_id = v_trip.id and user_id = v_user_id
  ) then
    return v_trip.id;
  end if;

  insert into public.trip_members (trip_id, user_id, display_name, role, joined_at)
  values (
    v_trip.id,
    v_user_id,
    coalesce(nullif(trim(p_display_name), ''), 'Traveler'),
    'member',
    now()
  );

  return v_trip.id;
end;
$$;

-- Atomically insert a stop at a specific position (supports inserting between any two stops)
create or replace function public.insert_trip_stop_at(
  p_trip_id uuid,
  p_name text,
  p_position integer,
  p_arrival_at timestamptz default null,
  p_departure_at timestamptz default null,
  p_stay_duration_minutes integer default null,
  p_notes text default '',
  p_travel_mode_to_next text default 'car'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max_order integer;
  v_pos integer;
  v_new_id uuid;
begin
  if not public.is_trip_member(p_trip_id) then
    raise exception 'Not authorized';
  end if;

  -- Serialize concurrent stop edits on this trip
  perform id from public.trip_stops where trip_id = p_trip_id for update;

  select coalesce(max(stop_order), -1) into v_max_order
  from public.trip_stops
  where trip_id = p_trip_id;

  v_pos := greatest(0, least(p_position, v_max_order + 1));

  -- Shift existing stops at or after v_pos
  update public.trip_stops
  set stop_order = stop_order + 1
  where trip_id = p_trip_id and stop_order >= v_pos;

  -- If inserted at the very end, make sure previous last stop has a travel mode
  if v_pos = v_max_order + 1 and v_max_order >= 0 then
    update public.trip_stops
    set travel_mode_to_next = coalesce(travel_mode_to_next, 'car')
    where trip_id = p_trip_id and stop_order = v_max_order;
  end if;

  insert into public.trip_stops (
    trip_id, name, stop_order, arrival_at, departure_at,
    stay_duration_minutes, notes, travel_mode_to_next
  )
  values (
    p_trip_id,
    trim(p_name),
    v_pos,
    p_arrival_at,
    p_departure_at,
    p_stay_duration_minutes,
    coalesce(p_notes, ''),
    case when v_pos = v_max_order + 1 then null else coalesce(p_travel_mode_to_next, 'car') end
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;

-- Atomically delete a stop and compact stop_order
create or replace function public.delete_trip_stop(
  p_trip_id uuid,
  p_stop_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_removed_order integer;
  v_count integer;
begin
  if not public.is_trip_member(p_trip_id) then
    raise exception 'Not authorized';
  end if;

  perform id from public.trip_stops where trip_id = p_trip_id for update;

  select count(*) into v_count from public.trip_stops where trip_id = p_trip_id;
  if v_count <= 2 then
    raise exception 'A route must have at least an origin and a destination';
  end if;

  select stop_order into v_removed_order
  from public.trip_stops
  where id = p_stop_id and trip_id = p_trip_id;

  if not found then
    return;
  end if;

  delete from public.trip_stops where id = p_stop_id;

  update public.trip_stops
  set stop_order = stop_order - 1
  where trip_id = p_trip_id and stop_order > v_removed_order;

  -- Ensure final stop has null travel_mode_to_next
  update public.trip_stops
  set travel_mode_to_next = null
  where trip_id = p_trip_id
    and stop_order = (select max(stop_order) from public.trip_stops where trip_id = p_trip_id);
end;
$$;

-- Atomically reorder all stops in a trip
create or replace function public.reorder_trip_stops(
  p_trip_id uuid,
  p_stop_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_idx integer;
  v_total integer := coalesce(array_length(p_stop_ids, 1), 0);
begin
  if not public.is_trip_member(p_trip_id) then
    raise exception 'Not authorized';
  end if;

  perform id from public.trip_stops where trip_id = p_trip_id for update;

  for v_idx in 1..v_total loop
    update public.trip_stops
    set
      stop_order = v_idx - 1,
      travel_mode_to_next = case
        when v_idx = v_total then null
        else coalesce(travel_mode_to_next, 'car')
      end
    where id = p_stop_ids[v_idx] and trip_id = p_trip_id;
  end loop;
end;
$$;

-- Atomically save (create or update) an expense and its exact splits
create or replace function public.save_expense_with_splits(
  p_trip_id uuid,
  p_expense_id uuid,
  p_title text,
  p_amount_paise bigint,
  p_category text,
  p_expense_date date,
  p_payer_member_id uuid,
  p_split_type text,
  p_is_fixed_cost boolean,
  p_admin_override boolean,
  p_notes text,
  p_splits jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expense_id uuid;
  v_sum bigint := 0;
  v_item jsonb;
begin
  if not public.is_trip_member(p_trip_id) then
    raise exception 'Not authorized';
  end if;

  if p_amount_paise <= 0 then
    raise exception 'Expense amount must be greater than zero';
  end if;

  for v_item in select * from jsonb_array_elements(p_splits) loop
    v_sum := v_sum + (v_item->>'amount_paise')::bigint;
  end loop;

  if v_sum <> p_amount_paise then
    raise exception 'Split amounts (%) do not match total amount (%)', v_sum, p_amount_paise;
  end if;

  if p_expense_id is null then
    insert into public.expenses (
      trip_id, title, amount_paise, category, expense_date,
      payer_member_id, split_type, is_fixed_cost, admin_override, notes, created_by
    )
    values (
      p_trip_id, trim(p_title), p_amount_paise, p_category, p_expense_date,
      p_payer_member_id, p_split_type, coalesce(p_is_fixed_cost, false),
      coalesce(p_admin_override, false), coalesce(p_notes, ''), auth.uid()
    )
    returning id into v_expense_id;
  else
    update public.expenses
    set
      title = trim(p_title),
      amount_paise = p_amount_paise,
      category = p_category,
      expense_date = p_expense_date,
      payer_member_id = p_payer_member_id,
      split_type = p_split_type,
      is_fixed_cost = coalesce(p_is_fixed_cost, false),
      admin_override = coalesce(p_admin_override, false),
      version = version + 1,
      notes = coalesce(p_notes, '')
    where id = p_expense_id and trip_id = p_trip_id
    returning id into v_expense_id;

    if v_expense_id is null then
      raise exception 'Expense not found';
    end if;

    delete from public.expense_splits where expense_id = v_expense_id;
  end if;

  insert into public.expense_splits (expense_id, member_id, amount_paise)
  select
    v_expense_id,
    (elem->>'member_id')::uuid,
    (elem->>'amount_paise')::bigint
  from jsonb_array_elements(p_splits) as elem;

  return v_expense_id;
end;
$$;

-- 6. Enable Realtime on collaborative tables
do $$
begin
  alter publication supabase_realtime add table public.trips;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.trip_members;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.trip_stops;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.expenses;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.expense_splits;
exception when duplicate_object then null;
end $$;
