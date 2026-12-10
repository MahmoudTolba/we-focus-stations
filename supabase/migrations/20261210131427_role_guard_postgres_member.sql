-- Add the Supabase CLI temporary postgres-member login to the trusted seed context.
-- CREATE OR REPLACE preserves the existing function owner, trigger attachment, and ACL.
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request_role text := (select auth.jwt() ->> 'role');
begin
  if new.role is not distinct from old.role then
    return new;
  end if;

  -- Authenticated and anonymous JWTs always take this path, including when auth.uid() is null.
  -- An authenticated user may change a role only when their existing app profile is admin.
  if v_request_role in ('anon', 'authenticated') then
    if v_request_role = 'authenticated'
       and public.current_role() = 'admin'::public.app_role then
      return new;
    end if;
    raise exception 'Only an administrator may change application roles' using errcode = '42501';
  end if;

  -- Supabase service-role requests carry this JWT role, not the SECURITY DEFINER owner role.
  if v_request_role = 'service_role' then
    return new;
  end if;

  -- Migrations/seeds connect directly. auth.uid() must be NULL and the login role trusted.
  if (select auth.uid()) is null
     and (
       session_user::text in ('postgres', 'supabase_admin', 'supabase_migrations_admin')
       or pg_has_role(session_user, 'postgres', 'member')
     ) then
    return new;
  end if;

  raise exception 'Only an administrator may change application roles' using errcode = '42501';
end;
$$;
