-- Task G: profile display names must never default to a role word.
-- Previously handle_new_auth_user() fell back to 'Student' and anonymous
-- profiles were inserted with full_name = 'Student', so e.g. a dashboard-
-- created admin without name metadata displayed as "Student" in the UI.
-- New fallback order: full_name metadata, name metadata, email local part,
-- otherwise NULL (column made nullable). Existing role-word names are
-- repaired from the linked auth.users row.

alter table public.profiles alter column full_name drop not null;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, full_name, locale)
  values (
    new.id,
    'student'::public.app_role,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), '')
    ),
    'ar'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.handle_anonymous_student_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.is_anonymous, false) then
    insert into public.profiles(id, role, full_name, locale)
    values (
      new.id,
      'student'::public.app_role,
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), '')
      ),
      'ar'
    )
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;

revoke all on function public.handle_anonymous_student_profile() from public, anon, authenticated, service_role;
grant execute on function public.handle_anonymous_student_profile() to supabase_auth_admin, service_role;

update public.profiles p
set full_name = coalesce(
  nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
  nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
  nullif(split_part(coalesce(u.email, ''), '@', 1), '')
)
from auth.users u
where u.id = p.id
  and (
    p.full_name is null
    or btrim(p.full_name) = ''
    or lower(btrim(p.full_name)) in ('student', 'admin', 'teacher', 'observer', 'supervisor')
  );
