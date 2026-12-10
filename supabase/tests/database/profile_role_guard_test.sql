create extension if not exists pgtap with schema extensions;
begin;
select plan(6);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
select throws_ok(
  $$update public.profiles set role = 'admin' where id = '10000000-0000-4000-8000-000000000005'$$,
  '42501',
  'Only an administrator may change application roles',
  'an authenticated non-admin cannot elevate their own app role'
);
select is(
  (select role::text from public.profiles where id = '10000000-0000-4000-8000-000000000005'),
  'student',
  'the rejected role change leaves the profile unchanged'
);

reset role;
select set_config('request.jwt.claims', '{}', true);
select lives_ok(
  $$update public.profiles set role = 'teacher' where id = '10000000-0000-4000-8000-000000000005'$$,
  'the direct database seed context can set fixture roles'
);
select is(
  (select role::text from public.profiles where id = '10000000-0000-4000-8000-000000000005'),
  'teacher',
  'the trusted seed role update is applied'
);

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select lives_ok(
  $$update public.profiles set role = 'student' where id = '10000000-0000-4000-8000-000000000005'$$,
  'a Supabase service-role request may update app roles'
);
select is(
  (select role::text from public.profiles where id = '10000000-0000-4000-8000-000000000005'),
  'student',
  'the service-role update is applied'
);

select * from finish();
rollback;
