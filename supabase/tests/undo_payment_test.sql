-- Run via the Supabase MCP execute_sql (or psql). Everything is rolled back; nothing persists.
-- Success = the final `select 'ALL PASS'` is returned; any failed assert raises.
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
  u_admin uuid := '00000000-0000-0000-0000-0000000009a1';
  u_payer uuid := '00000000-0000-0000-0000-0000000009b2';
  u_payee uuid := '00000000-0000-0000-0000-0000000009c3';
  u_other uuid := '00000000-0000-0000-0000-0000000009d4';
  u_out   uuid := '00000000-0000-0000-0000-0000000009e5';
  v_trip uuid; v_code text; v_p uuid;
  m_admin uuid; m_payer uuid; m_payee uuid; m_other uuid;
begin
  insert into auth.users (id, aud, role) values
    (u_admin, 'authenticated', 'authenticated'),
    (u_payer, 'authenticated', 'authenticated'),
    (u_payee, 'authenticated', 'authenticated'),
    (u_other, 'authenticated', 'authenticated'),
    (u_out,   'authenticated', 'authenticated');

  perform pg_temp.as_user(u_admin);
  v_trip := public.create_trip('Undo', 'Delhi', 'Jaipur', '2026-12-01', '2026-12-07', 'INR', 'Admin');
  select join_code into v_code from public.trips where id = v_trip;
  perform pg_temp.as_user(u_payer); perform public.join_trip(v_code, 'Payer');
  perform pg_temp.as_user(u_payee); perform public.join_trip(v_code, 'Payee');
  perform pg_temp.as_user(u_other); perform public.join_trip(v_code, 'Other');
  select id into m_admin from public.members where trip_id = v_trip and user_id = u_admin;
  select id into m_payer from public.members where trip_id = v_trip and user_id = u_payer;
  select id into m_payee from public.members where trip_id = v_trip and user_id = u_payee;
  select id into m_other from public.members where trip_id = v_trip and user_id = u_other;

  -- the recorder is stored
  v_p := public.record_payment(v_trip, m_payer, m_payee, 1000);
  assert (select recorded_by from public.settlements_paid where id = v_p) = m_other, 'recorder stored';

  -- a non-member cannot undo; anyone unrelated to the payment cannot either
  perform pg_temp.as_user(u_out);
  perform pg_temp.expect_err(format('select public.undo_payment(%L)', v_p), 'not_member');

  -- the recorder can undo, even though not the payer, payee or an admin
  perform pg_temp.as_user(u_other);
  perform public.undo_payment(v_p);
  assert (select count(*) from public.settlements_paid where trip_id = v_trip) = 0, 'recorder undid';
  perform pg_temp.expect_err(format('select public.undo_payment(%L)', v_p), 'not_found');

  -- someone unrelated cannot undo another person's record
  perform pg_temp.as_user(u_payer);
  v_p := public.record_payment(v_trip, m_payer, m_payee, 1000);
  perform pg_temp.as_user(u_other);
  perform pg_temp.expect_err(format('select public.undo_payment(%L)', v_p), 'not_allowed');
  -- ...but the payee can
  perform pg_temp.as_user(u_payee);
  perform public.undo_payment(v_p);

  -- the payer can undo what someone else marked
  perform pg_temp.as_user(u_admin);
  v_p := public.record_payment(v_trip, m_payer, m_payee, 1000);
  perform pg_temp.as_user(u_payer);
  perform public.undo_payment(v_p);

  -- an admin can undo anything, including on a closed trip
  v_p := public.record_payment(v_trip, m_payer, m_payee, 1000);
  perform pg_temp.as_user(u_admin);
  perform public.close_trip(v_trip);
  perform public.undo_payment(v_p);
  assert (select count(*) from public.settlements_paid where trip_id = v_trip) = 0, 'admin undid on closed trip';

  assert (select count(*) from public.activity where trip_id = v_trip and kind = 'payment_undone') = 4, 'undo logged';

  -- members still cannot delete directly
  v_p := public.record_payment(v_trip, m_payer, m_payee, 1000);
  perform pg_temp.expect_err(format('delete from public.settlements_paid where id = %L', v_p), 'permission denied');

  -- anon cannot call it
  execute 'reset role';
  execute 'set local role anon';
  perform pg_temp.expect_err(format('select public.undo_payment(%L)', v_p), 'permission denied');
  execute 'reset role';
end $$;

select 'ALL PASS' as result;
rollback;
