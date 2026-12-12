-- Task H3 fix (continuation): deleting a session fails with
-- "audit_log is append-only" because the FK SET NULL on audit_log.session_id
-- fires the append-only guard. Allow the trusted server-side service_role to
-- (a) null the session link when its session is deleted (no other column
-- changes) and (b) delete audit rows during e2e cleanup. The append-only
-- guarantee remains fully in force for authenticated/anon roles.

create or replace function public.reject_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'service_role' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    if tg_op = 'UPDATE' and new.session_id is null
       and (to_jsonb(new) - 'session_id') is not distinct from (to_jsonb(old) - 'session_id') then
      return new;
    end if;
  end if;
  raise exception 'audit_log is append-only' using errcode = '42501';
end;
$$;
