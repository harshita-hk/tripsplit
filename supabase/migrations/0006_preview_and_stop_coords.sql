-- 1) Join screen needs trip details before the visitor is a member (RLS hides them), so expose a
--    narrow, code-gated preview. 2) upsert_stop must not wipe lat/lng when the UI omits them.

create function public.preview_join(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_trip public.trips; v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'not_member'; end if;
  select * into v_trip from public.trips where join_code = upper(btrim(p_code));
  if not found then return null; end if;
  return jsonb_build_object(
    'trip_id', v_trip.id,
    'name', v_trip.name,
    'start_date', v_trip.start_date,
    'end_date', v_trip.end_date,
    'inviter', coalesce((select display_name from public.members
                          where trip_id = v_trip.id and role = 'admin' order by joined_at limit 1), 'A friend'),
    'route', coalesce((select jsonb_agg(name order by position) from public.stops where trip_id = v_trip.id), '[]'::jsonb),
    'member_names', coalesce((select jsonb_agg(display_name order by joined_at) from public.members
                               where trip_id = v_trip.id and left_at is null), '[]'::jsonb),
    'already_member', exists (select 1 from public.members where trip_id = v_trip.id and user_id = v_uid)
  );
end $$;

revoke all on function public.preview_join(text) from public, anon;
grant execute on function public.preview_join(text) to authenticated;

create or replace function public.upsert_stop(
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
    -- keep existing coordinates unless new ones are supplied; renaming a stop clears stale ones
    lat = case when p_lat is not null then p_lat when btrim(p_name) <> name then null else lat end,
    lng = case when p_lng is not null then p_lng when btrim(p_name) <> name then null else lng end,
    arrive_at = p_arrive, depart_at = p_depart, notes = p_notes,
    mode_from_prev = p_mode,
    version = version + 1, updated_at = now()
  where id = p_id
  returning * into v_stop;
  perform private.log_activity(p_trip, v_caller.id, 'stop_updated', jsonb_build_object('name', p_name));
  return v_stop;
end $$;
