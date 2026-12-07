-- Optional UPI ID per member, so settlement rows can offer a "Pay via UPI" link.
-- Trip members can read it through the existing members_select policy.

alter table public.members
  add column upi_vpa text
  constraint members_upi_vpa_format
  check (upi_vpa is null or upi_vpa ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9.-]{1,64}$');

-- Callers can only set their own ID. Allowed on closed trips: settling up happens after closing.
-- An empty value clears it.
create function public.set_my_upi(p_trip uuid, p_vpa text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_caller public.members; v_vpa text := nullif(btrim(p_vpa), '');
begin
  v_caller := private.caller_member(p_trip);
  if v_vpa is not null and v_vpa !~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9.-]{1,64}$' then
    raise exception 'invalid';
  end if;
  update public.members set upi_vpa = v_vpa where id = v_caller.id;
end $$;

revoke all on function public.set_my_upi(uuid, text) from public, anon;
grant execute on function public.set_my_upi(uuid, text) to authenticated;
