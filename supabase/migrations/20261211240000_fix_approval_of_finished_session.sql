-- Task H3 fix: approving a finished session always failed with 42501
-- ("Approved or finished sessions cannot be edited"). The
-- approvals_sync_session trigger stamps sessions.approved_at/approved_by on
-- approval insert, but guard_session_update (20261210170000) rejects every
-- update of a finished session. Allow exactly that stamp update while keeping
-- all other finished/approved session edits blocked.

create or replace function public.guard_session_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.approved_at is not null then
    raise exception 'Approved or finished sessions cannot be edited' using errcode = '42501';
  end if;
  if old.status = 'finished'::public.session_status then
    if (to_jsonb(new) - 'approved_at' - 'approved_by' - 'updated_at')
       is distinct from (to_jsonb(old) - 'approved_at' - 'approved_by' - 'updated_at') then
      raise exception 'Approved or finished sessions cannot be edited' using errcode = '42501';
    end if;
    return new;
  end if;
  if old.status = 'running'::public.session_status then
    if new.status <> 'finished'::public.session_status
       or (to_jsonb(new) - 'status' - 'updated_at') is distinct from (to_jsonb(old) - 'status' - 'updated_at') then
      raise exception 'Only finishing a running session is allowed' using errcode = '42501';
    end if;
  elsif new.status is distinct from old.status then
    if not ((old.status = 'draft'::public.session_status and new.status = 'ready'::public.session_status)
         or (old.status = 'ready'::public.session_status and new.status = 'running'::public.session_status))
       or (to_jsonb(new) - 'status' - 'updated_at') is distinct from (to_jsonb(old) - 'status' - 'updated_at') then
      raise exception 'Invalid session status transition' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
