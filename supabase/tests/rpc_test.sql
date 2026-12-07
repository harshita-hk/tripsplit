-- Run via the Supabase MCP execute_sql (or psql). Everything is rolled back; nothing persists.
-- Success = the final `select 'ALL PASS'` is returned; any failed assert raises.
begin;

create function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function pg_temp.as_postgres() returns void language plpgsql as $$
begin execute 'reset role'; end $$;

-- Runs sql, asserts it fails with a message containing `expected`.
create function pg_temp.expect_err(sql text, expected text) returns void language plpgsql as $$
declare msg text;
begin
  begin
    execute sql;
  exception when others then
    msg := sqlerrm;
  end;
  if msg is null then raise exception 'expected error "%" but statement succeeded: %', expected, sql; end if;
  if position(expected in msg) = 0 then
    raise exception 'expected error "%" but got "%": %', expected, msg, sql;
  end if;
end $$;

do $$
declare
  u_admin uuid := '00000000-0000-0000-0000-0000000000a1';
  u_late  uuid := '00000000-0000-0000-0000-0000000000b2';
  u_out   uuid := '00000000-0000-0000-0000-0000000000c3';
  v_trip uuid; v_code text;
  m_admin uuid; m_late uuid; m_g1 uuid; m_g2 uuid;
  v_trip2 uuid;
  v_e uuid; v_e2 uuid; v_n int; v_ids uuid[]; v_amts bigint[]; v_stop public.stops; v_stop2 public.stops;
begin
  insert into auth.users (id, aud, role) values
    (u_admin, 'authenticated', 'authenticated'),
    (u_late,  'authenticated', 'authenticated'),
    (u_out,   'authenticated', 'authenticated');

  -- ===== create_trip =====
  perform pg_temp.as_user(u_admin);
  v_trip := public.create_trip('Rajasthan', 'Delhi', 'Jaipur', '2026-12-01', '2026-12-07', 'INR', 'Aman');
  select join_code into v_code from public.trips where id = v_trip;
  assert length(v_code) = 6, 'join code is 6 chars';
  assert (select count(*) from public.stops where trip_id = v_trip) = 2, 'origin+destination stops';
  assert (select array_agg(position order by position) from public.stops where trip_id = v_trip) = array[1, 2]::double precision[], 'positions 1,2';
  assert (select mode_from_prev from public.stops where trip_id = v_trip and position = 1) is null, 'origin has no mode';
  assert (select mode_from_prev from public.stops where trip_id = v_trip and position = 2) = 'car', 'destination mode car';
  select id into m_admin from public.members where trip_id = v_trip and user_id = u_admin;
  assert (select role from public.members where id = m_admin) = 'admin', 'creator is admin';
  -- 0008: creator counts from the trip's first day (IST)
  assert (select (joined_at at time zone 'Asia/Kolkata')::date from public.members where id = m_admin) = date '2026-12-01', 'creator joined on trip day one';

  -- ===== join_trip: idempotent =====
  perform pg_temp.as_user(u_late);
  assert public.join_trip(v_code, 'Neha') = v_trip, 'join returns trip id';
  assert public.join_trip(lower(v_code), 'Neha again') = v_trip, 'join twice returns same trip';
  assert (select count(*) from public.members where trip_id = v_trip and user_id = u_late) = 1, 'single member row after double join';
  select id into m_late from public.members where trip_id = v_trip and user_id = u_late;
  perform pg_temp.expect_err(format('select public.join_trip(%L, %L)', 'ZZZZZZ', 'x'), 'not_found');

  -- guests (admin only)
  perform pg_temp.expect_err(format('select public.add_guest_member(%L, %L, now())', v_trip, 'Nope'), 'not_admin');
  perform pg_temp.as_user(u_admin);
  m_g1 := public.add_guest_member(v_trip, 'Riya', '2026-12-01 09:00+05:30');
  m_g2 := public.add_guest_member(v_trip, 'Karan', '2026-12-01 09:00+05:30');

  -- Fix join dates deterministically (as superuser): admin Day 1, Neha joins Day 4 (IST).
  perform pg_temp.as_postgres();
  update public.members set joined_at = '2026-12-01 08:00+05:30' where id = m_admin;
  update public.members set joined_at = '2026-12-04 10:00+05:30' where id = m_late;

  -- ===== equal split: 100 over 3 = 34/33/33 in member_id (text, "C") order =====
  perform pg_temp.as_user(u_admin);
  v_e := public.save_expense(v_trip, null, 'Dinner', 100, 'food', '2026-12-05', m_admin, 'equal', false,
    jsonb_build_array(jsonb_build_object('member_id', m_late), jsonb_build_object('member_id', m_g1), jsonb_build_object('member_id', m_g2)), null);
  select array_agg(member_id order by member_id::text collate "C"), array_agg(amount_minor order by member_id::text collate "C")
    into v_ids, v_amts from public.expense_shares where expense_id = v_e;
  assert v_amts = array[34, 33, 33]::bigint[], format('equal split 34/33/33 in id order, got %s', v_amts);
  assert (select sum(amount_minor) from public.expense_shares where expense_id = v_e) = 100, 'shares sum to total';
  assert (select version from public.expenses where id = v_e) = 1, 'new expense version 1';

  -- uneven: 1 paisa over 2 => 1/0
  v_e2 := public.save_expense(v_trip, null, 'Tiny', 1, 'other', '2026-12-05', m_admin, 'equal', false,
    jsonb_build_array(jsonb_build_object('member_id', m_g1), jsonb_build_object('member_id', m_g2)), null);
  select array_agg(amount_minor order by member_id::text collate "C") into v_amts from public.expense_shares where expense_id = v_e2;
  assert v_amts = array[1, 0]::bigint[], 'equal 1 over 2 = 1/0';

  -- ===== eligibility =====
  -- late joiner is non-admin: cannot include self on Day 2
  perform pg_temp.as_user(u_late);
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'Dinner', 240000, 'food', '2026-12-02', %L, 'equal', false, %L::jsonb, null)$q$,
    v_trip, m_admin, jsonb_build_array(jsonb_build_object('member_id', m_admin), jsonb_build_object('member_id', m_late))::text), 'ineligible');
  -- fixed is only a label: same rule
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'Hotel', 900000, 'stay', '2026-12-01', %L, 'equal', true, %L::jsonb, null)$q$,
    v_trip, m_admin, jsonb_build_array(jsonb_build_object('member_id', m_admin), jsonb_build_object('member_id', m_late))::text), 'ineligible');
  -- non-admin excluding the late joiner is fine
  perform public.save_expense(v_trip, null, 'Dinner', 240000, 'food', '2026-12-02', m_admin, 'equal', false,
    jsonb_build_array(jsonb_build_object('member_id', m_admin), jsonb_build_object('member_id', m_g1), jsonb_build_object('member_id', m_g2)), null);
  -- admin may include the ineligible member
  perform pg_temp.as_user(u_admin);
  v_e2 := public.save_expense(v_trip, null, 'Hotel', 900000, 'stay', '2026-12-01', m_admin, 'equal', true,
    jsonb_build_array(jsonb_build_object('member_id', m_admin), jsonb_build_object('member_id', m_late)), null);
  assert (select count(*) from public.expense_shares where expense_id = v_e2) = 2, 'admin override includes late joiner';
  -- IST day boundary: Neha joined 2026-12-04 10:00 IST => eligible on 12-04, not 12-03
  perform pg_temp.as_user(u_late);
  perform public.save_expense(v_trip, null, 'Scooter', 120000, 'transport', '2026-12-04', m_late, 'equal', false,
    jsonb_build_array(jsonb_build_object('member_id', m_late), jsonb_build_object('member_id', m_admin)), null);
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'x', 100, 'food', '2026-12-03', %L, 'equal', false, %L::jsonb, null)$q$,
    v_trip, m_late, jsonb_build_array(jsonb_build_object('member_id', m_late))::text), 'ineligible');

  -- ===== validation =====
  perform pg_temp.as_user(u_admin);
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'x', 1000, 'food', '2026-12-05', %L, 'exact', false, %L::jsonb, null)$q$,
    v_trip, m_admin, jsonb_build_array(jsonb_build_object('member_id', m_admin, 'amount', 600), jsonb_build_object('member_id', m_g1, 'amount', 399))::text), 'sum_mismatch');
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'x', 1000, 'food', '2026-12-05', %L, 'equal', false, '[]'::jsonb, null)$q$, v_trip, m_admin), 'invalid');
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'x', 1000, 'bogus', '2026-12-05', %L, 'equal', false, %L::jsonb, null)$q$,
    v_trip, m_admin, jsonb_build_array(jsonb_build_object('member_id', m_admin))::text), 'invalid');
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'x', 1000, 'food', '2026-12-05', %L, 'equal', false, %L::jsonb, null)$q$,
    v_trip, gen_random_uuid(), jsonb_build_array(jsonb_build_object('member_id', m_admin))::text), 'invalid');
  -- exact ok
  v_e := public.save_expense(v_trip, null, 'Exact', 1000, 'food', '2026-12-05', m_admin, 'exact', false,
    jsonb_build_array(jsonb_build_object('member_id', m_admin, 'amount', 600), jsonb_build_object('member_id', m_g1, 'amount', 400)), null);
  assert (select sum(amount_minor) from public.expense_shares where expense_id = v_e) = 1000, 'exact shares stored';
  -- payer-only expense
  v_e2 := public.save_expense(v_trip, null, 'Solo', 500, 'other', '2026-12-05', m_admin, 'equal', false,
    jsonb_build_array(jsonb_build_object('member_id', m_admin)), null);
  assert (select amount_minor from public.expense_shares where expense_id = v_e2) = 500, 'payer-only share = total';

  -- ===== optimistic concurrency =====
  v_e2 := public.save_expense(v_trip, v_e, 'Exact v2', 1000, 'food', '2026-12-05', m_admin, 'equal', false,
    jsonb_build_array(jsonb_build_object('member_id', m_admin), jsonb_build_object('member_id', m_g1)), 1);
  assert (select version from public.expenses where id = v_e) = 2, 'version bumped';
  assert (select count(*) from public.expense_shares where expense_id = v_e) = 2, 'shares recomputed';
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, %L, 'stale', 1000, 'food', '2026-12-05', %L, 'equal', false, %L::jsonb, 1)$q$,
    v_trip, v_e, m_admin, jsonb_build_array(jsonb_build_object('member_id', m_admin))::text), 'conflict');
  assert (select title from public.expenses where id = v_e) = 'Exact v2', 'stale write did not overwrite';
  perform pg_temp.expect_err(format('select public.delete_expense(%L, 1)', v_e), 'conflict');
  perform public.delete_expense(v_e, 2);
  assert (select deleted_at is not null from public.expenses where id = v_e), 'soft deleted';

  -- ===== stops: version, ordering, renormalise =====
  v_stop := public.upsert_stop(v_trip, null, 'Ajmer', 1.5, null, null, null, 'bus', 26.4, 74.6, null);
  assert v_stop.version = 1, 'new stop v1';
  v_stop2 := public.upsert_stop(v_trip, v_stop.id, 'Ajmer', 1.5, null, null, 'n', 'train', null, null, 1);
  assert v_stop2.lat = 26.4 and v_stop2.lng = 74.6, 'omitted coordinates are kept (0006)';
  assert v_stop2.version = 2 and v_stop2.mode_from_prev = 'train', 'stop updated';
  perform pg_temp.expect_err(format($q$select public.upsert_stop(%L, %L, 'stale', 1.5, null, null, null, 'car', null, null, 1)$q$, v_trip, v_stop.id), 'conflict');
  perform pg_temp.expect_err(format($q$select public.upsert_stop(%L, null, 'x', 9, null, null, null, 'rocket', null, null, null)$q$, v_trip), 'invalid');
  perform public.renormalise_stops(v_trip);
  assert (select array_agg(position order by position) from public.stops where trip_id = v_trip) = array[1, 2, 3]::double precision[], 'renormalised 1..3';
  assert (select name from public.stops where trip_id = v_trip and position = 2) = 'Ajmer', 'order preserved';
  perform public.delete_stop(v_stop.id);
  perform pg_temp.expect_err(format('select public.delete_stop(%L)', (select id from public.stops where trip_id = v_trip and position = 1)), 'invalid');

  -- ===== roles / leaving =====
  perform pg_temp.as_user(u_late);
  perform pg_temp.expect_err(format('select public.set_member_left(%L, now())', m_g1), 'not_admin');
  perform pg_temp.expect_err(format($q$select public.set_member_role(%L, 'admin')$q$, m_late), 'not_admin');
  perform pg_temp.expect_err(format('select public.close_trip(%L)', v_trip), 'not_admin');
  perform pg_temp.as_user(u_admin);
  perform public.set_member_left(m_g2, '2026-12-05 12:00+05:30');
  assert (select left_at is not null from public.members where id = m_g2), 'member marked left';
  assert (select count(*) from public.expense_shares where member_id = m_g2) > 0, 'departed member keeps history';
  -- leaver cannot be included from leave day by a non-admin
  perform pg_temp.as_user(u_late);
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'x', 100, 'food', '2026-12-05', %L, 'equal', false, %L::jsonb, null)$q$,
    v_trip, m_late, jsonb_build_array(jsonb_build_object('member_id', m_g2))::text), 'ineligible');
  perform pg_temp.as_user(u_admin);
  perform pg_temp.expect_err(format($q$select public.set_member_role(%L, 'member')$q$, m_admin), 'invalid'); -- last admin
  perform public.set_member_role(m_late, 'admin');
  perform public.set_member_role(m_late, 'member');

  -- ===== closed trip =====
  perform public.close_trip(v_trip);
  assert (select status from public.trips where id = v_trip) = 'closed', 'closed';
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'x', 100, 'food', '2026-12-05', %L, 'equal', false, %L::jsonb, null)$q$,
    v_trip, m_admin, jsonb_build_array(jsonb_build_object('member_id', m_admin))::text), 'trip_closed');
  perform pg_temp.expect_err(format($q$select public.upsert_stop(%L, null, 'x', 9, null, null, null, 'car', null, null, null)$q$, v_trip), 'trip_closed');
  -- settling up is still allowed
  perform public.record_payment(v_trip, m_late, m_admin, 500);
  perform pg_temp.expect_err(format('select public.record_payment(%L, %L, %L, 500)', v_trip, m_admin, m_admin), 'invalid');
  perform public.reopen_trip(v_trip);
  assert (select status from public.trips where id = v_trip) = 'open', 'reopened';

  -- ===== RLS: non-member sees nothing, cannot write =====
  perform pg_temp.as_user(u_out);
  assert (select count(*) from public.trips) = 0, 'outsider sees no trips';
  assert (select count(*) from public.members) = 0, 'outsider sees no members';
  assert (select count(*) from public.expenses) = 0, 'outsider sees no expenses';
  assert (select count(*) from public.expense_shares) = 0, 'outsider sees no shares';
  assert (select count(*) from public.stops) = 0, 'outsider sees no stops';
  assert (select count(*) from public.activity) = 0, 'outsider sees no activity';
  assert (select count(*) from public.settlements_paid) = 0, 'outsider sees no payments';
  perform pg_temp.expect_err(format($q$select public.save_expense(%L, null, 'x', 100, 'food', '2026-12-05', %L, 'equal', false, %L::jsonb, null)$q$,
    v_trip, m_admin, jsonb_build_array(jsonb_build_object('member_id', m_admin))::text), 'not_member');
  perform pg_temp.expect_err(format('select public.close_trip(%L)', v_trip), 'not_member');
  perform pg_temp.expect_err(format('select public.renormalise_stops(%L)', v_trip), 'not_member');
  -- a second trip is invisible to members of the first
  v_trip2 := public.create_trip('Goa', 'Pune', 'Goa', '2026-12-10', '2026-12-12', 'INR', 'Out');
  perform pg_temp.as_user(u_admin);
  assert (select count(*) from public.trips where id = v_trip2) = 0, 'other trip invisible to non-member';
  -- members can read their trip, but no direct writes
  assert (select count(*) from public.expenses where trip_id = v_trip) > 0, 'member sees expenses';
  perform pg_temp.expect_err(format($q$insert into public.trips (name, origin, destination, start_date, end_date, join_code) values ('x','a','b','2026-12-01','2026-12-02','HACK12')$q$), 'permission denied');
  perform pg_temp.expect_err(format($q$update public.expenses set amount_minor = 1 where trip_id = %L$q$, v_trip), 'permission denied');
  perform pg_temp.expect_err(format($q$delete from public.expense_shares where true$q$), 'permission denied');

  -- ===== anon (not signed in) cannot call RPCs or read =====
  perform pg_temp.as_postgres();
  execute 'set local role anon';
  perform pg_temp.expect_err($q$select public.create_trip('x','a','b','2026-12-01','2026-12-02','INR','x')$q$, 'permission denied');
  perform pg_temp.expect_err($q$select count(*) from public.trips$q$, 'permission denied');
  perform pg_temp.as_postgres();

  -- ===== activity logged =====
  assert (select count(*) from public.activity where trip_id = v_trip) > 5, 'activity recorded';
end $$;

select 'ALL PASS' as result;
rollback;
