-- Task H3 fix: e2e cleanup (service-role client) could not delete
-- session_state / planning rows of finished sessions, so journey sessions
-- and their classes were left behind. The two guards below blocked every
-- DELETE regardless of role. Allow DELETE by the trusted server-side
-- service_role only; all authenticated-user rules are unchanged.

create or replace function public.guard_timer_state_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_session_id uuid;
begin
  if tg_op = 'DELETE' and current_user = 'service_role' then
    return old;
  end if;
  if tg_op = 'DELETE' then v_session_id := old.session_id; else v_session_id := new.session_id; end if;
  if current_setting('app.timer_rpc', true) is distinct from 'on'
     or not public.is_session_teacher(v_session_id) then
    raise exception 'Only the assigned teacher timer may change live session state' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

create or replace function public.guard_session_planning_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_session_id uuid := coalesce(new.session_id, old.session_id);
  v_status public.session_status;
  v_approved_at timestamptz;
begin
  if tg_op = 'DELETE' and current_user = 'service_role' then
    return old;
  end if;
  select s.status, s.approved_at into v_status, v_approved_at
  from public.sessions s where s.id = v_session_id;
  if not found then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if v_approved_at is not null or v_status in ('running', 'finished') then
    raise exception 'Session planning is locked after start or approval' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
