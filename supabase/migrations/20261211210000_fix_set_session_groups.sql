-- Task H3 fix: set_session_groups failed at runtime with SQLSTATE 42702
-- ("column reference \"value\" is ambiguous") because the lateral alias
-- `value` collided with the output column name of jsonb_array_elements_text
-- in the validation subqueries. Identical logic and validations, with
-- unambiguous aliases (`entry` / `elem`).

create or replace function public.set_session_groups(p_session_id uuid, p_groups jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_class_id uuid;
  v_role public.app_role;
  v_teacher_id uuid;
  v_status public.session_status;
  v_approved_at timestamptz;
  v_group record;
  v_group_id uuid;
  v_member_count integer;
  v_class_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_role := (select public.current_role());
  if v_role not in ('admin'::public.app_role, 'teacher'::public.app_role) then
    raise exception 'Only teachers and administrators may assign groups' using errcode = '42501';
  end if;
  select s.class_id, s.teacher_id, s.status, s.approved_at
    into v_class_id, v_teacher_id, v_status, v_approved_at
    from public.sessions s where s.id = p_session_id for update;
  if not found then raise exception 'Session is not available' using errcode = '42501'; end if;
  if v_role = 'teacher'::public.app_role and v_teacher_id <> (select auth.uid()) then
    raise exception 'Only the session teacher may assign groups' using errcode = '42501';
  end if;
  if v_status not in ('draft'::public.session_status, 'ready'::public.session_status) or v_approved_at is not null then
    raise exception 'Session planning is locked after start or approval' using errcode = '42501';
  end if;
  if jsonb_typeof(p_groups) <> 'array' or jsonb_array_length(p_groups) <> 3 then
    raise exception 'Exactly three groups are required' using errcode = '22023';
  end if;
  if (select count(distinct g->>'name') from jsonb_array_elements(p_groups) g) <> 3
     or exists (select 1 from jsonb_array_elements(p_groups) g where g->>'name' not in ('A','B','C') or jsonb_typeof(g->'students') <> 'array') then
    raise exception 'Groups A, B, and C are required' using errcode = '22023';
  end if;

  select count(*)::integer into v_member_count from (
    select elem::uuid as student_id from jsonb_array_elements(p_groups) g
    cross join lateral jsonb_array_elements_text(g->'students') elem
  ) assigned;
  select count(*)::integer into v_class_count from public.students st where st.class_id = v_class_id;
  if v_member_count <> v_class_count or
     (select count(distinct elem) from jsonb_array_elements(p_groups) g
        cross join lateral jsonb_array_elements_text(g->'students') elem) <> v_class_count or
     exists (select 1 from jsonb_array_elements(p_groups) g
        cross join lateral jsonb_array_elements_text(g->'students') elem
        where not exists (select 1 from public.students st where st.id = elem::uuid and st.class_id = v_class_id)) then
    raise exception 'Every student in the class must be assigned exactly once' using errcode = '22023';
  end if;

  for v_group in select entry->>'name' as name, entry->'students' as students from jsonb_array_elements(p_groups) entry loop
    insert into public."groups"(session_id, name, display_order)
    values (p_session_id, v_group.name, case v_group.name when 'A' then 1 when 'B' then 2 else 3 end)
    on conflict (session_id, name) do update set display_order = excluded.display_order
    returning id into v_group_id;
    delete from public.group_members where session_id = p_session_id and group_id = v_group_id;
    insert into public.group_members(session_id,group_id,student_id)
    select p_session_id, v_group_id, elem::uuid from jsonb_array_elements_text(v_group.students) elem;
    delete from public.rotations where session_id = p_session_id and group_id = v_group_id;
    insert into public.rotations(session_id,group_id,round,station)
    values (p_session_id, v_group_id, 1, case v_group.name when 'A' then 'digital'::public.station_code when 'B' then 'movement'::public.station_code else 'writing'::public.station_code end),
           (p_session_id, v_group_id, 2, case v_group.name when 'A' then 'movement'::public.station_code when 'B' then 'writing'::public.station_code else 'digital'::public.station_code end),
           (p_session_id, v_group_id, 3, case v_group.name when 'A' then 'writing'::public.station_code when 'B' then 'digital'::public.station_code else 'movement'::public.station_code end);
  end loop;
end;
$$;

revoke all on function public.set_session_groups(uuid, jsonb) from public, anon;
grant execute on function public.set_session_groups(uuid, jsonb) to authenticated;
