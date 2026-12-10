alter table public.activities
  add column materials text not null default '',
  add column steps text not null default '',
  add column safety_rules text not null default '';

alter table public.scores alter column graded_by drop not null;

create table public.activity_submissions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  activity_id uuid not null,
  student_id uuid not null,
  client_request_id uuid not null unique,
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  feedback jsonb not null default '[]'::jsonb check (jsonb_typeof(feedback) = 'array'),
  auto_score numeric(5,2) not null default 0 check (auto_score >= 0),
  score numeric(5,2),
  submitted_at timestamptz not null default now(),
  status public.submission_status not null default 'graded',
  source public.submission_source not null default 'online' check (source = 'online'),
  foreign key (session_id, activity_id) references public.activities(session_id, id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete cascade,
  unique (session_id, id),
  check (score is null or score >= 0)
);

create table public.submission_grades (
  session_id uuid not null,
  submission_id uuid not null,
  assessment_id uuid not null,
  student_id uuid not null,
  auto_score numeric(5,2) not null default 0 check (auto_score between 0 and 10),
  final_score numeric(5,2) check (final_score between 0 and 10),
  graded_by uuid references public.profiles(id) on delete restrict,
  updated_at timestamptz not null default now(),
  primary key (session_id, submission_id),
  foreign key (session_id, submission_id) references public.submissions(session_id, id) on delete cascade,
  foreign key (session_id, assessment_id) references public.assessments(session_id, id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete cascade
);

create table public.activity_participation (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  activity_id uuid not null,
  student_id uuid not null,
  participated boolean not null,
  notes text not null default '',
  recorded_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, activity_id) references public.activities(session_id, id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete cascade,
  unique (activity_id, student_id)
);

create table public.individual_tasks (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  title text not null,
  instructions text not null,
  required_parts text not null default '',
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_at timestamptz not null default now()
);

alter table public.activity_submissions enable row level security;
alter table public.submission_grades enable row level security;
alter table public.activity_participation enable row level security;
alter table public.individual_tasks enable row level security;

grant select on public.activity_submissions to authenticated;
grant select on public.submission_grades to authenticated;
grant insert, update on public.submission_grades to authenticated;
grant select, insert, update on public.activity_participation to authenticated;
grant select, insert, update on public.individual_tasks to authenticated;

create policy activity_submissions_assigned_read on public.activity_submissions
for select to authenticated using ((select public.is_assigned_to_session(session_id)) or (select public.current_role()) = 'admin'::public.app_role);
create policy activity_submissions_student_read on public.activity_submissions
for select to authenticated using (student_id = (select public.current_student_id()) and (select public.is_session_participant(session_id)));

create policy submission_grades_assigned_read on public.submission_grades
for select to authenticated using ((select public.is_assigned_to_session(session_id)) or (select public.current_role()) = 'admin'::public.app_role);
create policy submission_grades_student_closed_read on public.submission_grades
for select to authenticated using (
  student_id = (select public.current_student_id())
  and (select public.is_session_participant(session_id))
  and exists (select 1 from public.assessments a where a.id = assessment_id and a.is_closed)
);
create policy submission_grades_teacher_insert on public.submission_grades
for insert to authenticated with check ((select public.is_session_teacher(session_id)));
create policy submission_grades_teacher_update on public.submission_grades
for update to authenticated using ((select public.is_session_teacher(session_id)))
with check ((select public.is_session_teacher(session_id)));

create policy activity_participation_assigned_read on public.activity_participation
for select to authenticated using ((select public.is_assigned_to_session(session_id)) or (select public.current_role()) = 'admin'::public.app_role);
create policy activity_participation_recorder_insert on public.activity_participation
for insert to authenticated with check (
  (select public.current_role()) in ('teacher'::public.app_role, 'observer'::public.app_role)
  and (select public.is_assigned_to_session(session_id)) and recorded_by = (select auth.uid())
);
create policy activity_participation_recorder_update on public.activity_participation
for update to authenticated using (
  (select public.current_role()) in ('teacher'::public.app_role, 'observer'::public.app_role)
  and (select public.is_assigned_to_session(session_id))
) with check (
  (select public.current_role()) in ('teacher'::public.app_role, 'observer'::public.app_role)
  and (select public.is_assigned_to_session(session_id)) and recorded_by = (select auth.uid())
);

create policy individual_tasks_student_read on public.individual_tasks
for select to authenticated using ((select public.is_session_participant(session_id)));
create policy individual_tasks_teacher_read on public.individual_tasks
for select to authenticated using ((select public.is_assigned_to_session(session_id)) or (select public.current_role()) = 'admin'::public.app_role);
create policy individual_tasks_teacher_insert on public.individual_tasks
for insert to authenticated with check ((select public.is_session_teacher(session_id)) and created_by = (select auth.uid()));
create policy individual_tasks_teacher_update on public.individual_tasks
for update to authenticated using ((select public.is_session_teacher(session_id)))
with check ((select public.is_session_teacher(session_id)) and created_by = (select auth.uid()));

create or replace function public.save_activity_content(
  p_session_id uuid, p_station public.station_code, p_title text, p_instructions text,
  p_duration_min smallint, p_materials text, p_steps text, p_safety_rules text,
  p_external_url text, p_kahoot_url text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_activity_id uuid;
begin
  if (select auth.uid()) is null or not (select public.is_session_teacher(p_session_id)) then
    raise exception 'Only the assigned teacher may manage session activities' using errcode = '42501';
  end if;
  if p_title is null or length(btrim(p_title)) not between 1 and 160
     or p_instructions is null or length(btrim(p_instructions)) not between 1 and 5000
     or p_materials is null or length(p_materials) > 3000
     or p_steps is null or length(p_steps) > 5000
     or p_safety_rules is null or length(p_safety_rules) > 3000
     or p_duration_min not between 1 and 60 then
    raise exception 'Invalid activity details' using errcode = '22023';
  end if;
  if not exists (select 1 from public.sessions s where s.id = p_session_id and s.status in ('draft','ready') and s.approved_at is null) then
    raise exception 'Session planning is locked' using errcode = '42501';
  end if;
  insert into public.activities(session_id, station, title, instructions, duration_min, materials, steps, safety_rules, external_url, kahoot_url, created_by)
  values (p_session_id, p_station, btrim(p_title), btrim(p_instructions), p_duration_min, p_materials, p_steps, p_safety_rules, p_external_url, p_kahoot_url, (select auth.uid()))
  on conflict (session_id, station) do update set
    title = excluded.title, instructions = excluded.instructions, duration_min = excluded.duration_min,
    materials = excluded.materials, steps = excluded.steps, safety_rules = excluded.safety_rules,
    external_url = excluded.external_url, kahoot_url = excluded.kahoot_url
  returning id into v_activity_id;
  return v_activity_id;
end;
$$;

create or replace function public.save_individual_task(p_session_id uuid, p_title text, p_instructions text, p_required_parts text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select public.is_session_teacher(p_session_id)) then raise exception 'Only the assigned teacher may manage the individual task' using errcode = '42501'; end if;
  if length(btrim(p_title)) not between 1 and 160 or length(btrim(p_instructions)) not between 1 and 5000 or length(p_required_parts) > 3000 then
    raise exception 'Invalid individual task details' using errcode = '22023';
  end if;
  if not exists (select 1 from public.sessions s where s.id = p_session_id and s.status in ('draft','ready') and s.approved_at is null) then raise exception 'Session planning is locked' using errcode = '42501'; end if;
  insert into public.individual_tasks(session_id, title, instructions, required_parts, created_by)
  values (p_session_id, btrim(p_title), btrim(p_instructions), p_required_parts, (select auth.uid()))
  on conflict (session_id) do update set title = excluded.title, instructions = excluded.instructions, required_parts = excluded.required_parts, created_by = excluded.created_by, updated_at = now();
end;
$$;

create or replace function public.get_student_individual_task(p_session_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case when public.current_role() = 'student'::public.app_role and public.is_session_participant(p_session_id)
    and exists (select 1 from public.session_state ss where ss.session_id = p_session_id and ss.phase = 'exit'::public.session_phase)
    then (select jsonb_build_object('title', it.title, 'instructions', it.instructions, 'required_parts', it.required_parts) from public.individual_tasks it where it.session_id = p_session_id)
    else null::jsonb end
$$;

create or replace function public.replace_activity_questions(p_activity_id uuid, p_questions jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session_id uuid;
begin
  select a.session_id into v_session_id from public.activities a where a.id = p_activity_id;
  if v_session_id is null or not (select public.is_session_teacher(v_session_id)) then
    raise exception 'Only the assigned teacher may manage these questions' using errcode = '42501';
  end if;
  if not exists (select 1 from public.sessions s where s.id = v_session_id and s.status in ('draft','ready') and s.approved_at is null) then
    raise exception 'Session planning is locked' using errcode = '42501';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) > 50 then
    raise exception 'Invalid question list' using errcode = '22023';
  end if;
  delete from public.questions q where q.activity_id = p_activity_id;
  insert into public.questions(activity_id, type, body, options, correct_answer, feedback, points, display_order)
  select p_activity_id, (item->>'type')::public.question_type, item->>'body', item->'options', item->'correct_answer', item->>'feedback',
         (item->>'points')::numeric, ordinal::smallint
  from jsonb_array_elements(p_questions) with ordinality as x(item, ordinal);
end;
$$;

create or replace function public.replace_assessment_questions(p_assessment_id uuid, p_questions jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_total numeric;
begin
  select a.session_id into v_session_id from public.assessments a where a.id = p_assessment_id and not a.is_closed;
  if v_session_id is null or not (select public.is_session_teacher(v_session_id)) then
    raise exception 'Only the assigned teacher may manage this test' using errcode = '42501';
  end if;
  if not exists (select 1 from public.sessions s where s.id = v_session_id and s.status in ('draft','ready') and s.approved_at is null) then
    raise exception 'Session planning is locked' using errcode = '42501';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) > 50 then
    raise exception 'Invalid question list' using errcode = '22023';
  end if;
  select coalesce(sum((item->>'points')::numeric), 0) into v_total from jsonb_array_elements(p_questions) item;
  if v_total > 10 then raise exception 'Question points may not exceed ten' using errcode = '22023'; end if;
  delete from public.questions q where q.assessment_id = p_assessment_id;
  insert into public.questions(assessment_id, type, body, options, correct_answer, feedback, points, display_order)
  select p_assessment_id, (item->>'type')::public.question_type, item->>'body', item->'options', item->'correct_answer', item->>'feedback',
         (item->>'points')::numeric, ordinal::smallint
  from jsonb_array_elements(p_questions) with ordinality as x(item, ordinal);
end;
$$;

create or replace function public.close_session_assessment(p_assessment_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_points numeric;
begin
  select a.session_id into v_session_id from public.assessments a where a.id = p_assessment_id and not a.is_closed;
  if v_session_id is null or not (select public.is_session_teacher(v_session_id)) then
    raise exception 'Only the assigned teacher may close this test' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.sessions s join public.session_state ss on ss.session_id = s.id
    where s.id = v_session_id and s.status = 'running' and ss.phase = 'assessment' and ss.active_assessment_id = p_assessment_id
  ) then raise exception 'This test is not currently open' using errcode = '55000'; end if;
  select coalesce(sum(q.points), 0) into v_points from public.questions q where q.assessment_id = p_assessment_id;
  if v_points <> 10 then raise exception 'Test question points must total ten' using errcode = '23514'; end if;
  update public.assessments set is_closed = true where id = p_assessment_id;
end;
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
    return jsonb_build_object('submission_id', v_old.id, 'score', v_old.score, 'feedback', v_old.feedback, 'submitted_at', v_old.submitted_at, 'duplicate', true);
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
  end if;
  return jsonb_build_object('submission_id', v_old.id, 'score', v_old.score, 'auto_score', v_old.auto_score, 'status', v_old.status, 'feedback', v_old.feedback, 'submitted_at', v_old.submitted_at, 'duplicate', false);
end;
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
  select coalesce(sum(q.points), 0) into v_max from public.questions q where q.activity_id = v_submission.activity_id;
  if p_score < v_submission.auto_score or p_score < 0 or p_score > v_max then raise exception 'Final score is outside the allowable range' using errcode = '22023'; end if;
  if not exists (select 1 from public.questions q where q.activity_id = v_submission.activity_id and q.type = 'open'::public.question_type) then raise exception 'This activity has no open answers to grade' using errcode = '55000'; end if;
  update public.activity_submissions set score = p_score, status = 'graded'::public.submission_status where id = p_submission_id;
  return v_submission.session_id;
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
  if v_total = 0 or jsonb_object_length(p_answers) <> v_total
     or exists (select 1 from public.questions q where q.assessment_id = p_assessment_id and not (p_answers ? q.id::text))
     or exists (select 1 from jsonb_object_keys(p_answers) key where not exists (select 1 from public.questions q where q.assessment_id = p_assessment_id and q.id::text = key)) then
    raise exception 'Answers do not match the test questions' using errcode = '22023';
  end if;
  select coalesce(sum(q.points),0), coalesce(bool_or(q.type = 'open'::public.question_type),false),
         coalesce(sum(case when q.type <> 'open'::public.question_type and q.correct_answer is not distinct from (p_answers->q.id::text) then q.points else 0 end),0)
  into v_total, v_has_open, v_auto from public.questions q where q.assessment_id = p_assessment_id;
  if v_total <> 10 then raise exception 'Test question points must total ten' using errcode = '23514'; end if;
  insert into public.submissions(session_id, assessment_id, student_id, answers, client_request_id, source, status)
  values (v_session_id, p_assessment_id, v_student_id, p_answers, p_client_request_id, 'online'::public.submission_source,
    case when v_has_open then 'submitted'::public.submission_status else 'graded'::public.submission_status end)
  on conflict (client_request_id) do nothing returning * into v_old;
  if v_old.id is null then
    select * into v_old from public.submissions where client_request_id = p_client_request_id;
    if v_old.assessment_id <> p_assessment_id or v_old.student_id <> v_student_id then raise exception 'Request id already used' using errcode = '42501'; end if;
    return jsonb_build_object('submission_id', v_old.id, 'status', v_old.status, 'submitted_at', v_old.submitted_at, 'duplicate', true);
  end if;
  insert into public.submission_grades(session_id, submission_id, assessment_id, student_id, auto_score, final_score)
  values (v_session_id, v_old.id, p_assessment_id, v_student_id, v_auto, case when v_has_open then null else v_auto end);
  if not v_has_open then
    insert into public.scores(session_id, assessment_id, student_id, score, source, graded_by)
    values (v_session_id, p_assessment_id, v_student_id, v_auto, 'online'::public.submission_source, null)
    on conflict (assessment_id, student_id) do update set score = excluded.score, source = excluded.source, graded_by = null;
  end if;
  return jsonb_build_object('submission_id', v_old.id, 'status', v_old.status, 'submitted_at', v_old.submitted_at, 'duplicate', false);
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
  returning * into v_old;
  insert into public.submission_grades(session_id, submission_id, assessment_id, student_id, final_score, graded_by)
  values (v_session_id, v_old.id, p_assessment_id, p_student_id, p_score, v_actor);
  insert into public.scores(session_id, assessment_id, student_id, score, source, graded_by)
  values (v_session_id, p_assessment_id, p_student_id, p_score, p_source, v_actor)
  on conflict (assessment_id, student_id) do update set score = excluded.score, source = excluded.source, graded_by = excluded.graded_by;
  return jsonb_build_object('submission_id', v_old.id, 'submitted_at', v_old.submitted_at, 'duplicate', false);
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

create or replace function public.record_activity_participation(p_activity_id uuid, p_student_id uuid, p_participated boolean, p_notes text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session_id uuid;
begin
  select session_id into v_session_id from public.activities where id = p_activity_id and station = 'movement'::public.station_code;
  if v_session_id is null or (select public.current_role()) not in ('teacher'::public.app_role, 'observer'::public.app_role)
     or not (select public.is_assigned_to_session(v_session_id)) then raise exception 'Only assigned staff may record movement participation' using errcode = '42501'; end if;
  if p_notes is null or length(p_notes) > 2000 then raise exception 'Invalid participation note' using errcode = '22023'; end if;
  insert into public.activity_participation(session_id, activity_id, student_id, participated, notes, recorded_by)
  values (v_session_id, p_activity_id, p_student_id, p_participated, p_notes, (select auth.uid()))
  on conflict (activity_id, student_id) do update set participated = excluded.participated, notes = excluded.notes, recorded_by = excluded.recorded_by, updated_at = now();
end;
$$;

create or replace function public.get_teacher_assessment_attempts(p_session_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case when public.is_session_teacher(p_session_id) then coalesce(jsonb_agg(jsonb_build_object(
    'id', sub.id, 'assessment_id', sub.assessment_id, 'student_id', sub.student_id,
    'student_code', st.code, 'display_name', st.display_name, 'answers', sub.answers,
    'source', sub.source, 'status', sub.status, 'submitted_at', sub.submitted_at,
    'auto_score', sg.auto_score, 'score', coalesce(sg.final_score, sc.score)
  ) order by sub.submitted_at desc), '[]'::jsonb)
  else '[]'::jsonb end
  from public.submissions sub
  join public.students st on st.id = sub.student_id
  left join public.submission_grades sg on sg.session_id = sub.session_id and sg.submission_id = sub.id
  left join public.scores sc on sc.assessment_id = sub.assessment_id and sc.student_id = sub.student_id
  where sub.session_id = p_session_id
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
    'status', sub.status, 'submitted_at', sub.submitted_at
  ) order by sub.submitted_at desc), '[]'::jsonb)
  else '[]'::jsonb end
  from public.activity_submissions sub
  join public.students st on st.id = sub.student_id
  where sub.session_id = p_session_id
$$;

create or replace function public.get_teacher_activity_participation(p_session_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case when public.current_role() in ('teacher'::public.app_role, 'observer'::public.app_role) and public.is_assigned_to_session(p_session_id) then coalesce(jsonb_agg(jsonb_build_object(
    'id', ap.id, 'activity_id', ap.activity_id, 'student_id', ap.student_id,
    'student_code', st.code, 'display_name', st.display_name, 'participated', ap.participated, 'notes', ap.notes
  ) order by st.code), '[]'::jsonb) else '[]'::jsonb end
  from public.activity_participation ap join public.students st on st.id = ap.student_id
  where ap.session_id = p_session_id
$$;

create or replace function public.get_teacher_individual_task(p_session_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case when public.is_session_teacher(p_session_id)
    then (select jsonb_build_object('title', it.title, 'instructions', it.instructions, 'required_parts', it.required_parts) from public.individual_tasks it where it.session_id = p_session_id)
    else null::jsonb end
$$;

create policy activity_files_objects_delete on storage.objects
for delete to authenticated using (
  bucket_id = 'activity-files' and exists (
    select 1 from public.activity_files f where f.bucket_id = storage.objects.bucket_id
      and f.storage_path = storage.objects.name and public.is_session_teacher(f.session_id)
  )
);

revoke all on function public.save_activity_content(uuid, public.station_code, text, text, smallint, text, text, text, text, text) from public, anon;
revoke all on function public.save_individual_task(uuid, text, text, text) from public, anon;
revoke all on function public.get_student_individual_task(uuid) from public, anon;
revoke all on function public.replace_activity_questions(uuid, jsonb) from public, anon;
revoke all on function public.replace_assessment_questions(uuid, jsonb) from public, anon;
revoke all on function public.close_session_assessment(uuid) from public, anon;
revoke all on function public.submit_activity_answers(uuid, uuid, jsonb) from public, anon;
revoke all on function public.grade_activity_submission(uuid, numeric) from public, anon;
revoke all on function public.submit_assessment_attempt(uuid, uuid, jsonb) from public, anon;
revoke all on function public.record_paper_assessment_result(uuid, uuid, uuid, numeric, public.submission_source) from public, anon;
revoke all on function public.grade_assessment_submission(uuid, numeric) from public, anon;
revoke all on function public.record_activity_participation(uuid, uuid, boolean, text) from public, anon;
revoke all on function public.get_teacher_assessment_attempts(uuid) from public, anon;
revoke all on function public.get_teacher_activity_attempts(uuid) from public, anon;
revoke all on function public.get_teacher_activity_participation(uuid) from public, anon;
revoke all on function public.get_teacher_individual_task(uuid) from public, anon;

grant execute on function public.save_activity_content(uuid, public.station_code, text, text, smallint, text, text, text, text, text) to authenticated;
grant execute on function public.save_individual_task(uuid, text, text, text) to authenticated;
grant execute on function public.get_student_individual_task(uuid) to authenticated;
grant execute on function public.replace_activity_questions(uuid, jsonb) to authenticated;
grant execute on function public.replace_assessment_questions(uuid, jsonb) to authenticated;
grant execute on function public.close_session_assessment(uuid) to authenticated;
grant execute on function public.submit_activity_answers(uuid, uuid, jsonb) to authenticated;
grant execute on function public.grade_activity_submission(uuid, numeric) to authenticated;
grant execute on function public.submit_assessment_attempt(uuid, uuid, jsonb) to authenticated;
grant execute on function public.record_paper_assessment_result(uuid, uuid, uuid, numeric, public.submission_source) to authenticated;
grant execute on function public.grade_assessment_submission(uuid, numeric) to authenticated;
grant execute on function public.record_activity_participation(uuid, uuid, boolean, text) to authenticated;
grant execute on function public.get_teacher_assessment_attempts(uuid) to authenticated;
grant execute on function public.get_teacher_activity_attempts(uuid) to authenticated;
grant execute on function public.get_teacher_activity_participation(uuid) to authenticated;
grant execute on function public.get_teacher_individual_task(uuid) to authenticated;
