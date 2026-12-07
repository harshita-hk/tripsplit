-- Read-only RLS: a user sees a trip's rows only if they are a member. All writes go through RPCs.

grant usage on schema private to authenticated;

create function private.is_trip_member(p_trip uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.members m
    where m.trip_id = p_trip and m.user_id = (select auth.uid())
  );
$$;

create function private.is_expense_member(p_expense uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.expenses e
    join public.members m on m.trip_id = e.trip_id
    where e.id = p_expense and m.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_trip_member(uuid) from public, anon;
revoke all on function private.is_expense_member(uuid) from public, anon;
grant execute on function private.is_trip_member(uuid) to authenticated;
grant execute on function private.is_expense_member(uuid) to authenticated;

-- No direct writes for anyone; read-only for signed-in (incl. anonymous) users.
revoke all on public.trips, public.members, public.stops, public.expenses,
  public.expense_shares, public.settlements_paid, public.activity from anon, authenticated;
grant select on public.trips, public.members, public.stops, public.expenses,
  public.expense_shares, public.settlements_paid, public.activity to authenticated;

alter table public.trips enable row level security;
alter table public.members enable row level security;
alter table public.stops enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements_paid enable row level security;
alter table public.activity enable row level security;

create policy trips_select on public.trips for select to authenticated
  using (private.is_trip_member(id));
create policy members_select on public.members for select to authenticated
  using (private.is_trip_member(trip_id));
create policy stops_select on public.stops for select to authenticated
  using (private.is_trip_member(trip_id));
create policy expenses_select on public.expenses for select to authenticated
  using (private.is_trip_member(trip_id));
create policy expense_shares_select on public.expense_shares for select to authenticated
  using (private.is_expense_member(expense_id));
create policy settlements_paid_select on public.settlements_paid for select to authenticated
  using (private.is_trip_member(trip_id));
create policy activity_select on public.activity for select to authenticated
  using (private.is_trip_member(trip_id));

-- Realtime (respects the select policies above)
alter publication supabase_realtime add table
  public.trips, public.members, public.stops, public.expenses,
  public.expense_shares, public.settlements_paid, public.activity;
