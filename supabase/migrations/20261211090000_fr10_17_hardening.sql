-- Task 6 hardening for FR-10..FR-17 (applied after 20261210212149).
-- Adds manual Kahoot activity results (source = kahoot_manual, no API integration),
-- race-safe idempotent paper entry, a current-student-activity reader for the
-- movement prompt, duplicate-branch fields for activity submit, and closed-test
-- key visibility during the feedback phase. Answer keys stay hidden while a
-- pre/post test is open (get_current_student_questions returns null keys).

do $$
declare
  r record;
begin
  for r in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.activity_submissions'::regclass
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%online%submission_source%'
  loop
    execute format('alter table public.activity_submissions drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.activity_submissions
  add constraint activity_submissions_source_check
  check (source in ('online'::public.submission_source, 'kahoot_manual'::public.submission_source));

create unique index if not exists activity_submissions_kahoot_unique
  on public.activity_submissions (activity_id, student_id)
  where source = 'kahoot_manual'::public.submission_source;

create or replace function public.record_kahoot_activity_result(
  p_activity_id uuid, p_student_id uuid, p_client_request_id uuid, p_score numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_old public.activity_submissions%rowtype;
  v_actor uuid := (select auth.uid());
begin
  select a.session_id into v_session_id
  from public.activities a
  where a.id = p_activity_id and a.station = 'digital'::public.station_code;
  if v_session_id is null or v_actor is null or not (select public.is_session_teacher(v_session_id)) then
    raise exception 'Only the assigned teacher may record Kahoot results' using errcode = '42501';
  end if;
  if p_client_request_id is null or p_score is null or p_score not between 0 and 10 then
    raise exception 'Kahoot score must be between zero and ten' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.attendance at
    where at.session_id = v_session_id and at.student_id = p_student_id and at.status = 'present'
  ) then
    raise exception 'A Kahoot result requires a present student' using errcode = '23514';
  end if;
  select * into v_old from public.activity_submissions where client_request_id = p_client_request_id;
  if found then
    if v_old.activity_id <> p_activity_id or v_old.student_id <> p_student_id then
      raise exception 'Request id already used' using errcode = '42501';
    end if;
    return jsonb_build_object('submission_id', v_old.id, 'score', v_old.score, 'status', v_old.status, 'submitted_at', v_old.submitted_at, 'duplicate', true);
  end if;
  insert into public.activity_submissions(session_id, activity_id, student_id, client_request_id, answers, feedback, auto_score, score, status, source)
  values (v_session_id, p_activity_id, p_student_id, p_client_request_id, '{}'::jsonb, '[]'::jsonb, 0, p_score, 'graded'::public.submission_status, 'kahoot_manual'::public.submission_source)
  on conflict (activity_id, student_id) where source = 'kahoot_manual'::public.submission_source
  do update set score = excluded.score, status = 'graded'::public.submission_status
  returning * into v_old;
  return jsonb_build_object('submission_id', v_old.id, 'score', v_old.score, 'status', v_old.status, 'submitted_at', v_old.submitted_at, 'duplicate', false);
end;
$$;

create or replace function public.get_current_student_activity(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select public.current_role()) = 'student'::public.app_role
      and (select public.is_session_participant(p_session_id))
    then (
      select jsonb_build_object(
        'id', a.id, 'session_id', a.session_id, 'station', a.station, 'title', a.title,
        'instructions', a.instructions, 'duration_min', a.duration_min, 'materials', a.materials,
        'steps', a.steps, 'safety_rules', a.safety_rules, 'external_url', a.external_url,
        'kahoot_url', a.kahoot_url
      )
      from public.activities a
      where a.session_id = p_session_id and public.is_current_student_activity(a.id)
      limit 1
    )
    else null::jsonb
  end
$$;

create or replace function public.get_current_student_questions(p_session_id uuid)
returns table (
  question_id uuid,
  question_type public.question_type,
  body text,
  options jsonb,
  correct_answer jsonb,
  feedback text,
  points numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.type, q.body, q.options,
         case when ass.is_closed then q.correct_answer else null end,
         case when ass.is_closed then q.feedback else null end,
         q.points
  from public.questions as q
  join public.assessments as ass on ass.id = q.assessment_id
  join public.session_state as ss on ss.session_id = ass.session_id
  join public.sessions as s on s.id = ss.session_id and s.status = 'running'::public.session_status
  where ass.session_id = p_session_id
    and ss.phase = 'assessment'::public.session_phase
    and ss.active_assessment_id = ass.id
    and public.is_session_participant(p_session_id)
    and public.current_role() = 'student'::public.app_role
  union all
  select q.id, q.type, q.body, q.options, null::jsonb, null::text, q.points
  from public.questions as q
  join public.activities as a on a.id = q.activity_id
  join public.session_state as ss on ss.session_id = a.session_id and ss.phase = 'station'::public.session_phase
  join public.sessions as s on s.id = ss.session_id and s.status = 'running'::public.session_status
  where a.session_id = p_session_id
    and public.is_current_student_activity(a.id)
    and public.current_role() = 'student'::public.app_role
  union all
  select q.id, q.type, q.body, q.options, q.correct_answer, q.feedback, q.points
  from public.questions as q
  join public.assessments as ass on ass.id = q.assessment_id
  join public.session_state as ss on ss.session_id = ass.session_id
  join public.sessions as s on s.id = ss.session_id and s.status = 'running'::public.session_status
  where ass.session_id = p_session_id
    and ass.is_closed
    and ass.kind in ('pre'::public.assessment_kind, 'post'::public.assessment_kind)
    and ss.phase = 'feedback'::public.session_phase
    and ass.id = (
      select a2.id from public.assessments as a2
      where a2.session_id = p_session_id and a2.is_closed
        and a2.kind in ('pre'::public.assessment_kind, 'post'::public.assessment_kind)
      order by a2.created_at desc
      limit 1
    )
    and public.is_session_participant(p_session_id)
    and public.current_role() = 'student'::public.app_role
$$;

create or replace function public.submit_activity_answers(p_activity_id uuid, p_client_request_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid := (select public.current_student_id());
  v_session_id uuid;
  v_old public.activity_submissions%rowtype;
  v_feedback jsonb;
  v_score numeric(5,2);
  v_auto_score numeric(5,2);
  v_has_open boolean;
  v_question_count integer;
  v_station public.station_code;
  v_phase public.session_phase;
begin
  if (select auth.uid()) is null or (select public.current_role()) <> 'student'::public.app_role or v_student_id is null then
    raise exception 'Student sign-in required' using errcode = '42501';
  end if;
  select a.session_id, a.station into v_session_id, v_station from public.activities a where a.id = p_activity_id;
  if v_session_id is null or not (select public.is_session_participant(v_session_id)) then raise exception 'Activity unavailable' using errcode = '42501'; end if;
  select * into v_old from public.activity_submissions where client_request_id = p_client_request_id;
  if found then
    if v_old.activity_id <> p_activity_id or v_old.student_id <> v_student_id then raise exception 'Request id already used' using errcode = '42501'; end if;
    return jsonb_build_object('submission_id', v_old.id, 'score', v_old.score, 'auto_score', v_old.auto_score, 'status', v_old.status, 'feedback', v_old.feedback, 'submitted_at', v_old.submitted_at, 'duplicate', true);
  end if;
  select ss.phase into v_phase from public.session_state ss join public.sessions s on s.id = ss.session_id and s.status = 'running' where ss.session_id = v_session_id;
  if v_phase <> 'station' or v_station = 'movement' or not (select public.is_current_student_activity(p_activity_id)) then
    raise exception 'Activity is not available to this student now' using errcode = '42501';
  end if;
  if jsonb_typeof(p_answers) <> 'object' then raise exception 'Answers must be an object' using errcode = '22023'; end if;
  select count(*) into v_question_count from public.questions q where q.activity_id = p_activity_id;
  if v_question_count = 0 or jsonb_object_length(p_answers) <> v_question_count
     or exists (select 1 from public.questions q where q.activity_id = p_activity_id and not (p_answers ? q.id::text))
     or exists (select 1 from jsonb_object_keys(p_answers) key where not exists (select 1 from public.questions q where q.activity_id = p_activity_id and q.id::text = key)) then
    raise exception 'Answers do not match the activity questions' using errcode = '22023';
  end if;
  select coalesce(sum(case when q.type <> 'open'::public.question_type and q.correct_answer is not distinct from (p_answers->q.id::text) then q.points else 0 end),0),
         coalesce(bool_or(q.type = 'open'::public.question_type),false), jsonb_agg(jsonb_build_object(
    'question_id', q.id,
    'correct', q.type <> 'open'::public.question_type and q.correct_answer is not distinct from (p_answers->q.id::text),
    'feedback', q.feedback
  ) order by q.display_order)
  into v_auto_score, v_has_open, v_feedback from public.questions q where q.activity_id = p_activity_id;
  v_score := case when v_has_open then null else v_auto_score end;
  insert into public.activity_submissions(session_id, activity_id, student_id, client_request_id, answers, feedback, auto_score, score, status)
  values (v_session_id, p_activity_id, v_student_id, p_client_request_id, p_answers, coalesce(v_feedback,'[]'::jsonb), v_auto_score, v_score,
    case when v_has_open then 'submitted'::public.submission_status else 'graded'::public.submission_status end)
  on conflict (client_request_id) do nothing returning * into v_old;
  if v_old.id is null then
    select * into v_old from public.activity_submissions where client_request_id = p_client_request_id;
    if v_old.activity_id <> p_activity_id or v_old.student_id <> v_student_id then raise exception 'Request id already used' using errcode = '42501'; end if;
    return jsonb_build_object('submission_id', v_old.id, 'score', v_old.score, 'auto_score', v_old.auto_score, 'status', v_old.status, 'feedback', v_old.feedback, 'submitted_at', v_old.submitted_at, 'duplicate', true);
  end if;
  return jsonb_build_object('submission_id', v_old.id, 'score', v_old.score, 'auto_score', v_old.auto_score, 'status', v_old.status, 'feedback', v_old.feedback, 'submitted_at', v_old.submitted_at, 'duplicate', false);
end;
$$;

create or replace function public.record_paper_assessment_result(p_assessment_id uuid, p_student_id uuid, p_client_request_id uuid, p_score numeric, p_source public.submission_source default 'paper'::public.submission_source)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_old public.submissions%rowtype;
  v_actor uuid := (select auth.uid());
begin
  select session_id into v_session_id from public.assessments where id = p_assessment_id and kind in ('pre'::public.assessment_kind, 'post'::public.assessment_kind, 'practice'::public.assessment_kind);
  if v_session_id is null or v_actor is null or not (select public.is_session_teacher(v_session_id)) then raise exception 'Only the assigned teacher may record this result' using errcode = '42501'; end if;
  if p_score not between 0 and 10 then raise exception 'Score must be between zero and ten' using errcode = '22023'; end if;
  if p_source not in ('paper'::public.submission_source, 'kahoot_manual'::public.submission_source) then raise exception 'Unsupported manual source' using errcode = '22023'; end if;
  if not exists (select 1 from public.attendance a where a.session_id = v_session_id and a.student_id = p_student_id and a.status = 'present') then
    raise exception 'A paper score requires a present student' using errcode = '23514';
  end if;
  select * into v_old from public.submissions where client_request_id = p_client_request_id;
  if found then
    if v_old.assessment_id <> p_assessment_id or v_old.student_id <> p_student_id then raise exception 'Request id already used' using errcode = '42501'; end if;
    return jsonb_build_object('submission_id', v_old.id, 'submitted_at', v_old.submitted_at, 'duplicate', true);
  end if;
  insert into public.submissions(session_id, assessment_id, student_id, answers, client_request_id, source, status)
  values (v_session_id, p_assessment_id, p_student_id, '{}'::jsonb, p_client_request_id, p_source, 'graded'::public.submission_status)
  on conflict (client_request_id) do nothing
  returning * into v_old;
  if v_old.id is null then
    select * into v_old from public.submissions where client_request_id = p_client_request_id;
    if not found or v_old.assessment_id <> p_assessment_id or v_old.student_id <> p_student_id then raise exception 'Request id already used' using errcode = '42501'; end if;
    return jsonb_build_object('submission_id', v_old.id, 'submitted_at', v_old.submitted_at, 'duplicate', true);
  end if;
  insert into public.submission_grades(session_id, submission_id, assessment_id, student_id, final_score, graded_by)
  values (v_session_id, v_old.id, p_assessment_id, p_student_id, p_score, v_actor);
  insert into public.scores(session_id, assessment_id, student_id, score, source, graded_by)
  values (v_session_id, p_assessment_id, p_student_id, p_score, p_source, v_actor)
  on conflict (assessment_id, student_id) do update set score = excluded.score, source = excluded.source, graded_by = excluded.graded_by;
  return jsonb_build_object('submission_id', v_old.id, 'submitted_at', v_old.submitted_at, 'duplicate', false);
end;
$$;

create or replace function public.get_teacher_activity_attempts(p_session_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case when public.is_session_teacher(p_session_id) then coalesce(jsonb_agg(jsonb_build_object(
    'id', sub.id, 'activity_id', sub.activity_id, 'student_id', sub.student_id,
    'student_code', st.code, 'display_name', st.display_name, 'answers', sub.answers,
    'feedback', sub.feedback, 'auto_score', sub.auto_score, 'score', sub.score,
    'status', sub.status, 'source', sub.source, 'submitted_at', sub.submitted_at
  ) order by sub.submitted_at desc), '[]'::jsonb)
  else '[]'::jsonb end
  from public.activity_submissions sub
  join public.students st on st.id = sub.student_id
  where sub.session_id = p_session_id
$$;

create or replace function public.grade_activity_submission(p_submission_id uuid, p_score numeric)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_submission public.activity_submissions%rowtype;
  v_max numeric;
begin
  select * into v_submission from public.activity_submissions where id = p_submission_id;
  if not found or not (select public.is_session_teacher(v_submission.session_id)) then raise exception 'Only the assigned teacher may grade this activity' using errcode = '42501'; end if;
  if exists (select 1 from public.sessions s where s.id = v_submission.session_id and s.approved_at is not null) then
    raise exception 'Approved results may not be edited' using errcode = '42501';
  end if;
  select coalesce(sum(q.points), 0) into v_max from public.questions q where q.activity_id = v_submission.activity_id;
  if p_score < v_submission.auto_score or p_score < 0 or p_score > v_max then raise exception 'Final score is outside the allowable range' using errcode = '22023'; end if;
  if not exists (select 1 from public.questions q where q.activity_id = v_submission.activity_id and q.type = 'open'::public.question_type) then raise exception 'This activity has no open answers to grade' using errcode = '55000'; end if;
  update public.activity_submissions set score = p_score, status = 'graded'::public.submission_status where id = p_submission_id;
  return v_submission.session_id;
end;
$$;

create or replace function public.grade_assessment_submission(p_submission_id uuid, p_score numeric)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_submission public.submissions%rowtype;
  v_actor uuid := (select auth.uid());
begin
  select * into v_submission from public.submissions where id = p_submission_id;
  if not found or v_actor is null or not (select public.is_session_teacher(v_submission.session_id)) then raise exception 'Only the assigned teacher may grade this attempt' using errcode = '42501'; end if;
  if exists (select 1 from public.sessions s where s.id = v_submission.session_id and s.approved_at is not null) then
    raise exception 'Approved results may not be edited' using errcode = '42501';
  end if;
  if p_score not between 0 and 10 then raise exception 'Score must be between zero and ten' using errcode = '22023'; end if;
  if not exists (select 1 from public.questions q where q.assessment_id = v_submission.assessment_id and q.type = 'open'::public.question_type) then
    raise exception 'This attempt has no open answers to grade' using errcode = '55000';
  end if;
  update public.submission_grades set final_score = p_score, graded_by = v_actor, updated_at = now()
  where session_id = v_submission.session_id and submission_id = v_submission.id;
  update public.submissions set status = 'graded'::public.submission_status where id = v_submission.id;
  insert into public.scores(session_id, assessment_id, student_id, score, source, graded_by)
  values (v_submission.session_id, v_submission.assessment_id, v_submission.student_id, p_score, v_submission.source, v_actor)
  on conflict (assessment_id, student_id) do update set score = excluded.score, source = excluded.source, graded_by = excluded.graded_by;
end;
$$;

revoke all on function public.record_kahoot_activity_result(uuid, uuid, uuid, numeric) from public, anon;
revoke all on function public.get_current_student_activity(uuid) from public, anon;
revoke all on function public.get_current_student_questions(uuid) from public, anon;
revoke all on function public.submit_activity_answers(uuid, uuid, jsonb) from public, anon;
revoke all on function public.record_paper_assessment_result(uuid, uuid, uuid, numeric, public.submission_source) from public, anon;
revoke all on function public.get_teacher_activity_attempts(uuid) from public, anon;
revoke all on function public.grade_activity_submission(uuid, numeric) from public, anon;
revoke all on function public.grade_assessment_submission(uuid, numeric) from public, anon;

grant execute on function public.record_kahoot_activity_result(uuid, uuid, uuid, numeric) to authenticated;
grant execute on function public.get_current_student_activity(uuid) to authenticated;
grant execute on function public.get_current_student_questions(uuid) to authenticated;
grant execute on function public.submit_activity_answers(uuid, uuid, jsonb) to authenticated;
grant execute on function public.record_paper_assessment_result(uuid, uuid, uuid, numeric, public.submission_source) to authenticated;
grant execute on function public.get_teacher_activity_attempts(uuid) to authenticated;
grant execute on function public.grade_activity_submission(uuid, numeric) to authenticated;
grant execute on function public.grade_assessment_submission(uuid, numeric) to authenticated;
