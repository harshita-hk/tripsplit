-- The demo stops come with suggestions already filled in. Replaces clone_demo_trip from 0005;
-- the only change is the update before `return`.
create or replace function public.clone_demo_trip(p_display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_d1 date := v_today - 5;
  v_trip uuid;
  v_aman uuid; v_riya uuid; v_karan uuid; v_neha uuid;
  v_name text := coalesce(nullif(btrim(p_display_name), ''), 'Aman');
  v_all jsonb; v_ark jsonb;
begin
  if v_uid is null then raise exception 'not_member'; end if;

  v_trip := public.create_trip('Rajasthan Trip (Demo)', 'Delhi', 'Udaipur', v_d1, v_today, 'INR', v_name);
  select id into v_aman from public.members where trip_id = v_trip and user_id = v_uid;

  -- members: Aman (caller, admin), Riya + Karan from day 1, Neha joins on day 4 (IST)
  update public.members set joined_at = ((v_d1 + time '08:00') at time zone 'Asia/Kolkata'), color = '#6366F1'
   where id = v_aman;
  insert into public.members (trip_id, user_id, display_name, role, joined_at, color) values
    (v_trip, null, 'Riya', 'member', (v_d1 + time '09:00') at time zone 'Asia/Kolkata', '#EC4899')
    returning id into v_riya;
  insert into public.members (trip_id, user_id, display_name, role, joined_at, color) values
    (v_trip, null, 'Karan', 'member', (v_d1 + time '09:00') at time zone 'Asia/Kolkata', '#14B8A6')
    returning id into v_karan;
  insert into public.members (trip_id, user_id, display_name, role, joined_at, color) values
    (v_trip, null, 'Neha', 'member', ((v_d1 + 3) + time '10:00') at time zone 'Asia/Kolkata', '#F59E0B')
    returning id into v_neha;

  -- route: Delhi -> Jaipur -> Ajmer -> Pushkar -> Udaipur (Ajmer inserted between Jaipur and Pushkar)
  update public.stops set
    lat = 28.6139, lng = 77.2090, mode_from_prev = null,
    depart_at = (v_d1 + time '06:00') at time zone 'Asia/Kolkata',
    notes = 'Early start from New Delhi station'
  where trip_id = v_trip and position = 1;
  update public.stops set
    name = 'Udaipur', lat = 24.5854, lng = 73.7125, mode_from_prev = 'bus',
    arrive_at = ((v_d1 + 3) + time '21:00') at time zone 'Asia/Kolkata',
    depart_at = ((v_d1 + 5) + time '10:00') at time zone 'Asia/Kolkata',
    notes = 'City Palace and lake sunset'
  where trip_id = v_trip and position = 2;
  insert into public.stops (trip_id, position, name, lat, lng, arrive_at, depart_at, notes, mode_from_prev) values
    (v_trip, 1.25, 'Jaipur', 26.9124, 75.7873,
      (v_d1 + time '11:00') at time zone 'Asia/Kolkata',
      ((v_d1 + 1) + time '18:00') at time zone 'Asia/Kolkata',
      'Amber Fort, Hawa Mahal, old-city bazaars', 'train'),
    (v_trip, 1.75, 'Pushkar', 26.4899, 74.5511,
      ((v_d1 + 2) + time '16:00') at time zone 'Asia/Kolkata',
      ((v_d1 + 3) + time '14:00') at time zone 'Asia/Kolkata',
      'Pushkar lake and Brahma temple', 'car');
  -- inserted in the middle with a fractional position: (1.25 + 1.75) / 2
  insert into public.stops (trip_id, position, name, lat, lng, arrive_at, depart_at, notes, mode_from_prev) values
    (v_trip, 1.5, 'Ajmer', 26.4499, 74.6399,
      ((v_d1 + 2) + time '09:00') at time zone 'Asia/Kolkata',
      ((v_d1 + 2) + time '15:00') at time zone 'Asia/Kolkata',
      'Ajmer Sharif Dargah, Ana Sagar', 'car');

  v_ark := jsonb_build_array(
    jsonb_build_object('member_id', v_aman), jsonb_build_object('member_id', v_riya), jsonb_build_object('member_id', v_karan));
  v_all := v_ark || jsonb_build_array(jsonb_build_object('member_id', v_neha));

  perform public.save_expense(v_trip, null, 'Jaipur hotel', 900000, 'stay', v_d1, v_aman, 'equal', true, v_ark, null);
  perform public.save_expense(v_trip, null, 'Dinner at Chokhi Dhani', 240000, 'food', v_d1 + 1, v_riya, 'equal', false, v_ark, null);
  perform public.save_expense(v_trip, null, 'Scooter rental', 120000, 'transport', v_d1 + 3, v_karan, 'equal', false, v_all, null);

  -- ready-made ideas, so the demo needs no AI call
  update public.stops s set suggestions = i.data, suggestions_at = now()
  from (values
    ('Delhi', '{"places": ["Red Fort", "Humayun''s Tomb", "Qutub Minar", "India Gate", "Chandni Chowk bazaar"], "food": ["Chole bhature", "Parathas in Old Delhi", "Chaat", "Butter chicken", "Jalebi"], "travelTip": "The Delhi Metro is often quicker than road traffic for getting between the main sights."}'::jsonb),
    ('Jaipur', '{"places": ["Amber Fort", "Hawa Mahal", "City Palace", "Jantar Mantar", "Nahargarh Fort"], "food": ["Dal baati churma", "Pyaaz kachori", "Laal maas", "Ghewar", "Lassi"], "travelTip": "Go to Amber Fort early in the day to avoid the heat and the crowds."}'::jsonb),
    ('Ajmer', '{"places": ["Ajmer Sharif Dargah", "Ana Sagar Lake", "Adhai Din Ka Jhonpra", "Akbari Fort and Museum", "Soniji Ki Nasiyan"], "food": ["Kadhi kachori", "Sohan halwa", "Dal baati churma"], "travelTip": "Cover your head and take off your shoes at the Dargah, and keep your belongings close in the crowd."}'::jsonb),
    ('Pushkar', '{"places": ["Pushkar Lake and ghats", "Brahma Temple", "Savitri Mata Temple", "Varaha Temple", "Pushkar bazaar"], "food": ["Malpua", "Dal baati churma", "Kachori", "Lassi"], "travelTip": "Pushkar is a holy town: dress modestly, take off shoes at the ghats, and expect vegetarian food with no alcohol."}'::jsonb),
    ('Udaipur', '{"places": ["City Palace", "Lake Pichola", "Jagdish Temple", "Saheliyon Ki Bari", "Sajjangarh (Monsoon Palace)"], "food": ["Dal baati churma", "Gatte ki sabzi", "Mirchi bada", "Kachori"], "travelTip": "Boat rides on Lake Pichola are popular around sunset, so get to the jetty early."}'::jsonb)
  ) as i(name, data)
  where s.trip_id = v_trip and s.name = i.name;

  return v_trip;
end $$;
