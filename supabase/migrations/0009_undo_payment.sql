-- Undo a payment marked by mistake. Remembers who marked it, so that person can take it back.
-- Payments recorded before this migration have no recorder: payer, payee or an admin can undo them.

alter table public.settlements_paid
  add column recorded_by uuid references public.members (id) on delete set null;
create index settlements_paid_recorded_by_idx on public.settlements_paid (recorded_by);

-- Same signature and rules as before; now also stores the caller.
create or replace function public.record_payment(p_trip uuid, p_from uuid, p_to uuid, p_amount bigint)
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
  insert into public.settlements_paid (trip_id, from_member, to_member, amount_minor, recorded_by)
  values (p_trip, p_from, p_to, p_amount, v_caller.id) returning id into v_id;
  perform private.log_activity(p_trip, v_caller.id, 'payment_recorded',
    jsonb_build_object('from', p_from, 'to', p_to, 'amount_minor', p_amount));
  return v_id;
end $$;

-- Allowed on closed trips, like recording.
create function public.undo_payment(p_payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_payment public.settlements_paid; v_caller public.members;
begin
  select * into v_payment from public.settlements_paid where id = p_payment for update;
  if not found then raise exception 'not_found'; end if;
  v_caller := private.caller_member(v_payment.trip_id);
  if v_caller.role <> 'admin'
     and v_caller.id is distinct from v_payment.recorded_by
     and v_caller.id <> v_payment.from_member
     and v_caller.id <> v_payment.to_member then
    raise exception 'not_allowed';
  end if;
  delete from public.settlements_paid where id = p_payment;
  perform private.log_activity(v_payment.trip_id, v_caller.id, 'payment_undone',
    jsonb_build_object('from', v_payment.from_member, 'to', v_payment.to_member, 'amount_minor', v_payment.amount_minor));
end $$;

revoke all on function public.undo_payment(uuid) from public, anon;
grant execute on function public.undo_payment(uuid) to authenticated;
