-- Rolled back; success = 'ALL PASS' is returned.
begin;
create function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', u::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

do $$
declare
  u1 uuid := '00000000-0000-0000-0000-0000000000d1';
  u2 uuid := '00000000-0000-0000-0000-0000000000d2';
  t1 uuid; t2 uuid; v_neha uuid; v_start date; v_bal bigint[];
begin
  insert into auth.users (id, aud, role) values (u1, 'authenticated', 'authenticated'), (u2, 'authenticated', 'authenticated');
  perform pg_temp.as_user(u1);
  t1 := public.clone_demo_trip('Aman');
  perform pg_temp.as_user(u2);
  t2 := public.clone_demo_trip('Someone Else');
  assert t1 <> t2, 'each call makes a new trip';

  -- isolation
  perform pg_temp.as_user(u1);
  assert (select count(*) from public.trips) = 1, 'user 1 sees only own demo copy';
  assert (select count(*) from public.trips where id = t2) = 0, 'cannot see the other copy';

  assert (select name from public.trips where id = t1) = 'Rajasthan Trip (Demo)', 'name';
  assert (select currency from public.trips where id = t1) = 'INR', 'currency';
  select start_date into v_start from public.trips where id = t1;
  assert (select end_date - start_date from public.trips where id = t1) = 5, 'dates today-5..today';
  assert (select role from public.members where trip_id = t1 and user_id = u1) = 'admin', 'caller is admin';
  assert (select display_name from public.members where trip_id = t1 and user_id = u1) = 'Aman', 'caller named Aman';
  assert (select count(*) from public.members where trip_id = t1) = 4, '4 members';

  -- route order and modes
  assert (select string_agg(name, '>' order by position) from public.stops where trip_id = t1) = 'Delhi>Jaipur>Ajmer>Pushkar>Udaipur', 'route order';
  assert (select string_agg(coalesce(mode_from_prev, '-'), ',' order by position) from public.stops where trip_id = t1) = '-,train,car,car,bus', 'modes';
  assert (select position from public.stops where trip_id = t1 and name = 'Ajmer') = 1.5, 'Ajmer fractional';
  assert (select count(*) from public.stops where trip_id = t1 and (lat is null or lng is null)) = 0, 'all stops geocoded';

  assert (select count(*) from public.stops where trip_id = t1 and suggestions_at is not null
          and jsonb_array_length(suggestions -> 'places') > 0 and jsonb_array_length(suggestions -> 'food') > 0
          and char_length(suggestions ->> 'travelTip') between 1 and 200) = 5, 'every stop has ideas';
  -- the ready-made ideas pass the same validation as saved ones
  perform public.save_stop_suggestions(id, suggestions) from public.stops where trip_id = t1;

  -- late joiner and money
  select id into v_neha from public.members where trip_id = t1 and display_name = 'Neha';
  assert (select (joined_at at time zone 'Asia/Kolkata')::date from public.members where id = v_neha) = v_start + 3, 'Neha joined day 4 (IST)';
  assert (select coalesce(sum(s.amount_minor), 0) from public.expense_shares s where s.member_id = v_neha) = 30000, 'Neha consumed 30000 paise';
  assert (select count(*) from public.expenses where trip_id = t1) = 3, '3 expenses';
  assert (select count(*) from public.expense_shares s join public.expenses e on e.id = s.expense_id where e.trip_id = t1 and e.title = 'Dinner at Chokhi Dhani' and s.member_id = v_neha) = 0, 'Neha not in Day 2 dinner';

  with paid as (select paid_by m, sum(amount_minor) a from public.expenses where trip_id = t1 group by 1),
       cons as (select s.member_id m, sum(s.amount_minor) a from public.expense_shares s join public.expenses e on e.id = s.expense_id where e.trip_id = t1 group by 1),
       bal as (select mm.display_name n, coalesce(p.a, 0) - coalesce(c.a, 0) b
               from public.members mm left join paid p on p.m = mm.id left join cons c on c.m = mm.id where mm.trip_id = t1)
  select array_agg(b order by n) into v_bal from bal;   -- Aman, Karan, Neha, Riya
  assert v_bal = array[490000, -290000, -30000, -170000]::bigint[], format('balances %s', v_bal);
  assert (select sum(x) from unnest(v_bal) x) = 0, 'balances sum to 0';
end $$;
select 'ALL PASS' as result;
rollback;
