-- Join throttling storage is not exposed through PostgREST.
create table private.join_attempts (
  id uuid primary key default gen_random_uuid(),
  bucket_key text not null,
  attempted_at timestamptz not null default now()
);
create index join_attempts_bucket_time_idx on private.join_attempts(bucket_key, attempted_at desc);
alter table private.join_attempts enable row level security;
revoke all on private.join_attempts from public, anon, authenticated;
grant all on private.join_attempts to service_role;

create function private.consume_join_attempt(p_bucket_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recent_count integer;
begin
  if p_bucket_key is null or length(p_bucket_key) < 6 or length(p_bucket_key) > 128 then
    raise exception 'Invalid join rate-limit key' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_bucket_key, 0));
  delete from private.join_attempts where attempted_at < now() - interval '1 day';
  select count(*)::integer into v_recent_count
    from private.join_attempts
    where bucket_key = p_bucket_key and attempted_at > now() - interval '15 minutes';
  if v_recent_count >= 10 then
    return false;
  end if;

  insert into private.join_attempts(bucket_key) values (p_bucket_key);
  return true;
end;
$$;

create function public.consume_join_attempt(p_ip_hash text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select private.consume_join_attempt('ip:' || p_ip_hash)
$$;
revoke all on function private.consume_join_attempt(text) from public, anon, authenticated, service_role;
revoke all on function public.consume_join_attempt(text) from public, anon, authenticated;
grant execute on function public.consume_join_attempt(text) to service_role;

-- Administrators need profile INSERT for staff accounts created through Supabase Auth.
-- The existing profiles_admin_all RLS policy remains the authorization gate.
grant insert on table public.profiles to authenticated;

-- Keep direct calls to the existing join_session RPC rate-limited per temporary auth identity.
create function private.enforce_student_join_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if new.auth_user_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.auth_user_id is not distinct from old.auth_user_id then
    return new;
  end if;

  v_user_id := coalesce((select auth.uid()), new.auth_user_id);
  if not private.consume_join_attempt('user:' || v_user_id::text) then
    raise exception 'Too many student join attempts' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_student_join_rate_limit() from public, anon, authenticated, service_role;
create trigger session_participants_rate_limit
before insert or update of auth_user_id on public.session_participants
for each row execute function private.enforce_student_join_rate_limit();

-- Students may see only the name of the group that contains their own student ID.
create policy groups_student_self_read on public."groups" for select to authenticated using (
  exists (
    select 1 from public.group_members as gm
    where gm.session_id = public."groups".session_id
      and gm.group_id = public."groups".id
      and gm.student_id = (select public.current_student_id())
  )
);

-- Anonymous Auth accounts need a student profile before join_session can safely verify roles.
-- Populate only the generic, non-identifying profile; the join RPC links the actual student ID.
create function public.handle_anonymous_student_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.is_anonymous, false) then
    insert into public.profiles(id, role, full_name, locale)
    values (new.id, 'student'::public.app_role, 'Student', 'ar')
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.handle_anonymous_student_profile() from public, anon, authenticated, service_role;
grant execute on function public.handle_anonymous_student_profile() to supabase_auth_admin, service_role;
create trigger auth_anonymous_student_profile
after insert on auth.users
for each row execute function public.handle_anonymous_student_profile();

-- This mutation is callable only by the server-side service-role client. The action passes the
-- authenticated user's ID after checking its student role; this function revalidates membership,
-- session state, student code, and same-group membership before relinking the temporary identity.
create function public.switch_session_student(
  p_auth_user_id uuid,
  p_session_id uuid,
  p_student_code text
)
returns public.session_participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_student_id uuid;
  v_target_student_id uuid;
  v_current_group_id uuid;
  v_target_group_id uuid;
  v_session_status public.session_status;
  v_result public.session_participants;
begin
  if p_auth_user_id is null or p_session_id is null or p_student_code is null
     or (select auth.uid()) is distinct from p_auth_user_id then
    raise exception 'Student switch is not available' using errcode = '22023';
  end if;

  select p.student_id into v_current_student_id
    from public.profiles as p
    where p.id = p_auth_user_id and p.role = 'student'::public.app_role;
  if v_current_student_id is null then
    raise exception 'Student switch is not available' using errcode = '42501';
  end if;

  select s.status into v_session_status from public.sessions as s where s.id = p_session_id;
  if v_session_status not in ('ready'::public.session_status, 'running'::public.session_status) then
    raise exception 'Student switch is not available' using errcode = '22023';
  end if;

  select gm.group_id into v_current_group_id
    from public.group_members as gm
    join public.session_participants as sp
      on sp.session_id = gm.session_id and sp.student_id = gm.student_id
    where gm.session_id = p_session_id
      and gm.student_id = v_current_student_id
      and sp.auth_user_id = p_auth_user_id;
  if v_current_group_id is null then
    raise exception 'Student switch is not available' using errcode = '42501';
  end if;

  select st.id, gm.group_id into v_target_student_id, v_target_group_id
    from public.students as st
    join public.group_members as gm on gm.student_id = st.id and gm.session_id = p_session_id
    where st.code = upper(btrim(p_student_code))
    limit 1;
  if v_target_student_id is null or v_target_group_id is distinct from v_current_group_id then
    raise exception 'Student code is invalid for this group' using errcode = '22023';
  end if;

  update public.session_participants as sp
    set auth_user_id = null
    where sp.auth_user_id = p_auth_user_id;

  update public.profiles set student_id = v_target_student_id where id = p_auth_user_id;

  insert into public.session_participants(session_id, student_id, auth_user_id, joined_at)
    values (p_session_id, v_target_student_id, p_auth_user_id, now())
    on conflict (session_id, student_id) do update
      set auth_user_id = excluded.auth_user_id,
          joined_at = coalesce(public.session_participants.joined_at, excluded.joined_at)
      where public.session_participants.auth_user_id is null
         or public.session_participants.auth_user_id = excluded.auth_user_id
    returning * into v_result;

  if v_result.id is null then
    raise exception 'Student switch is not available' using errcode = '23505';
  end if;
  return v_result;
end;
$$;
revoke all on function public.switch_session_student(uuid, uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.switch_session_student(uuid, uuid, text) to authenticated;
