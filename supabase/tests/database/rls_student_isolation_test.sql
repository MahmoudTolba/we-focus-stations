create extension if not exists pgtap with schema extensions;
begin;
select plan(6);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated"}', true);

select is((select count(*) from public.students), 1::bigint, 'student sees only their own student row');
select is((select count(*) from public.students where code = 'ST02'), 0::bigint, 'student cannot read a classmate student row');
select is((select count(*) from public.attendance), 1::bigint, 'student sees only their own attendance');
select is((select count(*) from public.attendance where student_id = '30000000-0000-4000-8000-000000000002'), 0::bigint, 'student cannot read classmate attendance');
select is((select count(*) from public.submissions), 1::bigint, 'student sees only their own submission');
select is((select count(*) from public.scores), 1::bigint, 'closed assessment exposes only the student score');

select * from finish();
rollback;
