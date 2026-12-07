-- Creator is eligible for back-dated expenses from the trip's first day.
create or replace function public.create_trip(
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

  -- the creator counts from the first trip day even when the trip is entered late
  insert into public.members (trip_id, user_id, display_name, role, color, joined_at)
  values (v_trip, v_uid, btrim(p_display_name), 'admin', '#6366F1',
          least(now(), (p_start + time '00:00') at time zone 'Asia/Kolkata'))
  returning id into v_member;

  insert into public.stops (trip_id, position, name, mode_from_prev) values
    (v_trip, 1, p_origin, null),
    (v_trip, 2, p_destination, 'car');

  perform private.log_activity(v_trip, v_member, 'trip_created', jsonb_build_object('name', p_name));
  return v_trip;
end $$;
