-- Transactional RPCs. All SECURITY DEFINER with empty search_path; membership checked via auth.uid().
-- Errors are raised as P0001 with message = one of:
--   conflict | not_admin | not_member | ineligible | sum_mismatch | trip_closed | not_found | invalid

-- ---------- private helpers ----------

create function private.local_day(p_ts timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$ select (p_ts at time zone 'Asia/Kolkata')::date $$;

-- Mirrors src/lib/money/eligibility.ts isActiveOn (fixed costs use the same rule).
create function private.member_active_on(p_joined timestamptz, p_left timestamptz, p_day date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select private.local_day(p_joined) <= p_day
     and (p_left is null or private.local_day(p_left) > p_day)
$$;

create function private.caller_member(p_trip uuid)
returns public.members
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v public.members;
begin
  select * into v from public.members
   where trip_id = p_trip and user_id = (select auth.uid());
  if not found then raise exception 'not_member'; end if;
  return v;
end $$;

create function private.require_admin(p_trip uuid)
returns public.members
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v public.members;
begin
  v := private.caller_member(p_trip);
  if v.role <> 'admin' then raise exception 'not_admin'; end if;
  return v;
end $$;

create function private.require_open(p_trip uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.trips where id = p_trip) then raise exception 'not_found'; end if;
  if exists (select 1 from public.trips where id = p_trip and status = 'closed') then
    raise exception 'trip_closed';
  end if;
end $$;

create function private.log_activity(p_trip uuid, p_actor uuid, p_kind text, p_payload jsonb)
returns void
language sql
security definer
set search_path = ''
as $$ insert into public.activity (trip_id, actor, kind, payload) values (p_trip, p_actor, p_kind, p_payload) $$;

-- ---------- trips & members ----------

create function public.create_trip(
  p_name text, p_origin text, p_destination text,
  p_start date, p_end date, p_currency text, p_display_name text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_trip uuid;
  v_member uuid;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if v_uid is null then raise exception 'not_member'; end if;
  if coalesce(btrim(p_name), '') = '' or coalesce(btrim(p_display_name), '') = ''
     or p_start is null or p_end is null or p_end < p_start then
    raise exception 'invalid';
  end if;
  loop
    select string_agg(substr(v_alphabet, 1 + floor(random() * 32)::int, 1), '')
      into v_code from generate_series(1, 6);
    exit when not exists (select 1 from public.trips where join_code = v_code);
  end loop;

  insert into public.trips (name, origin, destination, start_date, end_date, currency, join_code, created_by)
  values (btrim(p_name), p_origin, p_destination, p_start, p_end, upper(coalesce(p_currency, 'INR')), v_code, v_uid)
  returning id into v_trip;

  insert into public.members (trip_id, user_id, display_name, role, color)
  values (v_trip, v_uid, btrim(p_display_name), 'admin', '#6366F1')
  returning id into v_member;

  insert into public.stops (trip_id, position, name, mode_from_prev) values
    (v_trip, 1, p_origin, null),
    (v_trip, 2, p_destination, 'car');

  perform private.log_activity(v_trip, v_member, 'trip_created', jsonb_build_object('name', p_name));
  return v_trip;
end $$;

create function public.join_trip(p_code text, p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_trip public.trips;
  v_member uuid;
  v_colors constant text[] := array['#6366F1', '#EC4899', '#14B8A6', '#F59E0B'];
  v_count int;
begin
  if v_uid is null then raise exception 'not_member'; end if;
  select * into v_trip from public.trips where join_code = upper(btrim(p_code));
  if not found then raise exception 'not_found'; end if;

  -- idempotent per user
  if exists (select 1 from public.members where trip_id = v_trip.id and user_id = v_uid) then
    return v_trip.id;
  end if;
  if v_trip.status = 'closed' then raise exception 'trip_closed'; end if;
  if coalesce(btrim(p_display_name), '') = '' then raise exception 'invalid'; end if;

  select count(*) into v_count from public.members where trip_id = v_trip.id;
  insert into public.members (trip_id, user_id, display_name, role, joined_at, color)
  values (v_trip.id, v_uid, btrim(p_display_name), 'member', now(), v_colors[1 + (v_count % 4)])
  on conflict (trip_id, user_id) do nothing
  returning id into v_member;

  if v_member is not null then
    perform private.log_activity(v_trip.id, v_member, 'member_joined', jsonb_build_object('name', p_display_name));
  end if;
  return v_trip.id;
end $$;

create function public.set_member_left(p_member uuid, p_left_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_trip uuid; v_admin public.members;
begin
  select trip_id into v_trip from public.members where id = p_member;
  if not found then raise exception 'not_found'; end if;
  v_admin := private.require_admin(v_trip);
  update public.members set left_at = p_left_at where id = p_member;
  perform private.log_activity(v_trip, v_admin.id,
    case when p_left_at is null then 'member_returned' else 'member_left' end,
    jsonb_build_object('member', p_member, 'left_at', p_left_at));
end $$;

create function public.set_member_role(p_member uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_trip uuid; v_admin public.members;
begin
  if p_role not in ('admin', 'member') then raise exception 'invalid'; end if;
  select trip_id into v_trip from public.members where id = p_member;
  if not found then raise exception 'not_found'; end if;
  v_admin := private.require_admin(v_trip);
  update public.members set role = p_role where id = p_member;
  if not exists (select 1 from public.members where trip_id = v_trip and role = 'admin') then
    raise exception 'invalid'; -- a trip must keep at least one admin (rolls back)
  end if;
  perform private.log_activity(v_trip, v_admin.id, 'role_changed',
    jsonb_build_object('member', p_member, 'role', p_role));
end $$;

create function public.add_guest_member(p_trip uuid, p_name text, p_joined_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_admin public.members; v_id uuid; v_count int;
  v_colors constant text[] := array['#6366F1', '#EC4899', '#14B8A6', '#F59E0B'];
begin
  v_admin := private.require_admin(p_trip);
  if coalesce(btrim(p_name), '') = '' then raise exception 'invalid'; end if;
  select count(*) into v_count from public.members where trip_id = p_trip;
  insert into public.members (trip_id, user_id, display_name, role, joined_at, color)
  values (p_trip, null, btrim(p_name), 'member', coalesce(p_joined_at, now()), v_colors[1 + (v_count % 4)])
  returning id into v_id;
  perform private.log_activity(p_trip, v_admin.id, 'guest_added', jsonb_build_object('name', p_name));
  return v_id;
end $$;

-- ---------- stops ----------

create function public.upsert_stop(
  p_trip uuid, p_id uuid, p_name text, p_position double precision,
  p_arrive timestamptz, p_depart timestamptz, p_notes text, p_mode text,
  p_lat double precision, p_lng double precision, p_version int
) returns public.stops
language plpgsql
security definer
set search_path = ''
as $$
declare v_caller public.members; v_stop public.stops;
begin
  v_caller := private.caller_member(p_trip);
  perform private.require_open(p_trip);
  if coalesce(btrim(p_name), '') = '' then raise exception 'invalid'; end if;
  if p_mode is not null and p_mode not in ('car', 'bus', 'train', 'flight', 'bike', 'walk') then
    raise exception 'invalid';
  end if;

  if p_id is null then
    insert into public.stops (trip_id, position, name, lat, lng, arrive_at, depart_at, notes, mode_from_prev)
    values (
      p_trip,
      coalesce(p_position, (select coalesce(max(position), 0) + 1 from public.stops where trip_id = p_trip)),
      btrim(p_name), p_lat, p_lng, p_arrive, p_depart, p_notes, p_mode)
    returning * into v_stop;
    perform private.log_activity(p_trip, v_caller.id, 'stop_added', jsonb_build_object('name', p_name));
    return v_stop;
  end if;

  if p_version is null then raise exception 'invalid'; end if;
  select * into v_stop from public.stops where id = p_id and trip_id = p_trip for update;
  if not found then raise exception 'not_found'; end if;
  if v_stop.version <> p_version then raise exception 'conflict'; end if;

  update public.stops set
    name = btrim(p_name),
    position = coalesce(p_position, position),
    lat = p_lat, lng = p_lng,
    arrive_at = p_arrive, depart_at = p_depart, notes = p_notes,
    mode_from_prev = p_mode,
    version = version + 1, updated_at = now()
  where id = p_id
  returning * into v_stop;
  perform private.log_activity(p_trip, v_caller.id, 'stop_updated', jsonb_build_object('name', p_name));
  return v_stop;
end $$;

create function public.delete_stop(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_stop public.stops; v_caller public.members;
begin
  select * into v_stop from public.stops where id = p_id;
  if not found then raise exception 'not_found'; end if;
  v_caller := private.caller_member(v_stop.trip_id);
  perform private.require_open(v_stop.trip_id);
  if (select count(*) from public.stops where trip_id = v_stop.trip_id) <= 2 then
    raise exception 'invalid'; -- origin and destination must remain
  end if;
  delete from public.stops where id = p_id;
  perform private.log_activity(v_stop.trip_id, v_caller.id, 'stop_deleted', jsonb_build_object('name', v_stop.name));
end $$;

create function public.renormalise_stops(p_trip uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.caller_member(p_trip);
  perform private.require_open(p_trip);
  update public.stops s set position = r.rn
  from (
    select id, row_number() over (order by position, id) as rn
    from public.stops where trip_id = p_trip
  ) r
  where s.id = r.id and s.position <> r.rn;
end $$;

-- ---------- expenses ----------

-- p_shares: [{member_id, amount}] for exact; [{member_id}] for equal.
-- Equal split mirrors src/lib/money/split.ts equalSplit: sort by member id (text, byte order),
-- base = floor(total/n), first (total mod n) members get +1.
create function public.save_expense(
  p_trip uuid, p_id uuid, p_title text, p_amount bigint, p_category text,
  p_spent_on date, p_paid_by uuid, p_split_type text, p_is_fixed boolean,
  p_shares jsonb, p_version int
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller public.members;
  v_exp public.expenses;
  v_id uuid;
  v_ids uuid[];
  v_n int;
  v_sum numeric;
begin
  v_caller := private.caller_member(p_trip);
  perform private.require_open(p_trip);

  if coalesce(btrim(p_title), '') = '' or p_amount is null or p_amount <= 0
     or p_category not in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')
     or p_split_type not in ('equal', 'exact') or p_spent_on is null
     or p_shares is null or jsonb_typeof(p_shares) <> 'array' or jsonb_array_length(p_shares) = 0 then
    raise exception 'invalid';
  end if;
  if not exists (select 1 from public.members where id = p_paid_by and trip_id = p_trip) then
    raise exception 'invalid';
  end if;

  select array_agg((e ->> 'member_id')::uuid) into v_ids from jsonb_array_elements(p_shares) e;
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n = 0 or (select count(distinct x) from unnest(v_ids) x) <> v_n
     or (select count(*) from public.members where id = any (v_ids) and trip_id = p_trip) <> v_n then
    raise exception 'invalid';
  end if;

  -- only admins may include members who were not active on the expense date
  if v_caller.role <> 'admin' and exists (
    select 1 from public.members m
    where m.id = any (v_ids) and not private.member_active_on(m.joined_at, m.left_at, p_spent_on)
  ) then
    raise exception 'ineligible';
  end if;

  if p_split_type = 'exact' then
    if exists (
      select 1 from jsonb_array_elements(p_shares) e
      where jsonb_typeof(e -> 'amount') <> 'number'
         or (e ->> 'amount')::numeric <> trunc((e ->> 'amount')::numeric)
         or (e ->> 'amount')::numeric < 0
    ) then
      raise exception 'invalid';
    end if;
    select sum((e ->> 'amount')::numeric) into v_sum from jsonb_array_elements(p_shares) e;
    if v_sum <> p_amount then raise exception 'sum_mismatch'; end if;
  end if;

  if p_id is null then
    insert into public.expenses (trip_id, title, amount_minor, category, spent_on, paid_by, split_type, is_fixed, created_by)
    values (p_trip, btrim(p_title), p_amount, p_category, p_spent_on, p_paid_by, p_split_type, coalesce(p_is_fixed, false), (select auth.uid()))
    returning id into v_id;
  else
    if p_version is null then raise exception 'invalid'; end if;
    select * into v_exp from public.expenses
     where id = p_id and trip_id = p_trip and deleted_at is null for update;
    if not found then raise exception 'not_found'; end if;
    if v_exp.version <> p_version then raise exception 'conflict'; end if;
    update public.expenses set
      title = btrim(p_title), amount_minor = p_amount, category = p_category,
      spent_on = p_spent_on, paid_by = p_paid_by, split_type = p_split_type,
      is_fixed = coalesce(p_is_fixed, false), version = version + 1, updated_at = now()
    where id = p_id;
    delete from public.expense_shares where expense_id = p_id;
    v_id := p_id;
  end if;

  if p_split_type = 'equal' then
    insert into public.expense_shares (expense_id, member_id, amount_minor)
    select v_id, t.id,
           (p_amount / v_n) + case when t.rn <= (p_amount % v_n) then 1 else 0 end
    from (
      select x as id, row_number() over (order by x::text collate "C") as rn from unnest(v_ids) x
    ) t;
  else
    insert into public.expense_shares (expense_id, member_id, amount_minor)
    select v_id, (e ->> 'member_id')::uuid, (e ->> 'amount')::numeric::bigint
    from jsonb_array_elements(p_shares) e;
  end if;

  perform private.log_activity(p_trip, v_caller.id,
    case when p_id is null then 'expense_added' else 'expense_updated' end,
    jsonb_build_object('id', v_id, 'title', p_title, 'amount_minor', p_amount));
  return v_id;
end $$;

create function public.delete_expense(p_id uuid, p_version int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_exp public.expenses; v_caller public.members;
begin
  select * into v_exp from public.expenses where id = p_id and deleted_at is null for update;
  if not found then raise exception 'not_found'; end if;
  v_caller := private.caller_member(v_exp.trip_id);
  perform private.require_open(v_exp.trip_id);
  if p_version is null or v_exp.version <> p_version then raise exception 'conflict'; end if;
  update public.expenses set deleted_at = now(), version = version + 1, updated_at = now() where id = p_id;
  perform private.log_activity(v_exp.trip_id, v_caller.id, 'expense_deleted',
    jsonb_build_object('id', p_id, 'title', v_exp.title));
end $$;

-- ---------- closing & payments ----------

create function public.close_trip(p_trip uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_admin public.members;
begin
  v_admin := private.require_admin(p_trip);
  update public.trips set status = 'closed', closed_at = now() where id = p_trip;
  perform private.log_activity(p_trip, v_admin.id, 'trip_closed', '{}'::jsonb);
end $$;

create function public.reopen_trip(p_trip uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_admin public.members;
begin
  v_admin := private.require_admin(p_trip);
  update public.trips set status = 'open', closed_at = null where id = p_trip;
  perform private.log_activity(p_trip, v_admin.id, 'trip_reopened', '{}'::jsonb);
end $$;

-- Allowed on closed trips (settling up happens after closing).
create function public.record_payment(p_trip uuid, p_from uuid, p_to uuid, p_amount bigint)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_caller public.members; v_id uuid;
begin
  v_caller := private.caller_member(p_trip);
  if p_amount is null or p_amount <= 0 or p_from = p_to
     or (select count(*) from public.members where id in (p_from, p_to) and trip_id = p_trip) <> 2 then
    raise exception 'invalid';
  end if;
  insert into public.settlements_paid (trip_id, from_member, to_member, amount_minor)
  values (p_trip, p_from, p_to, p_amount) returning id into v_id;
  perform private.log_activity(p_trip, v_caller.id, 'payment_recorded',
    jsonb_build_object('from', p_from, 'to', p_to, 'amount_minor', p_amount));
  return v_id;
end $$;

-- ---------- grants: RPCs callable by signed-in (incl. anonymous) users only ----------

revoke all on function
  private.local_day(timestamptz),
  private.member_active_on(timestamptz, timestamptz, date),
  private.caller_member(uuid),
  private.require_admin(uuid),
  private.require_open(uuid),
  private.log_activity(uuid, uuid, text, jsonb)
from public, anon, authenticated;

revoke all on function
  public.create_trip(text, text, text, date, date, text, text),
  public.join_trip(text, text),
  public.set_member_left(uuid, timestamptz),
  public.set_member_role(uuid, text),
  public.add_guest_member(uuid, text, timestamptz),
  public.upsert_stop(uuid, uuid, text, double precision, timestamptz, timestamptz, text, text, double precision, double precision, int),
  public.delete_stop(uuid),
  public.renormalise_stops(uuid),
  public.save_expense(uuid, uuid, text, bigint, text, date, uuid, text, boolean, jsonb, int),
  public.delete_expense(uuid, int),
  public.close_trip(uuid),
  public.reopen_trip(uuid),
  public.record_payment(uuid, uuid, uuid, bigint)
from public, anon;

grant execute on function
  public.create_trip(text, text, text, date, date, text, text),
  public.join_trip(text, text),
  public.set_member_left(uuid, timestamptz),
  public.set_member_role(uuid, text),
  public.add_guest_member(uuid, text, timestamptz),
  public.upsert_stop(uuid, uuid, text, double precision, timestamptz, timestamptz, text, text, double precision, double precision, int),
  public.delete_stop(uuid),
  public.renormalise_stops(uuid),
  public.save_expense(uuid, uuid, text, bigint, text, date, uuid, text, boolean, jsonb, int),
  public.delete_expense(uuid, int),
  public.close_trip(uuid),
  public.reopen_trip(uuid),
  public.record_payment(uuid, uuid, uuid, bigint)
to authenticated;
