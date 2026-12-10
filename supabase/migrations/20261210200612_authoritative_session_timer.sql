-- A timed assessment phase can exist before assessment content is configured.
do $$
declare
  v_constraint text;
begin
  select conname into v_constraint
  from pg_constraint
  where conrelid = 'public.session_state'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%active_assessment_id%'
    and pg_get_constraintdef(oid) ilike '%phase%'
  limit 1;
  if v_constraint is not null then
    execute format('alter table public.session_state drop constraint %I', v_constraint);
  end if;
end;
$$;

alter table public.session_state
  add constraint session_state_assessment_reference_phase_check
  check (active_assessment_id is null or phase = 'assessment'::public.session_phase);

alter table public.timer_events drop constraint if exists timer_events_action_check;
alter table public.timer_events
  add constraint timer_events_action_check
  check (action in ('start', 'pause', 'resume', 'end_round', 'transition_confirm', 'advance_phase', 'adjust_duration', 'finish', 'reconnect'));

-- Keep the status planning transition, but require the timer RPC for live state changes.
create or replace function public.guard_timer_session_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and new.status in ('running'::public.session_status, 'finished'::public.session_status) then
    if current_setting('app.timer_rpc', true) is distinct from 'on'
       or not public.is_session_teacher(old.id) then
      raise exception 'Only the assigned teacher timer may change live session status' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists sessions_timer_status_guard on public.sessions;
create trigger sessions_timer_status_guard
before update of status on public.sessions
for each row execute function public.guard_timer_session_status();

create or replace function public.guard_timer_state_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_session_id uuid;
begin
  if tg_op = 'DELETE' then v_session_id := old.session_id; else v_session_id := new.session_id; end if;
  if current_setting('app.timer_rpc', true) is distinct from 'on'
     or not public.is_session_teacher(v_session_id) then
    raise exception 'Only the assigned teacher timer may change live session state' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists session_state_teacher_timer_guard on public.session_state;
create trigger session_state_teacher_timer_guard
before insert or update or delete on public.session_state
for each row execute function public.guard_timer_state_write();

drop trigger if exists timer_events_teacher_timer_guard on public.timer_events;
create trigger timer_events_teacher_timer_guard
before insert on public.timer_events
for each row execute function public.guard_timer_state_write();

drop policy if exists state_admin_all on public.session_state;
drop policy if exists state_teacher_all on public.session_state;
create policy state_teacher_timer_insert on public.session_state
for insert to authenticated
with check ((select public.is_session_teacher(session_id)) and current_setting('app.timer_rpc', true) = 'on');
create policy state_teacher_timer_update on public.session_state
for update to authenticated
using ((select public.is_session_teacher(session_id)) and current_setting('app.timer_rpc', true) = 'on')
with check ((select public.is_session_teacher(session_id)) and current_setting('app.timer_rpc', true) = 'on');

drop policy if exists timer_events_admin_all on public.timer_events;
drop policy if exists timer_events_admin_read on public.timer_events;
create policy timer_events_admin_read on public.timer_events
for select to authenticated
using ((select public.current_role()) = 'admin'::public.app_role);
drop policy if exists timer_events_teacher_insert on public.timer_events;
create policy timer_events_teacher_insert on public.timer_events
for insert to authenticated
with check ((select public.is_session_teacher(session_id)) and actor = (select auth.uid()) and current_setting('app.timer_rpc', true) = 'on');

drop policy if exists rotations_student_group_read on public.rotations;
create policy rotations_student_group_read on public.rotations
for select to authenticated
using (
  (select public.is_session_participant(session_id))
  and exists (
    select 1 from public.group_members gm
    where gm.session_id = rotations.session_id
      and gm.group_id = rotations.group_id
      and gm.student_id = (select public.current_student_id())
  )
);

drop policy if exists groups_student_group_read on public."groups";
create policy groups_student_group_read on public."groups"
for select to authenticated
using (
  (select public.is_session_participant(session_id))
  and exists (
    select 1 from public.group_members gm
    where gm.session_id = "groups".session_id
      and gm.group_id = "groups".id
      and gm.student_id = (select public.current_student_id())
  )
);

create or replace function public.transition_session_timer(
  p_session_id uuid,
  p_action text,
  p_station_minutes integer default null,
  p_reason text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_mode public.session_mode;
  v_status public.session_status;
  v_approved_at timestamptz;
  v_class_id uuid;
  v_state public.session_state%rowtype;
  v_found_state boolean;
  v_next_phase public.session_phase;
  v_next_round smallint;
  v_duration_key text;
  v_duration_seconds integer;
  v_elapsed_ms bigint;
  v_new_assessment_id uuid;
  v_event_action text := p_action;
  v_event_payload jsonb := '{}'::jsonb;
  v_reason text := nullif(btrim(p_reason), '');
  v_station_minutes integer := coalesce(p_station_minutes, 7);
begin
  if (select auth.uid()) is null or not (select public.is_session_teacher(p_session_id)) then
    raise exception 'Only the assigned teacher may control the timer' using errcode = '42501';
  end if;
  if v_reason is not null and length(v_reason) > 500 then
    raise exception 'Reason is too long' using errcode = '22023';
  end if;
  select s.mode, s.status, s.class_id, s.approved_at into v_mode, v_status, v_class_id, v_approved_at
  from public.sessions s where s.id = p_session_id for update;
  if not found then raise exception 'Session unavailable' using errcode = '42501'; end if;
  if v_approved_at is not null then raise exception 'Approved sessions are locked' using errcode = '55000'; end if;
  if p_action = 'start' and v_mode = 'stations'::public.session_mode and v_station_minutes not between 5 and 7 then
    raise exception 'Station duration must be from five to seven minutes' using errcode = '22023';
  end if;
  v_now := clock_timestamp();
  perform set_config('app.timer_rpc', 'on', true);

  if p_action = 'start' then
    if v_status <> 'ready'::public.session_status then
      raise exception 'Session must be ready before the timer starts' using errcode = '55000';
    end if;
    if v_mode = 'stations'::public.session_mode then
      if (select count(*) from public."groups" g where g.session_id = p_session_id) <> 3
         or (select count(*) from public.rotations r where r.session_id = p_session_id) <> 9
         or (select count(*) from public.group_members gm where gm.session_id = p_session_id) <> (select count(*) from public.students st where st.class_id = v_class_id)
         or exists (
           select 1 from (values
             ('A', 1, 'digital'), ('A', 2, 'movement'), ('A', 3, 'writing'),
             ('B', 1, 'movement'), ('B', 2, 'writing'), ('B', 3, 'digital'),
             ('C', 1, 'writing'), ('C', 2, 'digital'), ('C', 3, 'movement')
           ) expected(group_name, round_number, station_code)
           left join public."groups" g on g.session_id = p_session_id and g.name = expected.group_name
           left join public.rotations r on r.session_id = p_session_id and r.group_id = g.id and r.round = expected.round_number and r.station::text = expected.station_code
           where r.id is null
         ) then
        raise exception 'The three groups and complete Latin-square rotation must be saved before starting' using errcode = '23514';
      end if;
    end if;
    insert into public.session_state(session_id, phase, round, phase_started_at, paused_at, paused_ms_total, phase_durations, updated_by)
    values (p_session_id, 'setup'::public.session_phase, null, v_now, null, 0,
      jsonb_build_object('setup', 600, 'station', v_station_minutes * 60, 'transition', 60, 'exit', 300, 'assessment', 300, 'feedback', 120, 'traditional_work', 1380),
      (select auth.uid()))
    returning * into v_state;
    update public.sessions set status = 'running'::public.session_status where id = p_session_id;
    v_event_payload := jsonb_build_object('mode', v_mode, 'station_minutes', v_station_minutes, 'phase_durations', v_state.phase_durations);
  else
    select ss.* into v_state from public.session_state ss where ss.session_id = p_session_id for update;
    v_found_state := found;
    if not v_found_state or v_status <> 'running'::public.session_status then
      raise exception 'Timer is not running' using errcode = '55000';
    end if;
    if v_mode = 'traditional'::public.session_mode and p_action in ('pause', 'resume', 'adjust_duration', 'finish') and v_reason is null then
      raise exception 'A reason is required for changes to a traditional session' using errcode = 'P0002';
    end if;

    if p_action = 'pause' then
      if v_state.phase = 'finished'::public.session_phase or v_state.paused_at is not null then
        raise exception 'Timer cannot be paused in its current state' using errcode = '55000';
      end if;
      update public.session_state set paused_at = v_now, updated_by = (select auth.uid()) where session_id = p_session_id returning * into v_state;
    elsif p_action = 'resume' then
      if v_state.paused_at is null then raise exception 'Timer is not paused' using errcode = '55000'; end if;
      update public.session_state set paused_ms_total = paused_ms_total + greatest(0, floor(extract(epoch from (v_now - paused_at)) * 1000)::bigint), paused_at = null, updated_by = (select auth.uid()) where session_id = p_session_id returning * into v_state;
    elsif p_action = 'end_round' then
      if v_mode <> 'stations'::public.session_mode or v_state.phase <> 'station'::public.session_phase or v_state.round is null then
        raise exception 'Only a station round can end early' using errcode = '55000';
      end if;
      v_next_phase := case when v_state.round < 3 then 'transition'::public.session_phase else 'exit'::public.session_phase end;
      update public.session_state set phase = v_next_phase, phase_started_at = v_now, paused_at = null, paused_ms_total = 0, updated_by = (select auth.uid()) where session_id = p_session_id returning * into v_state;
      v_event_payload := jsonb_build_object('from_phase', 'station', 'to_phase', v_next_phase, 'round', v_state.round, 'reason', v_reason);
    elsif p_action = 'transition_confirm' then
      if v_mode <> 'stations'::public.session_mode or v_state.phase <> 'transition'::public.session_phase or v_state.paused_at is not null or v_state.round is null or v_state.round >= 3 then
        raise exception 'There is no transition to confirm' using errcode = '55000';
      end if;
      update public.session_state set phase = 'station'::public.session_phase, round = round + 1, phase_started_at = v_now, paused_ms_total = 0, updated_by = (select auth.uid()) where session_id = p_session_id returning * into v_state;
      v_event_payload := jsonb_build_object('phase', 'station', 'round', v_state.round, 'reason', v_reason);
    elsif p_action = 'adjust_duration' then
      if v_mode <> 'stations'::public.session_mode or p_station_minutes is null or p_station_minutes not between 5 and 7 then
        raise exception 'Station duration must be from five to seven minutes' using errcode = '22023';
      end if;
      v_duration_seconds := coalesce((v_state.phase_durations ->> 'station')::integer, 420);
      update public.session_state set phase_durations = jsonb_set(phase_durations, '{station}', to_jsonb(p_station_minutes * 60), true), updated_by = (select auth.uid()) where session_id = p_session_id returning * into v_state;
      v_event_payload := jsonb_build_object('from_seconds', v_duration_seconds, 'to_seconds', p_station_minutes * 60, 'reason', v_reason);
    elsif p_action = 'advance_phase' then
      if v_state.paused_at is not null or v_state.phase = 'finished'::public.session_phase or v_state.phase = 'transition'::public.session_phase or v_state.phase_started_at is null then
        raise exception 'Timer phase cannot advance now' using errcode = '55000';
      end if;
      v_duration_key := case when v_mode = 'traditional'::public.session_mode and v_state.phase = 'station'::public.session_phase then 'traditional_work' else v_state.phase::text end;
      v_duration_seconds := (v_state.phase_durations ->> v_duration_key)::integer;
      v_elapsed_ms := floor(extract(epoch from (v_now - v_state.phase_started_at)) * 1000)::bigint - v_state.paused_ms_total;
      if v_duration_seconds is null or v_elapsed_ms < (v_duration_seconds::bigint * 1000) then
        raise exception 'Current phase duration has not elapsed' using errcode = '55000';
      end if;
      if v_state.phase = 'setup'::public.session_phase then
        v_next_phase := 'station'::public.session_phase;
        v_next_round := case when v_mode = 'stations'::public.session_mode then 1 else null end;
      elsif v_state.phase = 'station'::public.session_phase then
        if v_mode = 'stations'::public.session_mode and v_state.round < 3 then
          v_next_phase := 'transition'::public.session_phase; v_next_round := v_state.round;
        else
          v_next_phase := 'exit'::public.session_phase; v_next_round := v_state.round;
        end if;
      elsif v_state.phase = 'exit'::public.session_phase then
        v_next_phase := 'assessment'::public.session_phase; v_next_round := v_state.round;
        select a.id into v_new_assessment_id from public.assessments a where a.session_id = p_session_id order by a.created_at desc limit 1;
      elsif v_state.phase = 'assessment'::public.session_phase then
        v_next_phase := 'feedback'::public.session_phase; v_next_round := v_state.round; v_new_assessment_id := null;
      elsif v_state.phase = 'feedback'::public.session_phase then
        v_next_phase := 'finished'::public.session_phase; v_next_round := v_state.round;
      else
        raise exception 'Unknown timer phase' using errcode = '55000';
      end if;
      update public.session_state set phase = v_next_phase, round = v_next_round, active_assessment_id = case when v_next_phase = 'assessment'::public.session_phase then v_new_assessment_id else null end, phase_started_at = v_now, paused_at = null, paused_ms_total = 0, updated_by = (select auth.uid()) where session_id = p_session_id returning * into v_state;
      if v_next_phase = 'finished'::public.session_phase then
        update public.sessions set status = 'finished'::public.session_status where id = p_session_id;
      end if;
      v_event_payload := jsonb_build_object('from_phase', v_duration_key, 'to_phase', v_next_phase, 'round', v_state.round);
    elsif p_action = 'finish' then
      if v_state.phase = 'finished'::public.session_phase then raise exception 'Session is already finished' using errcode = '55000'; end if;
      update public.session_state set phase = 'finished'::public.session_phase, paused_at = null, paused_ms_total = 0, updated_by = (select auth.uid()) where session_id = p_session_id returning * into v_state;
      update public.sessions set status = 'finished'::public.session_status where id = p_session_id;
      v_event_payload := jsonb_build_object('from_phase', v_state.phase, 'to_phase', 'finished', 'reason', v_reason);
    else
      raise exception 'Unsupported timer action' using errcode = '22023';
    end if;
    if p_action in ('pause', 'resume') then
      v_event_payload := jsonb_build_object('phase', v_state.phase, 'round', v_state.round, 'reason', v_reason);
    end if;
  end if;

  insert into public.timer_events(session_id, action, payload, actor)
  values (p_session_id, v_event_action, v_event_payload || jsonb_build_object('server_time', v_now), (select auth.uid()));

  return jsonb_build_object('server_now', v_now, 'phase', v_state.phase, 'round', v_state.round, 'status', case when p_action = 'start' then 'running' when p_action in ('finish') or v_state.phase = 'finished'::public.session_phase then 'finished' else v_status end);
end;
$$;

revoke all on function public.transition_session_timer(uuid, text, integer, text) from public, anon;
grant execute on function public.transition_session_timer(uuid, text, integer, text) to authenticated;

grant select on public.session_state, public.rotations to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'session_state') then
    alter publication supabase_realtime add table public.session_state;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rotations') then
    alter publication supabase_realtime add table public.rotations;
  end if;
end;
$$;
