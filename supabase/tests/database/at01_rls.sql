-- AT-01 RLS tests (Task 9A). Run against a LOCAL Supabase database only:
--   supabase db reset   (applies migrations + seed)
--   psql "$LOCAL_DATABASE_URL" -f supabase/tests/database/at01_rls.sql
-- Everything runs inside one transaction that rolls back, so fixtures leave
-- no trace. Requires the Task 9A hardening migration to be applied locally.
begin;

create or replace function pg_temp.act_as(p_uid uuid) returns void
language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', p_uid::text, 'role', 'authenticated')::text, true);
end $$;

-- ---------------------------------------------------------------- fixtures
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('a0000000-0000-4000-8000-000000000001','authenticated','authenticated','at01-teacher-a@test.local','','{}','{"full_name":"AT01 Teacher A"}',now(),now()),
  ('a0000000-0000-4000-8000-000000000002','authenticated','authenticated','at01-teacher-b@test.local','','{}','{"full_name":"AT01 Teacher B"}',now(),now()),
  ('a0000000-0000-4000-8000-000000000003','authenticated','authenticated','at01-observer-a@test.local','','{}','{"full_name":"AT01 Observer A"}',now(),now()),
  ('a0000000-0000-4000-8000-000000000004','authenticated','authenticated','at01-student-a1@test.local','','{}','{"full_name":"AT01 Student A1"}',now(),now()),
  ('a0000000-0000-4000-8000-000000000005','authenticated','authenticated','at01-student-a2@test.local','','{}','{"full_name":"AT01 Student A2"}',now(),now()),
  ('a0000000-0000-4000-8000-000000000006','authenticated','authenticated','at01-student-b1@test.local','','{}','{"full_name":"AT01 Student B1"}',now(),now())
on conflict (id) do nothing;

update public.profiles set role = case id
  when 'a0000000-0000-4000-8000-000000000001' then 'teacher'::public.app_role
  when 'a0000000-0000-4000-8000-000000000002' then 'teacher'::public.app_role
  when 'a0000000-0000-4000-8000-000000000003' then 'observer'::public.app_role
  else 'student'::public.app_role end
where id between 'a0000000-0000-4000-8000-000000000001' and 'a0000000-0000-4000-8000-000000000006';

insert into public.classes (id, name) values
  ('b0000000-0000-4000-8000-000000000001','AT01-A'),
  ('b0000000-0000-4000-8000-000000000002','AT01-B')
on conflict (id) do nothing;

insert into public.students (id, class_id, code, display_name) values
  ('c0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','STA1','AT01 A1'),
  ('c0000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000001','STA2','AT01 A2'),
  ('c0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000002','STB1','AT01 B1')
on conflict (id) do nothing;

update public.profiles set student_id = 'c0000000-0000-4000-8000-000000000001'
  where id = 'a0000000-0000-4000-8000-000000000004';
update public.profiles set student_id = 'c0000000-0000-4000-8000-000000000002'
  where id = 'a0000000-0000-4000-8000-000000000005';
update public.profiles set student_id = 'c0000000-0000-4000-8000-000000000003'
  where id = 'a0000000-0000-4000-8000-000000000006';

insert into public.class_assignments (profile_id, class_id, role, assigned_by) values
  ('a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','teacher','a0000000-0000-4000-8000-000000000001'),
  ('a0000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000002','teacher','a0000000-0000-4000-8000-000000000002'),
  ('a0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000001','observer','a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.sessions (id, class_id, teacher_id, lesson_title, session_date, start_time, end_time, measurement_type, mode, status) values
  ('d0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','AT01 session A','2026-10-05','12:30','13:15','pre','stations','running'),
  ('d0000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','AT01 session A closed','2026-10-06','12:30','13:15','post','stations','running'),
  ('d0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000002','AT01 session B','2026-10-05','12:30','13:15','pre','stations','running')
on conflict (id) do nothing;

insert into public.session_participants (session_id, student_id) values
  ('d0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001'),
  ('d0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000002'),
  ('d0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000001'),
  ('d0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000002'),
  ('d0000000-0000-4000-8000-000000000003','c0000000-0000-4000-8000-000000000003')
on conflict do nothing;

insert into public.attendance (session_id, student_id, status, recorded_by) values
  ('d0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','present','a0000000-0000-4000-8000-000000000001'),
  ('d0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000001','present','a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.assessments (id, session_id, kind, total_points, is_closed, created_by) values
  ('e0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','pre',10,false,'a0000000-0000-4000-8000-000000000001'),
  ('e0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002','post',10,true,'a0000000-0000-4000-8000-000000000001')
on conflict (id) do nothing;

insert into public.questions (assessment_id, type, body, options, correct_answer, feedback, points, display_order) values
  ('e0000000-0000-4000-8000-000000000001','mcq','Open key question','["A","B"]'::jsonb,'"A"','because A',10,1),
  ('e0000000-0000-4000-8000-000000000002','mcq','Closed key question','["A","B"]'::jsonb,'"B"','because B',10,1)
on conflict do nothing;

insert into public.session_state (session_id, phase, round, active_assessment_id, phase_durations, updated_by) values
  ('d0000000-0000-4000-8000-000000000001','assessment',null,'e0000000-0000-4000-8000-000000000001','{}'::jsonb,'a0000000-0000-4000-8000-000000000001'),
  ('d0000000-0000-4000-8000-000000000002','assessment',null,'e0000000-0000-4000-8000-000000000002','{}'::jsonb,'a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.scores (session_id, assessment_id, student_id, score, source, graded_by) values
  ('d0000000-0000-4000-8000-000000000002','e0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000001',7,'paper','a0000000-0000-4000-8000-000000000001'),
  ('d0000000-0000-4000-8000-000000000002','e0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000002',9,'paper','a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.activities (id, session_id, station, title, instructions, duration_min, created_by) values
  ('f0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','digital','AT01 activity','do it',7,'a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.activity_files (activity_id, session_id, storage_path, content_type, uploaded_by) values
  ('f0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','at01/activity-a.pdf','application/pdf','a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.evidence (session_id, student_id, storage_path, kind, author_id) values
  ('d0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','at01/evidence-a.pdf','student_work','a0000000-0000-4000-8000-000000000003')
on conflict do nothing;

insert into storage.objects (bucket_id, name, owner) values
  ('activity-files','at01/activity-a.pdf','a0000000-0000-4000-8000-000000000001'),
  ('evidence','at01/evidence-a.pdf','a0000000-0000-4000-8000-000000000003')
on conflict do nothing;

-- ------------------------------------------------------------------- tests
do $$
declare n int; leaked boolean;
begin
  -- Student A1: cannot read a classmate, another class's student, or session.
  perform pg_temp.act_as('a0000000-0000-4000-8000-000000000004');
  select count(*) into n from public.students where id = 'c0000000-0000-4000-8000-000000000002';
  if n <> 0 then raise exception 'AT-01 FAIL: student read a classmate row'; end if;
  select count(*) into n from public.students where id = 'c0000000-0000-4000-8000-000000000003';
  if n <> 0 then raise exception 'AT-01 FAIL: student read another class student'; end if;
  select count(*) into n from public.sessions where id = 'd0000000-0000-4000-8000-000000000003';
  if n <> 0 then raise exception 'AT-01 FAIL: student read another class session'; end if;

  -- No direct access to questions (and therefore no answer keys) at all.
  select count(*) into n from public.questions where assessment_id = 'e0000000-0000-4000-8000-000000000001';
  if n <> 0 then raise exception 'AT-01 FAIL: student read questions directly'; end if;

  -- RPC masks keys while the test is open...
  select bool_or(correct_answer is not null) into leaked
    from public.get_current_student_questions('d0000000-0000-4000-8000-000000000001');
  if leaked then raise exception 'AT-01 FAIL: open-test answer key leaked via RPC'; end if;

  -- ...and reveals them after the test is closed (separate closed session).
  select bool_or(correct_answer is not null) into leaked
    from public.get_current_student_questions('d0000000-0000-4000-8000-000000000002');
  if not coalesce(leaked, false) then raise exception 'AT-01 FAIL: closed-test key not revealed'; end if;

  -- Own closed score visible; classmate's score invisible.
  select count(*) into n from public.scores
    where assessment_id = 'e0000000-0000-4000-8000-000000000002'
      and student_id = 'c0000000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'AT-01 FAIL: student cannot read own closed score'; end if;
  select count(*) into n from public.scores
    where assessment_id = 'e0000000-0000-4000-8000-000000000002'
      and student_id = 'c0000000-0000-4000-8000-000000000002';
  if n <> 0 then raise exception 'AT-01 FAIL: student read a classmate score'; end if;

  -- No evidence rows or storage objects.
  select count(*) into n from public.evidence where session_id = 'd0000000-0000-4000-8000-000000000001';
  if n <> 0 then raise exception 'AT-01 FAIL: student read evidence rows'; end if;
  select count(*) into n from storage.objects where bucket_id = 'evidence' and name = 'at01/evidence-a.pdf';
  if n <> 0 then raise exception 'AT-01 FAIL: student read evidence object'; end if;
  select count(*) into n from storage.objects where bucket_id = 'activity-files' and name = 'at01/activity-a.pdf';
  if n <> 0 then raise exception 'AT-01 FAIL: student read other activity file object'; end if;

  -- KPI views are staff-only through security_invoker + role filter.
  select count(*) into n from public.v_kpi_completion where session_id = 'd0000000-0000-4000-8000-000000000001';
  if n <> 0 then raise exception 'AT-01 FAIL: student read KPI view'; end if;

  -- Direct submission inserts are denied (RPC-only path since Task 9A).
  begin
    insert into public.submissions (session_id, assessment_id, student_id, answers, client_request_id, source)
    values ('d0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000001',
            'c0000000-0000-4000-8000-000000000001','{}'::jsonb, gen_random_uuid(), 'online');
    raise exception 'AT-01 FAIL: student inserted a submission directly';
  exception when insufficient_privilege then
    null; -- expected
  end;

  -- Teacher B (assigned only to class B) sees nothing from class A.
  perform pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
  select count(*) into n from public.sessions where id = 'd0000000-0000-4000-8000-000000000001';
  if n <> 0 then raise exception 'AT-01 FAIL: unassigned teacher read another class session'; end if;
  select count(*) into n from public.activities where session_id = 'd0000000-0000-4000-8000-000000000001';
  if n <> 0 then raise exception 'AT-01 FAIL: unassigned teacher read activities'; end if;

  -- Assigned observer can read the evidence object and record an alert.
  perform pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
  select count(*) into n from storage.objects where bucket_id = 'evidence' and name = 'at01/evidence-a.pdf';
  if n <> 1 then raise exception 'AT-01 FAIL: assigned observer cannot read evidence object'; end if;
  insert into public.redirections (session_id, at_time, student_id, is_group, reason, observer_id)
  values ('d0000000-0000-4000-8000-000000000001','12:45:00','c0000000-0000-4000-8000-000000000001',false,'AT01 probe','a0000000-0000-4000-8000-000000000003');

  raise notice 'AT-01 RLS checks passed';
end $$;

select 'AT-01 RLS tests passed' as result;
rollback;
