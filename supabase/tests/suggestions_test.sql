-- Run via the Supabase MCP execute_sql (or psql). Everything is rolled back; nothing persists.
begin;
create function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.expect_err(sql text, expected text) returns void language plpgsql as $$
declare msg text;
begin
  begin execute sql; exception when others then msg := sqlerrm; end;
  if msg is null then raise exception 'expected error "%" but statement succeeded: %', expected, sql; end if;
  if position(expected in msg) = 0 then raise exception 'expected error "%" but got "%": %', expected, msg, sql; end if;
end $$;

do $$
declare
  u_in uuid := '00000000-0000-0000-0000-0000000010a1';
  u_out uuid := '00000000-0000-0000-0000-0000000010b2';
  v_trip uuid; v_stop uuid; v_version int; bad text;
  good constant jsonb := '{"places":["Fort"],"food":["Kachori"],"travelTip":"Go early.","extra":"dropped"}';
begin
  insert into auth.users (id, aud, role) values (u_in, 'authenticated', 'authenticated'), (u_out, 'authenticated', 'authenticated');
  perform pg_temp.as_user(u_in);
  v_trip := public.create_trip('Ideas', 'Delhi', 'Jaipur', '2026-12-01', '2026-12-07', 'INR', 'Aman');
  select id, version into v_stop, v_version from public.stops where trip_id = v_trip and name = 'Jaipur';

  perform public.save_stop_suggestions(v_stop, good);
  assert (select suggestions = good - 'extra' from public.stops where id = v_stop), 'stored without extra keys';
  assert (select suggestions_at is not null and version = v_version from public.stops where id = v_stop), 'stamped, version kept';

  foreach bad in array array[
    '[]', '{}', '{"places":["a"],"food":[]}',
    '{"places":"a","food":[],"travelTip":""}',
    '{"places":[1],"food":[],"travelTip":""}',
    '{"places":[""],"food":[],"travelTip":""}',
    '{"places":[],"food":[],"travelTip":"nothing"}',
    '{"places":["a","a","a","a","a","a","a","a","a"],"food":[],"travelTip":""}',
    json_build_object('places', json_build_array(repeat('x', 81)), 'food', '[]'::json, 'travelTip', '')::text,
    json_build_object('places', json_build_array('a'), 'food', '[]'::json, 'travelTip', repeat('x', 201))::text
  ] loop
    perform pg_temp.expect_err(format('select public.save_stop_suggestions(%L, %L::jsonb)', v_stop, bad), 'invalid');
  end loop;
  perform pg_temp.expect_err(format('select public.save_stop_suggestions(%L, null)', v_stop), 'invalid');

  -- members only; no direct writes
  perform pg_temp.as_user(u_out);
  perform pg_temp.expect_err(format('select public.save_stop_suggestions(%L, %L::jsonb)', v_stop, good), 'not_member');
  perform pg_temp.as_user(u_in);
  perform pg_temp.expect_err(format('update public.stops set suggestions = null where id = %L', v_stop), 'permission denied');

  -- allowed on a closed trip; renaming a stop drops its ideas
  perform public.close_trip(v_trip);
  perform public.save_stop_suggestions(v_stop, good);
  perform public.reopen_trip(v_trip);
  perform public.upsert_stop(v_trip, v_stop, 'Agra', null, null, null, '', 'car', null, null, v_version);
  assert (select suggestions is null and suggestions_at is null from public.stops where id = v_stop), 'rename drops ideas';

  execute 'reset role';
  execute 'set local role anon';
  perform pg_temp.expect_err(format('select public.save_stop_suggestions(%L, %L::jsonb)', v_stop, good), 'permission denied');
  execute 'reset role';
end $$;
select 'ALL PASS' as result;
rollback;
