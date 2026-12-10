-- Local development fixtures only. No passwords or production identifiers are stored here.
begin;

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
 ('10000000-0000-4000-8000-000000000001','authenticated','authenticated','admin@example.test','',now(),'{}','{"full_name":"Local Admin"}',now(),now()),
 ('10000000-0000-4000-8000-000000000002','authenticated','authenticated','teacher@example.test','',now(),'{}','{"full_name":"Local Teacher"}',now(),now()),
 ('10000000-0000-4000-8000-000000000003','authenticated','authenticated','observer@example.test','',now(),'{}','{"full_name":"Local Observer"}',now(),now()),
 ('10000000-0000-4000-8000-000000000004','authenticated','authenticated','supervisor@example.test','',now(),'{}','{"full_name":"Local Supervisor"}',now(),now()),
 ('10000000-0000-4000-8000-000000000005','authenticated','authenticated','student@example.test','',now(),'{}','{"full_name":"Local Student 01"}',now(),now())
on conflict (id) do nothing;

update public.profiles set role = case id
 when '10000000-0000-4000-8000-000000000001' then 'admin'::public.app_role
 when '10000000-0000-4000-8000-000000000002' then 'teacher'::public.app_role
 when '10000000-0000-4000-8000-000000000003' then 'observer'::public.app_role
 when '10000000-0000-4000-8000-000000000004' then 'supervisor'::public.app_role
 else 'student'::public.app_role end
where id between '10000000-0000-4000-8000-000000000001' and '10000000-0000-4000-8000-000000000005';

insert into public.classes (id, name, academic_year) values ('20000000-0000-4000-8000-000000000001','1B','2026-2027') on conflict do nothing;
insert into public.students (id,class_id,code,display_name)
select ('30000000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,'20000000-0000-4000-8000-000000000001','ST'||lpad(n::text,2,'0'),'Student '||lpad(n::text,2,'0')
from generate_series(1,20) n on conflict (class_id,code) do nothing;
update public.profiles set student_id='30000000-0000-4000-8000-000000000001'
where id='10000000-0000-4000-8000-000000000005';

insert into public.class_assignments(profile_id,class_id,role,assigned_by) values
 ('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','teacher','10000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','observer','10000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001','supervisor','10000000-0000-4000-8000-000000000001') on conflict do nothing;

insert into public.sessions(id,class_id,teacher_id,lesson_title,session_date,start_time,end_time,measurement_type,mode,status)
values ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','Local rotation demo',current_date,time '12:30',time '13:15','during','stations','ready') on conflict (id) do nothing;
insert into public.session_participants(session_id,student_id)
select '40000000-0000-4000-8000-000000000001',id from public.students where class_id='20000000-0000-4000-8000-000000000001'
on conflict (session_id,student_id) do nothing;
insert into public."groups"(id,session_id,name,display_order) values
 ('50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','A',1),
 ('50000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001','B',2),
 ('50000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000001','C',3) on conflict (id) do nothing;
insert into public.group_members(session_id,group_id,student_id)
select '40000000-0000-4000-8000-000000000001',
 case when n<=7 then '50000000-0000-4000-8000-000000000001'::uuid when n<=14 then '50000000-0000-4000-8000-000000000002'::uuid else '50000000-0000-4000-8000-000000000003'::uuid end,
 ('30000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from generate_series(1,20) n
on conflict (session_id,student_id) do nothing;
-- Latin square: A D/M/W, B M/W/D, C W/D/M.
insert into public.rotations(session_id,group_id,round,station) values
 ('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',1,'digital'),('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',2,'movement'),('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',3,'writing'),
 ('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002',1,'movement'),('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002',2,'writing'),('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002',3,'digital'),
 ('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000003',1,'writing'),('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000003',2,'digital'),('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000003',3,'movement') on conflict do nothing;

insert into public.attendance(session_id,student_id,status,recorded_by)
select '40000000-0000-4000-8000-000000000001',id,'present','10000000-0000-4000-8000-000000000002'
from public.students where class_id='20000000-0000-4000-8000-000000000001' on conflict do nothing;

insert into public.assessments(id,session_id,kind,total_points,is_closed,created_by)
values ('60000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','post',10,true,'10000000-0000-4000-8000-000000000002') on conflict (id) do nothing;
insert into public.scores(session_id,assessment_id,student_id,score,source,graded_by)
select '40000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',id,
 case when code='ST01' then 8 else 6 end,'paper','10000000-0000-4000-8000-000000000002'
from public.students where class_id='20000000-0000-4000-8000-000000000001' and code in ('ST01','ST02')
on conflict (assessment_id,student_id) do nothing;
insert into public.submissions(session_id,assessment_id,student_id,answers,client_request_id,source)
select '40000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',id,'{}',
 case when code='ST01' then '70000000-0000-4000-8000-000000000001'::uuid else '70000000-0000-4000-8000-000000000002'::uuid end,'paper'
from public.students where class_id='20000000-0000-4000-8000-000000000001' and code in ('ST01','ST02')
on conflict (client_request_id) do nothing;

commit;
