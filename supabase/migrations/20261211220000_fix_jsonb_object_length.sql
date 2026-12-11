-- Task H3 fix: jsonb_object_length() does not exist on this PostgreSQL
-- version (42883), which broke submit_activity_answers and
-- submit_assessment_attempt at runtime. Replace with an equivalent
-- jsonb_object_keys count. Logic otherwise identical to the hardening
-- migration (20261211090000) and the original assessment submit.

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
  if v_question_count = 0 or (select count(*) from jsonb_object_keys(p_answers)) <> v_question_count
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

create or replace function public.submit_assessment_attempt(p_assessment_id uuid, p_client_request_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid := (select public.current_student_id());
  v_session_id uuid;
  v_old public.submissions%rowtype;
  v_score numeric(5,2);
  v_has_open boolean;
  v_total numeric;
  v_auto numeric(5,2);
begin
  if (select auth.uid()) is null or (select public.current_role()) <> 'student'::public.app_role or v_student_id is null then
    raise exception 'Student sign-in required' using errcode = '42501';
  end if;
  select a.session_id into v_session_id from public.assessments a where a.id = p_assessment_id;
  if v_session_id is null or not (select public.is_session_participant(v_session_id)) then raise exception 'Test unavailable' using errcode = '42501'; end if;
  select * into v_old from public.submissions where client_request_id = p_client_request_id;
  if found then
    if v_old.assessment_id <> p_assessment_id or v_old.student_id <> v_student_id then raise exception 'Request id already used' using errcode = '42501'; end if;
    return jsonb_build_object('submission_id', v_old.id, 'status', v_old.status, 'submitted_at', v_old.submitted_at, 'duplicate', true);
  end if;
  if not exists (
    select 1 from public.assessments a join public.sessions s on s.id = a.session_id
    join public.session_state ss on ss.session_id = a.session_id
    join public.attendance at on at.session_id = a.session_id and at.student_id = v_student_id and at.status = 'present'
    where a.id = p_assessment_id and a.kind in ('pre'::public.assessment_kind, 'post'::public.assessment_kind)
      and not a.is_closed and s.status = 'running' and ss.phase = 'assessment' and ss.active_assessment_id = a.id
  ) then raise exception 'Test is closed or not currently active' using errcode = '42501'; end if;
  if jsonb_typeof(p_answers) <> 'object' then raise exception 'Answers must be an object' using errcode = '22023'; end if;
  select count(*) into v_total from public.questions q where q.assessment_id = p_assessment_id;
  if v_total = 0 or (select count(*) from jsonb_object_keys(p_answers)) <> v_total
     or exists (select 1 from public.questions q where q.assessment_id = p_assessment_id and not (p_answers ? q.id::text))
     or exists (select 1 from jsonb_object_keys(p_answers) key where not exists (select 1 from public.questions q where q.assessment_id = p_assessment_id and q.id::text = key)) then
    raise exception 'Answers do not match the test questions' using errcode = '22023';
  end if;
  select coalesce(sum(q.points),0), coalesce(bool_or(q.type = 'open'::public.question_type),false),
         coalesce(sum(case when q.type <> 'open'::public.question_type and q.correct_answer is not distinct from (p_answers->q.id::text) then q.points else 0 end),0)
  into v_total, v_has_open, v_auto from public.questions q where q.assessment_id = p_assessment_id;
  if v_total <> 10 then raise exception 'Test question points must total ten' using errcode = '23514'; end if;
  insert into public.submissions(session_id, assessment_id, student_id, answers, client_request_id, source, status)
  values (v_session_id, p_assessment_id, p_student_id, p_answers, p_client_request_id, 'online'::public.submission_source,
    case when v_has_open then 'submitted'::public.submission_status else 'graded'::public.submission_status end)
  on conflict (client_request_id) do nothing returning * into v_old;
  if v_old.id is null then
    select * into v_old from public.submissions where client_request_id = p_client_request_id;
    if v_old.assessment_id <> p_assessment_id or v_old.student_id <> v_student_id then raise exception 'Request id already used' using errcode = '42501'; end if;
    return jsonb_build_object('submission_id', v_old.id, 'status', v_old.status, 'submitted_at', v_old.submitted_at, 'duplicate', true);
  end if;
  insert into public.submission_grades(session_id, submission_id, assessment_id, student_id, auto_score, final_score)
  values (v_session_id, v_old.id, p_assessment_id, p_student_id, v_auto, case when v_has_open then null else v_auto end);
  if not v_has_open then
    insert into public.scores(session_id, assessment_id, student_id, score, source, graded_by)
    values (v_session_id, p_assessment_id, p_student_id, v_auto, 'online'::public.submission_source, null)
    on conflict (assessment_id, student_id) do update set score = excluded.score, source = excluded.source, graded_by = null;
  end if;
  return jsonb_build_object('submission_id', v_old.id, 'status', v_old.status, 'submitted_at', v_old.submitted_at, 'duplicate', false);
end;
$$;

revoke all on function public.submit_activity_answers(uuid, uuid, jsonb) from public, anon;
revoke all on function public.submit_assessment_attempt(uuid, uuid, jsonb) from public, anon;
grant execute on function public.submit_activity_answers(uuid, uuid, jsonb) to authenticated;
grant execute on function public.submit_assessment_attempt(uuid, uuid, jsonb) to authenticated;
