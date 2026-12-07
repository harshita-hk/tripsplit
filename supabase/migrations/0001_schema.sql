-- TripSplit schema. All money is integer minor units (paise).

create schema if not exists private;

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  origin text not null,
  destination text not null,
  start_date date not null,
  end_date date not null,
  currency char(3) not null default 'INR',
  join_code text not null unique,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  check (end_date >= start_date)
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (length(btrim(display_name)) > 0),
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  color text not null default '#6366F1',
  unique (trip_id, user_id)
);
create index members_trip_id_idx on public.members (trip_id);
create index members_user_id_idx on public.members (user_id);

create table public.stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  position double precision not null,
  name text not null check (length(btrim(name)) > 0),
  lat double precision,
  lng double precision,
  arrive_at timestamptz,
  depart_at timestamptz,
  notes text,
  mode_from_prev text check (mode_from_prev in ('car', 'bus', 'train', 'flight', 'bike', 'walk')),
  suggestions jsonb,
  version int not null default 1,
  updated_at timestamptz not null default now()
);
create index stops_trip_position_idx on public.stops (trip_id, position);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  amount_minor bigint not null check (amount_minor > 0),
  category text not null check (category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')),
  spent_on date not null,
  paid_by uuid not null references public.members (id),
  split_type text not null check (split_type in ('equal', 'exact')),
  is_fixed boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index expenses_trip_id_idx on public.expenses (trip_id);
create index expenses_paid_by_idx on public.expenses (paid_by);

create table public.expense_shares (
  expense_id uuid not null references public.expenses (id) on delete cascade,
  member_id uuid not null references public.members (id),
  amount_minor bigint not null check (amount_minor >= 0),
  primary key (expense_id, member_id)
);
create index expense_shares_member_id_idx on public.expense_shares (member_id);

create table public.settlements_paid (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  from_member uuid not null references public.members (id),
  to_member uuid not null references public.members (id),
  amount_minor bigint not null check (amount_minor > 0),
  paid_at timestamptz not null default now(),
  check (from_member <> to_member)
);
create index settlements_paid_trip_id_idx on public.settlements_paid (trip_id);
create index settlements_paid_from_idx on public.settlements_paid (from_member);
create index settlements_paid_to_idx on public.settlements_paid (to_member);

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  actor uuid references public.members (id) on delete set null,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
create index activity_trip_at_idx on public.activity (trip_id, at desc);
create index activity_actor_idx on public.activity (actor);
