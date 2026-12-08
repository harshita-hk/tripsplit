-- Keep AI suggestions with the stop, so they are asked for once and shown instantly afterwards.
-- stops.suggestions already exists (0001); this adds when it was saved and the only way to write it.

alter table public.stops add column if not exists suggestions jsonb;
alter table public.stops add column suggestions_at timestamptz;

-- Suggestions describe a place: renaming the stop makes them stale.
create function private.drop_stale_suggestions()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.name is distinct from old.name then
    new.suggestions := null;
    new.suggestions_at := null;
  end if;
  return new;
end $$;

create trigger stops_drop_stale_suggestions
before update of name on public.stops
for each row execute function private.drop_stale_suggestions();

-- A list of at most 8 non-empty strings of at most 80 characters.
create function private.is_idea_list(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(p) is distinct from 'array' then false
    else jsonb_array_length(p) <= 8 and not exists (
      select 1 from jsonb_array_elements(p) e
      where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 80)
    end
$$;

-- Any member, also on closed trips: this is a cache, not a route edit, so the stop's version stays.
create function public.save_stop_suggestions(p_stop uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_trip uuid;
begin
  select trip_id into v_trip from public.stops where id = p_stop;
  if not found then raise exception 'not_found'; end if;
  perform private.caller_member(v_trip);
  if jsonb_typeof(p_data) is distinct from 'object'
     or not private.is_idea_list(p_data -> 'places')
     or not private.is_idea_list(p_data -> 'food')
     or jsonb_typeof(p_data -> 'travelTip') is distinct from 'string'
     or char_length(p_data ->> 'travelTip') > 200
     or jsonb_array_length(p_data -> 'places') + jsonb_array_length(p_data -> 'food') = 0 then
    raise exception 'invalid';
  end if;
  update public.stops set
    -- only the known keys are stored
    suggestions = jsonb_build_object(
      'places', p_data -> 'places', 'food', p_data -> 'food', 'travelTip', p_data -> 'travelTip'),
    suggestions_at = now()
  where id = p_stop;
end $$;

revoke all on function private.drop_stale_suggestions(), private.is_idea_list(jsonb) from public, anon, authenticated;
revoke all on function public.save_stop_suggestions(uuid, jsonb) from public, anon;
grant execute on function public.save_stop_suggestions(uuid, jsonb) to authenticated;
