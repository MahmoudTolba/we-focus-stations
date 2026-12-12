-- Task K: student rejoin + failure-only join throttling.
--
-- 1) student_join_events: participation log for join / rejoin / reset events
--    (who, when, previous and new link ids, coarse user-agent summary).
-- 2) join_session (replaced): re-linking is atomic — when the student code is
--    already linked to an earlier anonymous identity, the old profile link is
--    cleared and the new identity becomes the link in the same transaction,
--    so a rejoin from a new browser/device succeeds; the newest connection
--    wins. Session/class validity rules are unchanged.
-- 3) Throttling counts FAILED attempts only, in three buckets
--    (IP / student code within a session / join code). Successful joins never
--    increment the counters and clear the per-student counter. Limits and the
--    window live in src/features/auth/join-policy.ts (single source) and are
--    applied by the server action; this migration only stores/checks rows.
-- 4) Teacher RPCs for the connections panel: reset a link, read failure
--    aggregates for a session, clear one student's lock.

-- ---------------------------------------------------------------------------
-- Participation log
-- ---------------------------------------------------------------------------
create table public.student_join_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  auth_user_id uuid,
  previous_auth_user_id uuid,
  actor_id uuid,
  event_type text not null check (event_type in ('join', 'rejoin', 'reset')),
  user_agent_summary text check (user_agent_summary is null or char_length(user_agent_summary) <= 120),
  created_at timestamptz not null default now()
);
create index student_join_events_session_student_idx
  on public.student_join_events(session_id, student_id, created_at desc);
alter table public.student_join_events enable row level security;
revoke all on public.student_join_events from public, anon, authenticated;
grant select on public.student_join_events to authenticated;
create policy student_join_events_teacher_read on public.student_join_events
  for select to authenticated
  using ((select public.is_session_teacher(session_id)) or (select public.current_role()) = 'admin'::public.app_role);
create policy student_join_events_self_read on public.student_join_events
  for select to authenticated
  using (student_id = (select public.current_student_id()));

-- ---------------------------------------------------------------------------
-- Failure-only throttle storage (private schema, RPC access only)
-- ---------------------------------------------------------------------------
alter table private.join_attempts
  add column if not exists ip_hash text,
  add column if not exists join_code_hash text,
  add column if not exists student_hash text,
  add column if not exists student_code text,
  add column if not exists session_id uuid references public.sessions(id) on delete cascade;
create index if not exists join_attempts_ip_time_idx on private.join_attempts(ip_hash, attempted_at desc);
create index if not exists join_attempts_student_time_idx on private.join_attempts(student_hash, attempted_at desc);
create index if not exists join_attempts_code_time_idx on private.join_attempts(join_code_hash, attempted_at desc);
create index if not exists join_attempts_session_idx on private.join_attempts(session_id, attempted_at desc);

create function private.record_join_failure(
  p_ip_hash text, p_join_code_hash text, p_student_hash text, p_student_code text, p_session_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_ip_hash is null or p_join_code_hash is null or p_student_hash is null then
    raise exception 'Invalid join throttle keys' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_join_code_hash, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_student_hash, 0));
  delete from private.join_attempts where attempted_at < now() - interval '1 day';
  insert into private.join_attempts(bucket_key, ip_hash, join_code_hash, student_hash, student_code, session_id)
  values ('ip:' || p_ip_hash, p_ip_hash, p_join_code_hash, p_student_hash, upper(btrim(coalesce(p_student_code, ''))), p_session_id);
end;
$$;

create function private.join_failure_times(
  p_ip_hash text, p_join_code_hash text, p_student_hash text, p_since timestamptz
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ip', coalesce((select jsonb_agg(a.attempted_at order by a.attempted_at)
                      from private.join_attempts a
                     where a.ip_hash = p_ip_hash and a.attempted_at >= p_since), '[]'::jsonb),
    'student', coalesce((select jsonb_agg(a.attempted_at order by a.attempted_at)
                           from private.join_attempts a
                          where a.student_hash = p_student_hash and a.attempted_at >= p_since), '[]'::jsonb),
    'joinCode', coalesce((select jsonb_agg(a.attempted_at order by a.attempted_at)
                            from private.join_attempts a
                           where a.join_code_hash = p_join_code_hash and a.attempted_at >= p_since), '[]'::jsonb)
  );
$$;

create function private.clear_student_join_failures(p_student_hash text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.join_attempts where student_hash = p_student_hash;
$$;

revoke all on function private.record_join_failure(text, text, text, text, uuid) from public, anon, authenticated, service_role;
revoke all on function private.join_failure_times(text, text, text, timestamptz) from public, anon, authenticated, service_role;
revoke all on function private.clear_student_join_failures(text) from public, anon, authenticated, service_role;

create function public.join_throttle_status(
  p_ip_hash text, p_join_code_hash text, p_student_hash text, p_since timestamptz
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.join_failure_times(p_ip_hash, p_join_code_hash, p_student_hash, p_since);
$$;

create function public.record_join_failure(
  p_ip_hash text, p_join_code_hash text, p_student_hash text, p_student_code text, p_session_id uuid
)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.record_join_failure(p_ip_hash, p_join_code_hash, p_student_hash, p_student_code, p_session_id);
$$;

create function public.clear_student_join_failures(p_student_hash text)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.clear_student_join_failures(p_student_hash);
$$;

revoke all on function public.join_throttle_status(text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.record_join_failure(text, text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.clear_student_join_failures(text) from public, anon, authenticated;
grant execute on function public.join_throttle_status(text, text, text, timestamptz) to service_role;
grant execute on function public.record_join_failure(text, text, text, text, uuid) to service_role;
grant execute on function public.clear_student_join_failures(text) to service_role;

-- ---------------------------------------------------------------------------
-- join_session: atomic re-link on rejoin (newest connection wins)
-- ---------------------------------------------------------------------------
drop function public.join_session(text, text);

create function public.join_session(
  p_join_code text,
  p_student_code text,
  p_user_agent_summary text default null
)
returns public.session_participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_student_id uuid;
  v_result public.session_participants;
  v_profile_role public.app_role;
  v_linked_student uuid;
  v_old_profile_id uuid;
  v_old_auth uuid;
  v_event_type text;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication is required to join a session' using errcode = '42501';
  end if;

  select p.role, p.student_id into v_profile_role, v_linked_student
  from public.profiles as p where p.id = (select auth.uid()) for update;
  if v_profile_role is distinct from 'student'::public.app_role then
    raise exception 'Only student accounts may join a session' using errcode = '42501';
  end if;

  select jc.session_id, st.id into v_session_id, v_student_id
  from public.join_codes as jc
  join public.sessions as s on s.id = jc.session_id
  join public.students as st on st.class_id = s.class_id and st.code = upper(btrim(p_student_code))
  where jc.code = upper(btrim(p_join_code))
    and jc.expires_at > now()
    and s.status in ('ready'::public.session_status, 'running'::public.session_status)
  order by jc.created_at desc
  limit 1;
  if v_session_id is null or v_student_id is null then
    raise exception 'The session code or student code is invalid or expired' using errcode = '22023';
  end if;
  if v_linked_student is not null and v_linked_student <> v_student_id then
    raise exception 'This student account is already linked to a different student' using errcode = '42501';
  end if;

  -- Rejoin: the same student may already be linked to an earlier anonymous
  -- identity (new browser/device, cleared cookies, network drop). Atomically
  -- unlink the old identity and link the new one; the newest connection wins.
  select p.id into v_old_profile_id
  from public.profiles as p
  where p.student_id = v_student_id and p.id <> (select auth.uid())
  for update;
  select sp.auth_user_id into v_old_auth
  from public.session_participants as sp
  where sp.session_id = v_session_id and sp.student_id = v_student_id
  for update;

  v_event_type := case
    when (v_old_profile_id is not null and v_old_profile_id <> (select auth.uid()))
      or (v_old_auth is not null and v_old_auth <> (select auth.uid()))
    then 'rejoin' else 'join' end;

  if v_old_profile_id is not null then
    update public.profiles set student_id = null where id = v_old_profile_id;
  end if;
  update public.profiles set student_id = v_student_id where id = (select auth.uid());

  insert into public.session_participants (session_id, student_id, auth_user_id, joined_at)
  values (v_session_id, v_student_id, (select auth.uid()), now())
  on conflict (session_id, student_id) do update
    set auth_user_id = excluded.auth_user_id,
        joined_at = coalesce(public.session_participants.joined_at, excluded.joined_at)
  returning * into v_result;

  insert into public.student_join_events(
    session_id, student_id, auth_user_id, previous_auth_user_id, actor_id, event_type, user_agent_summary
  ) values (
    v_session_id, v_student_id, (select auth.uid()),
    case when v_event_type = 'rejoin' then coalesce(v_old_auth, v_old_profile_id) end,
    (select auth.uid()), v_event_type, left(p_user_agent_summary, 120)
  );

  return v_result;
end;
$$;

revoke all on function public.join_session(text, text, text) from public, anon;
grant execute on function public.join_session(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Teacher connections panel RPCs
-- ---------------------------------------------------------------------------
create function public.reset_student_connection(p_session_id uuid, p_student_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class_id uuid;
  v_student_id uuid;
  v_old_profile_id uuid;
  v_old_auth uuid;
begin
  if (select auth.uid()) is null or not (select public.is_session_teacher(p_session_id)) then
    raise exception 'Only the assigned teacher may reset a student connection' using errcode = '42501';
  end if;

  select s.class_id into v_class_id from public.sessions as s where s.id = p_session_id;
  select st.id into v_student_id
  from public.students as st
  where st.class_id = v_class_id and st.code = upper(btrim(p_student_code));
  if v_student_id is null then
    raise exception 'Student code is invalid for this session' using errcode = '22023';
  end if;

  select p.id into v_old_profile_id
  from public.profiles as p
  where p.student_id = v_student_id
  for update;
  select sp.auth_user_id into v_old_auth
  from public.session_participants as sp
  where sp.session_id = p_session_id and sp.student_id = v_student_id
  for update;

  if v_old_profile_id is not null then
    update public.profiles set student_id = null where id = v_old_profile_id;
  end if;
  update public.session_participants
    set auth_user_id = null
    where session_id = p_session_id and student_id = v_student_id;

  insert into public.student_join_events(
    session_id, student_id, auth_user_id, previous_auth_user_id, actor_id, event_type, user_agent_summary
  ) values (
    p_session_id, v_student_id, null, coalesce(v_old_auth, v_old_profile_id),
    (select auth.uid()), 'reset', null
  );

  return jsonb_build_object(
    'student_id', v_student_id,
    'previous_auth_user_id', coalesce(v_old_auth, v_old_profile_id)
  );
end;
$$;

create function public.get_session_join_failures(p_session_id uuid, p_window_minutes integer default 15)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
     or not ((select public.is_session_teacher(p_session_id)) or (select public.current_role()) = 'admin'::public.app_role) then
    raise exception 'Only the assigned teacher may view join failures' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(row_data order by row_data ->> 'student_code')
    from (
      select jsonb_build_object(
        'student_code', a.student_code,
        'failures', count(*)::integer,
        'last_failed_at', max(a.attempted_at)
      ) as row_data
      from private.join_attempts a
      where a.session_id = p_session_id
        and a.attempted_at > now() - make_interval(mins => greatest(coalesce(p_window_minutes, 15), 1))
      group by a.student_code
    ) grouped
  ), '[]'::jsonb);
end;
$$;

create function public.clear_join_lock(p_session_id uuid, p_student_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select public.is_session_teacher(p_session_id)) then
    raise exception 'Only the assigned teacher may clear a join lock' using errcode = '42501';
  end if;
  delete from private.join_attempts
   where session_id = p_session_id and student_hash = p_student_hash;
end;
$$;

revoke all on function public.reset_student_connection(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.get_session_join_failures(uuid, integer) from public, anon, authenticated, service_role;
revoke all on function public.clear_join_lock(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.reset_student_connection(uuid, text) to authenticated;
grant execute on function public.get_session_join_failures(uuid, integer) to authenticated;
grant execute on function public.clear_join_lock(uuid, text) to authenticated;
