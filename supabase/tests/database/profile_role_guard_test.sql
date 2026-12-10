create extension if not exists pgtap with schema extensions;
begin;
drop role if exists wfs_role_guard_seed_test_20261210;
create role wfs_role_guard_seed_test_20261210 nologin;
grant postgres to wfs_role_guard_seed_test_20261210;
grant authenticated to wfs_role_guard_seed_test_20261210;
select plan(12);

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
set local session authorization authenticator;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
select is(session_user::text, 'authenticator', 'the API simulation has authenticator as session_user');
select throws_ok(
  $$update public.profiles set role = 'admin' where id = '10000000-0000-4000-8000-000000000005'$$,
  '42501',
  'Only an administrator may change application roles',
  'an authenticated JWT cannot bypass the guard from an authenticator session'
);

reset role;
reset session authorization;
select set_config('request.jwt.claims', '{}', true);
select lives_ok(
  $$update public.profiles set role = 'teacher' where id = '10000000-0000-4000-8000-000000000005'$$,
  'a direct postgres seed context can set fixture roles'
);
select is(
  (select role::text from public.profiles where id = '10000000-0000-4000-8000-000000000005'),
  'teacher',
  'the direct postgres seed role update is applied'
);

set local session authorization wfs_role_guard_seed_test_20261210;
select is(session_user::text, 'wfs_role_guard_seed_test_20261210', 'the seed simulation uses its temporary login role');
select ok(pg_has_role(session_user, 'postgres', 'member'), 'the temporary seed login is a postgres member');
set local role postgres;
select lives_ok(
  $$update public.profiles set role = 'observer' where id = '10000000-0000-4000-8000-000000000005'$$,
  'a postgres-member seed login can change fixture roles'
);
reset role;
reset session authorization;
select is(
  (select role::text from public.profiles where id = '10000000-0000-4000-8000-000000000005'),
  'observer',
  'the postgres-member seed role update is applied'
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

reset role;
drop role wfs_role_guard_seed_test_20261210;
select * from finish();
rollback;
