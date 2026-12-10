-- WE Focus Stations core schema, grants, RLS, storage, audit rules and KPI views.
-- Apply only through Supabase migrations. Do not run against a linked/remote project here.

create schema if not exists private;
revoke all on schema private from public, anon;

create type public.app_role as enum ('admin', 'teacher', 'observer', 'supervisor', 'student');
create type public.measurement_type as enum ('pre', 'during', 'post');
create type public.session_mode as enum ('stations', 'traditional');
create type public.session_status as enum ('draft', 'ready', 'running', 'finished');
create type public.station_code as enum ('digital', 'movement', 'writing');
create type public.session_phase as enum ('setup', 'station', 'transition', 'exit', 'assessment', 'feedback', 'finished');
create type public.question_type as enum ('mcq', 'true_false', 'open');
create type public.assessment_kind as enum ('practice', 'pre', 'post', 'individual_task');
create type public.attendance_status as enum ('present', 'absent');
create type public.submission_source as enum ('online', 'paper', 'kahoot_manual', 'import');
create type public.submission_status as enum ('submitted', 'graded', 'invalidated');
create type public.observation_value as enum ('on_task', 'off_task', 'unavailable');
create type public.redirection_excluded_type as enum ('content_explanation', 'transition_signal');
create type public.qualitative_axis as enum ('focus', 'participation', 'transition', 'completion');
create type public.evidence_kind as enum ('student_work', 'exit_ticket', 'observation_record');
create type public.kpi_code as enum ('kpi1_completion', 'kpi2_test_average', 'kpi3_on_task', 'kpi4_redirections');
create type public.approval_decision as enum ('approved', 'rejected');

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  academic_year text,
  created_at timestamptz not null default now(),
  unique (name, academic_year)
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  code text not null check (code ~ '^ST[0-9]{2,}$'),
  display_name text not null,
  created_at timestamptz not null default now(),
  unique (class_id, code),
  unique (class_id, id)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'student',
  full_name text not null,
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  student_id uuid unique references public.students(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (student_id is null or role = 'student')
);

create table public.class_assignments (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  role public.app_role not null check (role in ('teacher', 'observer', 'supervisor')),
  assigned_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (profile_id, class_id)
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete restrict,
  teacher_id uuid not null references public.profiles(id) on delete restrict,
  lesson_title text not null,
  session_date date not null,
  start_time time not null,
  end_time time not null,
  measurement_type public.measurement_type not null,
  mode public.session_mode not null default 'stations',
  status public.session_status not null default 'draft',
  approved_at timestamptz,
  approved_by uuid references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, class_id),
  unique (id, teacher_id),
  check (start_time < end_time),
  check ((approved_at is null) = (approved_by is null))
);

create table public.session_templates (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  lesson_title text not null,
  configuration jsonb not null default '{}'::jsonb check (jsonb_typeof(configuration) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.join_codes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{4,12}$'),
  expires_at timestamptz not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);

create table public.session_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete restrict,
  auth_user_id uuid references public.profiles(id) on delete set null,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  unique (session_id, student_id),
  unique (session_id, auth_user_id),
  unique (session_id, id)
);

create table public.stations (
  code public.station_code primary key,
  display_order smallint not null unique check (display_order between 1 and 3),
  created_at timestamptz not null default now()
);

insert into public.stations (code, display_order) values
  ('digital', 1), ('movement', 2), ('writing', 3);

create table public."groups" (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  name text not null,
  display_order smallint not null check (display_order > 0),
  created_at timestamptz not null default now(),
  unique (session_id, name),
  unique (session_id, display_order),
  unique (session_id, id)
);

create table public.group_members (
  session_id uuid not null,
  group_id uuid not null,
  student_id uuid not null references public.students(id) on delete restrict,
  assigned_at timestamptz not null default now(),
  primary key (session_id, student_id),
  foreign key (session_id, group_id) references public."groups"(session_id, id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete cascade
);

create table public.rotations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  group_id uuid not null,
  round smallint not null check (round between 1 and 3),
  station public.station_code not null references public.stations(code) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (session_id, group_id) references public."groups"(session_id, id) on delete cascade,
  unique (session_id, group_id, round),
  unique (session_id, group_id, station)
);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  kind public.assessment_kind not null,
  total_points numeric(6,2) not null default 10 check (total_points > 0),
  is_closed boolean not null default false,
  version integer not null default 1 check (version > 0),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (session_id, kind, version),
  unique (session_id, id)
);

create table public.session_state (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  phase public.session_phase not null default 'setup',
  round smallint check (round between 1 and 3),
  active_assessment_id uuid,
  phase_started_at timestamptz,
  paused_at timestamptz,
  paused_ms_total bigint not null default 0 check (paused_ms_total >= 0),
  phase_durations jsonb not null default '{}'::jsonb check (jsonb_typeof(phase_durations) = 'object'),
  updated_by uuid not null references public.profiles(id) on delete restrict,
  updated_at timestamptz not null default now(),
  foreign key (session_id, active_assessment_id) references public.assessments(session_id, id) on delete restrict,
  check ((phase = 'assessment') = (active_assessment_id is not null))
);

create table public.timer_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  action text not null check (action in ('start', 'pause', 'resume', 'finish', 'transition_confirm', 'adjust_duration', 'reconnect')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  actor uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  station public.station_code not null references public.stations(code) on delete restrict,
  title text not null,
  instructions text not null,
  duration_min smallint not null check (duration_min between 1 and 60),
  external_url text,
  kahoot_url text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, station),
  unique (session_id, id)
);

create table public.activity_files (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  activity_id uuid not null,
  bucket_id text not null default 'activity-files' check (bucket_id = 'activity-files'),
  storage_path text not null unique,
  content_type text not null,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (session_id, activity_id) references public.activities(session_id, id) on delete cascade
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid references public.activities(id) on delete cascade,
  assessment_id uuid references public.assessments(id) on delete cascade,
  type public.question_type not null,
  body text not null,
  options jsonb,
  correct_answer jsonb,
  feedback text,
  points numeric(6,2) not null default 1 check (points >= 0),
  display_order smallint not null default 1 check (display_order > 0),
  created_at timestamptz not null default now(),
  check ((activity_id is null) <> (assessment_id is null)),
  check (options is null or jsonb_typeof(options) in ('array', 'object')),
  check (case
    when type = 'mcq' then jsonb_typeof(options) = 'array' and jsonb_array_length(options) >= 2
    when type = 'true_false' then jsonb_typeof(options) = 'array'
    else true
  end),
  unique (activity_id, display_order),
  unique (assessment_id, display_order)
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  student_id uuid not null,
  status public.attendance_status not null,
  recorded_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete cascade,
  unique (session_id, student_id),
  unique (session_id, student_id, status)
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  assessment_id uuid not null,
  student_id uuid not null,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  client_request_id uuid not null unique,
  source public.submission_source not null,
  submitted_at timestamptz not null default now(),
  status public.submission_status not null default 'submitted',
  created_at timestamptz not null default now(),
  foreign key (session_id, assessment_id) references public.assessments(session_id, id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete cascade,
  unique (session_id, id)
);

create table public.scores (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  assessment_id uuid not null,
  student_id uuid not null,
  score numeric(5,2) not null check (score between 0 and 10),
  source public.submission_source not null,
  graded_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, assessment_id) references public.assessments(session_id, id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete cascade,
  unique (assessment_id, student_id),
  unique (session_id, student_id, id)
);

create table public.individual_task_completion (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  student_id uuid not null,
  completed boolean not null default false,
  on_time boolean not null default false,
  recorded_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete cascade,
  unique (session_id, student_id)
);

create table public.observation_slots (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  slot_time time not null check (slot_time in (time '12:44', time '12:49', time '12:54', time '12:59')),
  created_at timestamptz not null default now(),
  unique (session_id, slot_time),
  unique (session_id, id)
);

create table public.observations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  slot_id uuid not null,
  student_id uuid not null,
  value public.observation_value not null,
  observer_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, slot_id) references public.observation_slots(session_id, id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete cascade,
  unique (slot_id, student_id)
);

create table public.redirections (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  at_time time not null,
  student_id uuid,
  is_group boolean not null default false,
  station public.station_code references public.stations(code) on delete restrict,
  reason text not null,
  observer_id uuid not null references public.profiles(id) on delete restrict,
  excluded_type public.redirection_excluded_type,
  in_window boolean generated always as (at_time >= time '12:40' and at_time < time '13:00') stored,
  created_at timestamptz not null default now(),
  foreign key (session_id) references public.sessions(id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete restrict,
  check ((is_group and student_id is null) or (not is_group and student_id is not null))
);

create table public.qualitative_notes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  student_id uuid,
  axis public.qualitative_axis not null,
  station public.station_code references public.stations(code) on delete restrict,
  observed text not null,
  interpretation text not null,
  author_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id) references public.sessions(id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete restrict
);

create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  student_id uuid,
  bucket_id text not null default 'evidence' check (bucket_id = 'evidence'),
  storage_path text not null unique,
  kind public.evidence_kind not null,
  no_improvement boolean not null default false,
  suggested_changes text,
  author_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (session_id) references public.sessions(id) on delete cascade,
  foreign key (session_id, student_id) references public.session_participants(session_id, student_id) on delete restrict
);

create table public.targets (
  id uuid primary key default gen_random_uuid(),
  kpi public.kpi_code not null,
  value numeric(8,2) not null check (value >= 0),
  is_reference boolean not null default false,
  approved_by uuid references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_reference or approved_by is not null)
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  decision public.approval_decision not null,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  note text,
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id uuid not null,
  session_id uuid references public.sessions(id) on delete set null,
  old jsonb,
  new jsonb,
  reason text not null,
  actor uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index class_assignments_class_idx on public.class_assignments(class_id, role);
create index students_class_code_idx on public.students(class_id, code);
create index sessions_class_date_idx on public.sessions(class_id, session_date desc);
create index participants_auth_idx on public.session_participants(auth_user_id, session_id);
create index group_members_group_idx on public.group_members(session_id, group_id);
create index rotations_station_round_idx on public.rotations(session_id, round, station);
create index submissions_student_idx on public.submissions(session_id, student_id, submitted_at desc);
create index observations_session_slot_idx on public.observations(session_id, slot_id, value);
create index redirections_session_window_idx on public.redirections(session_id, at_time) where not is_group and excluded_type is null;
create index audit_log_session_idx on public.audit_log(session_id, created_at desc);

-- A new Auth identity starts with the least-privileged app role. Never trust user metadata for roles.
create function public.handle_new_auth_user()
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
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), 'Student'),
    'ar'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create function public.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and public.current_role() is distinct from 'admin'::public.app_role then
    raise exception 'Only an administrator may change application roles' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_role_change before update of role on public.profiles
for each row execute function public.guard_profile_role_change();

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger sessions_set_updated_at before update on public.sessions for each row execute function public.set_updated_at();
create trigger templates_set_updated_at before update on public.session_templates for each row execute function public.set_updated_at();
create trigger activities_set_updated_at before update on public.activities for each row execute function public.set_updated_at();
create trigger attendance_set_updated_at before update on public.attendance for each row execute function public.set_updated_at();
create trigger scores_set_updated_at before update on public.scores for each row execute function public.set_updated_at();
create trigger task_completion_set_updated_at before update on public.individual_task_completion for each row execute function public.set_updated_at();
create trigger observations_set_updated_at before update on public.observations for each row execute function public.set_updated_at();
create trigger notes_set_updated_at before update on public.qualitative_notes for each row execute function public.set_updated_at();
create trigger targets_set_updated_at before update on public.targets for each row execute function public.set_updated_at();
create trigger session_state_set_updated_at before update on public.session_state for each row execute function public.set_updated_at();

create function public.current_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles as p where p.id = (select auth.uid())
$$;

create function public.is_assigned_to_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.class_assignments as ca
    join public.profiles as p on p.id = ca.profile_id and p.role = ca.role
    where ca.profile_id = (select auth.uid())
      and ca.class_id = p_class_id
      and ca.role in ('teacher'::public.app_role, 'observer'::public.app_role, 'supervisor'::public.app_role)
  )
$$;

create function public.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.student_id from public.profiles as p
  where p.id = (select auth.uid()) and p.role = 'student'::public.app_role
$$;

create function public.is_assigned_to_session(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.sessions as s
    join public.class_assignments as ca on ca.class_id = s.class_id
    join public.profiles as p on p.id = ca.profile_id and p.role = ca.role
    where s.id = p_session_id and ca.profile_id = (select auth.uid())
      and ca.role in ('teacher'::public.app_role, 'observer'::public.app_role, 'supervisor'::public.app_role)
  )
$$;

create function public.is_session_teacher(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.sessions as s
    where s.id = p_session_id and s.teacher_id = (select auth.uid())
      and public.current_role() = 'teacher'::public.app_role
      and public.is_assigned_to_class(s.class_id)
  )
$$;

create function public.is_session_participant(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.session_participants as sp
    where sp.session_id = p_session_id
      and (sp.auth_user_id = (select auth.uid()) or sp.student_id = public.current_student_id())
  )
$$;

create function public.is_current_student_activity(p_activity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.activities as a
    join public.session_state as ss on ss.session_id = a.session_id and ss.phase = 'station'::public.session_phase
    join public.session_participants as sp on sp.session_id = a.session_id
    join public.group_members as gm on gm.session_id = sp.session_id and gm.student_id = sp.student_id
    join public.rotations as r on r.session_id = gm.session_id and r.group_id = gm.group_id
      and r.round = ss.round and r.station = a.station
    join public.sessions as s on s.id = a.session_id and s.status = 'running'::public.session_status
    where a.id = p_activity_id
      and (sp.auth_user_id = (select auth.uid()) or sp.student_id = public.current_student_id())
  )
$$;

create function public.join_session(p_join_code text, p_student_code text)
returns public.session_participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_student_id uuid;
  v_result public.session_participants;
  v_profile_role public.app_role;
  v_linked_student uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication is required to join a session' using errcode = '42501';
  end if;

  select p.role, p.student_id into v_profile_role, v_linked_student
  from public.profiles as p where p.id = (select auth.uid()) for update;
  if v_profile_role is distinct from 'student'::public.app_role then
    raise exception 'Only student accounts may join a session' using errcode = '42501';
  end if;

  select jc.session_id, st.id into v_session_id, v_student_id
  from public.join_codes as jc
  join public.sessions as s on s.id = jc.session_id
  join public.students as st on st.class_id = s.class_id and st.code = upper(btrim(p_student_code))
  where jc.code = upper(btrim(p_join_code))
    and jc.expires_at > now()
    and s.status in ('ready'::public.session_status, 'running'::public.session_status)
  order by jc.created_at desc
  limit 1;
  if v_session_id is null or v_student_id is null then
    raise exception 'The session code or student code is invalid or expired' using errcode = '22023';
  end if;
  if v_linked_student is not null and v_linked_student <> v_student_id then
    raise exception 'This student account is already linked to a different student' using errcode = '42501';
  end if;

  update public.profiles set student_id = v_student_id where id = (select auth.uid());
  insert into public.session_participants (session_id, student_id, auth_user_id, joined_at)
  values (v_session_id, v_student_id, (select auth.uid()), now())
  on conflict (session_id, student_id) do update
    set auth_user_id = excluded.auth_user_id,
        joined_at = coalesce(public.session_participants.joined_at, excluded.joined_at)
  where public.session_participants.auth_user_id is null
     or public.session_participants.auth_user_id = excluded.auth_user_id
  returning * into v_result;

  if v_result.id is null then
    raise exception 'This student is already linked to a different account in the session' using errcode = '23505';
  end if;
  return v_result;
end;
$$;

create function public.get_current_student_questions(p_session_id uuid)
returns table (
  question_id uuid,
  question_type public.question_type,
  body text,
  options jsonb,
  correct_answer jsonb,
  feedback text,
  points numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.type, q.body, q.options,
         case when ass.is_closed then q.correct_answer else null end,
         case when ass.is_closed then q.feedback else null end,
         q.points
  from public.questions as q
  join public.assessments as ass on ass.id = q.assessment_id
  join public.session_state as ss on ss.session_id = ass.session_id
  join public.sessions as s on s.id = ss.session_id and s.status = 'running'::public.session_status
  where ass.session_id = p_session_id
    and ss.phase = 'assessment'::public.session_phase
    and ss.active_assessment_id = ass.id
    and public.is_session_participant(p_session_id)
    and public.current_role() = 'student'::public.app_role
  union all
  select q.id, q.type, q.body, q.options, null::jsonb, null::text, q.points
  from public.questions as q
  join public.activities as a on a.id = q.activity_id
  join public.session_state as ss on ss.session_id = a.session_id and ss.phase = 'station'::public.session_phase
  join public.sessions as s on s.id = ss.session_id and s.status = 'running'::public.session_status
  where a.session_id = p_session_id
    and public.is_current_student_activity(a.id)
    and public.current_role() = 'student'::public.app_role
$$;

create function public.create_default_observation_slots()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.observation_slots(session_id, slot_time)
  values (new.id, time '12:44'), (new.id, time '12:49'), (new.id, time '12:54'), (new.id, time '12:59');
  return new;
end;
$$;

create trigger sessions_default_observation_slots
after insert on public.sessions
for each row execute function public.create_default_observation_slots();

create function public.validate_teacher_assignment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles as p
    join public.class_assignments as ca on ca.profile_id = p.id and ca.class_id = new.class_id
    where p.id = new.teacher_id and p.role = 'teacher'::public.app_role and ca.role = 'teacher'::public.app_role
  ) then
    raise exception 'The session teacher must be assigned as a teacher to its class' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger sessions_validate_teacher before insert or update of class_id, teacher_id on public.sessions
for each row execute function public.validate_teacher_assignment();

create function public.validate_session_student_link()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_session_class uuid;
  v_student_class uuid;
begin
  select s.class_id into v_session_class from public.sessions as s where s.id = new.session_id;
  select st.class_id into v_student_class from public.students as st where st.id = new.student_id;
  if v_session_class is null or v_student_class is distinct from v_session_class then
    raise exception 'Student and session must belong to the same class' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger participants_validate_class before insert or update of session_id, student_id on public.session_participants
for each row execute function public.validate_session_student_link();

create function public.validate_group_member_class()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_session_class uuid;
  v_student_class uuid;
begin
  select s.class_id into v_session_class from public.sessions as s where s.id = new.session_id;
  select st.class_id into v_student_class from public.students as st where st.id = new.student_id;
  if v_session_class is null or v_student_class is distinct from v_session_class then
    raise exception 'Group members must belong to the session class' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger group_members_validate_class before insert or update of session_id, student_id on public.group_members
for each row execute function public.validate_group_member_class();

create function public.enforce_present_student_result()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status public.attendance_status;
  v_session_id uuid;
  v_student_id uuid;
begin
  v_session_id := (to_jsonb(new) ->> 'session_id')::uuid;
  v_student_id := (to_jsonb(new) ->> 'student_id')::uuid;
  select a.status into v_status from public.attendance as a
  where a.session_id = v_session_id and a.student_id = v_student_id;
  if v_status is distinct from 'present'::public.attendance_status then
    raise exception 'A completed task or score requires a student marked present' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger task_completion_requires_presence before insert or update on public.individual_task_completion
for each row execute function public.enforce_present_student_result();
create trigger score_requires_presence before insert or update on public.scores
for each row execute function public.enforce_present_student_result();

create function public.prevent_absent_after_result()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'absent'::public.attendance_status and old.status is distinct from new.status and (
    exists (select 1 from public.individual_task_completion as c where c.session_id = new.session_id and c.student_id = new.student_id and c.completed)
    or exists (select 1 from public.scores as sc where sc.session_id = new.session_id and sc.student_id = new.student_id)
  ) then
    raise exception 'Attendance cannot be changed to absent while results exist' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger attendance_protect_results before update of status on public.attendance
for each row execute function public.prevent_absent_after_result();

create function public.protect_approved_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.approved_at is not null and new is distinct from old and public.current_role() <> 'admin'::public.app_role then
    raise exception 'Approved session details are locked' using errcode = '42501';
  end if;
  if old.approved_at is null and new.approved_at is not null then
    if public.current_role() not in ('admin'::public.app_role, 'supervisor'::public.app_role)
       or new.status <> 'finished'::public.session_status
       or new.approved_by is distinct from (select auth.uid()) then
      raise exception 'Only a supervisor may approve a finished session' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger sessions_protect_approval before update on public.sessions
for each row execute function public.protect_approved_session();

create function public.sync_session_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.session_status;
begin
  if new.decision = 'approved'::public.approval_decision then
    if new.reviewer_id is distinct from (select auth.uid()) or public.current_role() not in ('admin'::public.app_role, 'supervisor'::public.app_role) then
      raise exception 'Only the current supervisor may approve a session' using errcode = '42501';
    end if;
    select s.status into v_status from public.sessions as s where s.id = new.session_id;
    if v_status <> 'finished'::public.session_status then
      raise exception 'Only finished sessions may be approved' using errcode = '23514';
    end if;
    update public.sessions set approved_at = new.created_at, approved_by = new.reviewer_id where id = new.session_id;
  end if;
  return new;
end;
$$;
create trigger approvals_sync_session after insert on public.approvals
for each row execute function public.sync_session_approval();

create function private.append_result_audit(
  p_table_name text,
  p_row_id uuid,
  p_session_id uuid,
  p_old jsonb,
  p_new jsonb,
  p_reason text,
  p_actor uuid
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log(table_name, row_id, session_id, old, new, reason, actor)
  values (p_table_name, p_row_id, p_session_id, p_old, p_new, p_reason, p_actor)
$$;

create function public.audit_approved_result_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_row_id uuid;
  v_approved_at timestamptz;
  v_reason text;
  v_headers jsonb;
  v_actor uuid := (select auth.uid());
begin
  v_session_id := coalesce((to_jsonb(new) ->> 'session_id')::uuid, (to_jsonb(old) ->> 'session_id')::uuid);
  v_row_id := coalesce((to_jsonb(new) ->> 'id')::uuid, (to_jsonb(old) ->> 'id')::uuid);
  select s.approved_at into v_approved_at from public.sessions as s where s.id = v_session_id;
  if v_approved_at is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'Results cannot be deleted after session approval' using errcode = '42501';
  end if;

  v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  v_reason := coalesce(
    nullif(btrim(current_setting('app.audit_reason', true)), ''),
    nullif(btrim(v_headers ->> 'x-audit-reason'), '')
  );
  if v_reason is null then
    raise exception 'A reason is required to change approved results' using errcode = '23514';
  end if;
  if v_actor is null then
    raise exception 'A signed-in actor is required to change approved results' using errcode = '42501';
  end if;

  perform private.append_result_audit(
    tg_table_name, v_row_id, v_session_id,
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    to_jsonb(new), v_reason, v_actor
  );
  return new;
end;
$$;

create trigger audit_attendance after insert or update or delete on public.attendance for each row execute function public.audit_approved_result_change();
create trigger audit_submissions after insert or update or delete on public.submissions for each row execute function public.audit_approved_result_change();
create trigger audit_scores after insert or update or delete on public.scores for each row execute function public.audit_approved_result_change();
create trigger audit_individual_task after insert or update or delete on public.individual_task_completion for each row execute function public.audit_approved_result_change();
create trigger audit_observations after insert or update or delete on public.observations for each row execute function public.audit_approved_result_change();
create trigger audit_redirections after insert or update or delete on public.redirections for each row execute function public.audit_approved_result_change();
create trigger audit_qualitative_notes after insert or update or delete on public.qualitative_notes for each row execute function public.audit_approved_result_change();
create trigger audit_evidence after insert or update or delete on public.evidence for each row execute function public.audit_approved_result_change();

create function public.reject_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only' using errcode = '42501';
end;
$$;
create trigger audit_log_append_only before update or delete on public.audit_log
for each row execute function public.reject_audit_log_mutation();

-- RLS helper functions are deliberately scoped to the caller and use a pinned search_path.
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.guard_profile_role_change() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.create_default_observation_slots() from public, anon, authenticated;
revoke all on function public.validate_teacher_assignment() from public, anon, authenticated;
revoke all on function public.validate_session_student_link() from public, anon, authenticated;
revoke all on function public.validate_group_member_class() from public, anon, authenticated;
revoke all on function public.enforce_present_student_result() from public, anon, authenticated;
revoke all on function public.prevent_absent_after_result() from public, anon, authenticated;
revoke all on function public.protect_approved_session() from public, anon, authenticated;
revoke all on function public.sync_session_approval() from public, anon, authenticated;
revoke all on function public.audit_approved_result_change() from public, anon, authenticated;
revoke all on function public.reject_audit_log_mutation() from public, anon, authenticated;
revoke all on function private.append_result_audit(text, uuid, uuid, jsonb, jsonb, text, uuid) from public, anon, authenticated;
revoke all on function public.current_role() from public, anon;
revoke all on function public.is_assigned_to_class(uuid) from public, anon;
revoke all on function public.current_student_id() from public, anon;
revoke all on function public.is_assigned_to_session(uuid) from public, anon;
revoke all on function public.is_session_teacher(uuid) from public, anon;
revoke all on function public.is_session_participant(uuid) from public, anon;
revoke all on function public.is_current_student_activity(uuid) from public, anon;
revoke all on function public.join_session(text, text) from public, anon;
revoke all on function public.get_current_student_questions(uuid) from public, anon;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema private to service_role;
grant execute on function public.current_role() to authenticated;
grant execute on function public.is_assigned_to_class(uuid) to authenticated;
grant execute on function public.current_student_id() to authenticated;
grant execute on function public.is_assigned_to_session(uuid) to authenticated;
grant execute on function public.is_session_teacher(uuid) to authenticated;
grant execute on function public.is_session_participant(uuid) to authenticated;
grant execute on function public.is_current_student_activity(uuid) to authenticated;
grant execute on function public.join_session(text, text) to authenticated;
grant execute on function public.get_current_student_questions(uuid) to authenticated;
grant execute on function private.append_result_audit(text, uuid, uuid, jsonb, jsonb, text, uuid) to service_role;

-- RLS is the app-role boundary; SQL grants provide only the operations used by the app.
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on public.classes, public.students, public.class_assignments,
  public.sessions, public.session_templates, public.join_codes, public.session_participants,
  public.stations, public."groups", public.group_members, public.rotations, public.session_state,
  public.timer_events, public.activities, public.activity_files, public.assessments, public.questions,
  public.attendance, public.submissions, public.scores, public.individual_task_completion,
  public.observation_slots, public.observations, public.redirections, public.qualitative_notes,
  public.evidence, public.targets, public.approvals, public.audit_log
to authenticated;
grant select, update on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, locale, role) on public.profiles to authenticated;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_assignments enable row level security;
alter table public.students enable row level security;
alter table public.sessions enable row level security;
alter table public.session_templates enable row level security;
alter table public.join_codes enable row level security;
alter table public.session_participants enable row level security;
alter table public.stations enable row level security;
alter table public."groups" enable row level security;
alter table public.group_members enable row level security;
alter table public.rotations enable row level security;
alter table public.session_state enable row level security;
alter table public.timer_events enable row level security;
alter table public.activities enable row level security;
alter table public.activity_files enable row level security;
alter table public.assessments enable row level security;
alter table public.questions enable row level security;
alter table public.attendance enable row level security;
alter table public.submissions enable row level security;
alter table public.scores enable row level security;
alter table public.individual_task_completion enable row level security;
alter table public.observation_slots enable row level security;
alter table public.observations enable row level security;
alter table public.redirections enable row level security;
alter table public.qualitative_notes enable row level security;
alter table public.evidence enable row level security;
alter table public.targets enable row level security;
alter table public.approvals enable row level security;
alter table public.audit_log enable row level security;

create policy profiles_admin_all on public.profiles for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy profiles_self_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_self_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy classes_admin_all on public.classes for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy classes_assigned_read on public.classes for select to authenticated using ((select public.is_assigned_to_class(id)));

create policy assignments_admin_all on public.class_assignments for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy assignments_self_read on public.class_assignments for select to authenticated using (profile_id = (select auth.uid()));
create policy assignments_assigned_read on public.class_assignments for select to authenticated using ((select public.is_assigned_to_class(class_id)));

create policy students_admin_all on public.students for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy students_staff_read on public.students for select to authenticated using ((select public.is_assigned_to_class(class_id)));
create policy students_self_read on public.students for select to authenticated using (id = (select public.current_student_id()));

create policy sessions_admin_all on public.sessions for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy sessions_assigned_read on public.sessions for select to authenticated using ((select public.is_assigned_to_class(class_id)));
create policy sessions_teacher_insert on public.sessions for insert to authenticated with check (
  teacher_id = (select auth.uid()) and (select public.current_role()) = 'teacher'::public.app_role
  and (select public.is_assigned_to_class(class_id))
);
create policy sessions_teacher_update on public.sessions for update to authenticated using (
  teacher_id = (select auth.uid()) and (select public.current_role()) = 'teacher'::public.app_role
  and (select public.is_assigned_to_class(class_id)) and approved_at is null
) with check (
  teacher_id = (select auth.uid()) and (select public.current_role()) = 'teacher'::public.app_role
  and (select public.is_assigned_to_class(class_id)) and approved_at is null
);
create policy sessions_student_read on public.sessions for select to authenticated using ((select public.is_session_participant(id)));

create policy templates_admin_all on public.session_templates for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy templates_creator_all on public.session_templates for all to authenticated using (created_by = (select auth.uid()) and (select public.current_role()) = 'teacher'::public.app_role) with check (created_by = (select auth.uid()) and (select public.current_role()) = 'teacher'::public.app_role and (class_id is null or (select public.is_assigned_to_class(class_id))));
create policy templates_assigned_read on public.session_templates for select to authenticated using (class_id is not null and (select public.is_assigned_to_class(class_id)));

create policy join_codes_admin_all on public.join_codes for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy join_codes_teacher_all on public.join_codes for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)));

create policy participants_admin_all on public.session_participants for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy participants_staff_read on public.session_participants for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy participants_teacher_all on public.session_participants for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)));
create policy participants_self_read on public.session_participants for select to authenticated using (auth_user_id = (select auth.uid()) or student_id = (select public.current_student_id()));

create policy stations_auth_read on public.stations for select to authenticated using (true);
create policy stations_admin_all on public.stations for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);

create policy groups_admin_all on public."groups" for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy groups_assigned_read on public."groups" for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy groups_teacher_all on public."groups" for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)));

create policy group_members_admin_all on public.group_members for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy group_members_assigned_read on public.group_members for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy group_members_teacher_all on public.group_members for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)));
create policy group_members_self_read on public.group_members for select to authenticated using (student_id = (select public.current_student_id()));

create policy rotations_admin_all on public.rotations for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy rotations_assigned_read on public.rotations for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy rotations_teacher_all on public.rotations for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)));

create policy state_admin_all on public.session_state for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy state_staff_read on public.session_state for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy state_teacher_all on public.session_state for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)));
create policy state_student_read on public.session_state for select to authenticated using ((select public.is_session_participant(session_id)));

create policy timer_events_admin_all on public.timer_events for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy timer_events_staff_read on public.timer_events for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy timer_events_teacher_insert on public.timer_events for insert to authenticated with check ((select public.is_session_teacher(session_id)) and actor = (select auth.uid()));

create policy activities_admin_all on public.activities for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy activities_assigned_read on public.activities for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy activities_teacher_all on public.activities for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)) and created_by = (select auth.uid()));
create policy activities_student_current_read on public.activities for select to authenticated using ((select public.is_current_student_activity(id)));

create policy activity_files_admin_all on public.activity_files for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy activity_files_assigned_read on public.activity_files for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy activity_files_teacher_all on public.activity_files for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)) and uploaded_by = (select auth.uid()));
create policy activity_files_student_current_read on public.activity_files for select to authenticated using ((select public.is_current_student_activity(activity_id)));

create policy assessments_admin_all on public.assessments for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy assessments_assigned_read on public.assessments for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy assessments_teacher_all on public.assessments for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)) and created_by = (select auth.uid()));
create policy assessments_student_read on public.assessments for select to authenticated using ((select public.is_session_participant(session_id)));

create policy questions_admin_all on public.questions for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy questions_teacher_assessment_all on public.questions for all to authenticated using (
  (activity_id is not null and exists (select 1 from public.activities as a where a.id = activity_id and public.is_session_teacher(a.session_id)))
  or (assessment_id is not null and exists (select 1 from public.assessments as a where a.id = assessment_id and public.is_session_teacher(a.session_id)))
) with check (
  (activity_id is not null and exists (select 1 from public.activities as a where a.id = activity_id and public.is_session_teacher(a.session_id)))
  or (assessment_id is not null and exists (select 1 from public.assessments as a where a.id = assessment_id and public.is_session_teacher(a.session_id)))
);

create policy attendance_admin_all on public.attendance for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy attendance_assigned_read on public.attendance for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy attendance_teacher_all on public.attendance for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)) and recorded_by = (select auth.uid()));
create policy attendance_self_read on public.attendance for select to authenticated using (student_id = (select public.current_student_id()));

create policy submissions_admin_all on public.submissions for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy submissions_assigned_read on public.submissions for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy submissions_teacher_update on public.submissions for update to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)));
create policy submissions_teacher_insert on public.submissions for insert to authenticated with check ((select public.is_session_teacher(session_id)));
create policy submissions_student_self_read on public.submissions for select to authenticated using (student_id = (select public.current_student_id()) and (select public.is_session_participant(session_id)));
create policy submissions_student_insert on public.submissions for insert to authenticated with check (
  student_id = (select public.current_student_id()) and source = 'online'::public.submission_source
  and (select public.is_session_participant(session_id))
  and exists (select 1 from public.assessments as a where a.id = assessment_id and a.session_id = session_id and not a.is_closed)
);

create policy scores_admin_all on public.scores for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy scores_assigned_read on public.scores for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy scores_teacher_all on public.scores for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)) and graded_by = (select auth.uid()));
create policy scores_student_closed_read on public.scores for select to authenticated using (
  student_id = (select public.current_student_id()) and exists (select 1 from public.assessments as a where a.id = assessment_id and a.is_closed)
);

create policy task_completion_admin_all on public.individual_task_completion for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy task_completion_assigned_read on public.individual_task_completion for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy task_completion_teacher_all on public.individual_task_completion for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)) and recorded_by = (select auth.uid()));

create policy slots_admin_all on public.observation_slots for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy slots_assigned_read on public.observation_slots for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy slots_teacher_all on public.observation_slots for all to authenticated using ((select public.is_session_teacher(session_id))) with check ((select public.is_session_teacher(session_id)));

create policy observations_admin_all on public.observations for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy observations_assigned_read on public.observations for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy observations_recorder_all on public.observations for all to authenticated using (
  (select public.current_role()) in ('observer'::public.app_role, 'teacher'::public.app_role)
  and (select public.is_assigned_to_session(session_id))
) with check (
  (select public.current_role()) in ('observer'::public.app_role, 'teacher'::public.app_role)
  and (select public.is_assigned_to_session(session_id)) and observer_id = (select auth.uid())
);

create policy redirections_admin_all on public.redirections for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy redirections_assigned_read on public.redirections for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy redirections_recorder_all on public.redirections for all to authenticated using (
  (select public.current_role()) in ('observer'::public.app_role, 'teacher'::public.app_role)
  and (select public.is_assigned_to_session(session_id))
) with check (
  (select public.current_role()) in ('observer'::public.app_role, 'teacher'::public.app_role)
  and (select public.is_assigned_to_session(session_id)) and observer_id = (select auth.uid())
);

create policy notes_admin_all on public.qualitative_notes for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy notes_assigned_read on public.qualitative_notes for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy notes_recorder_all on public.qualitative_notes for all to authenticated using (
  (select public.current_role()) in ('observer'::public.app_role, 'teacher'::public.app_role)
  and (select public.is_assigned_to_session(session_id))
) with check (
  (select public.current_role()) in ('observer'::public.app_role, 'teacher'::public.app_role)
  and (select public.is_assigned_to_session(session_id)) and author_id = (select auth.uid())
);

create policy evidence_admin_all on public.evidence for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy evidence_assigned_read on public.evidence for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy evidence_recorder_all on public.evidence for all to authenticated using (
  (select public.current_role()) in ('observer'::public.app_role, 'teacher'::public.app_role)
  and (select public.is_assigned_to_session(session_id))
) with check (
  (select public.current_role()) in ('observer'::public.app_role, 'teacher'::public.app_role)
  and (select public.is_assigned_to_session(session_id)) and author_id = (select auth.uid())
);

create policy targets_admin_all on public.targets for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy targets_staff_read on public.targets for select to authenticated using ((select public.current_role()) in ('teacher'::public.app_role, 'observer'::public.app_role, 'supervisor'::public.app_role));
create policy targets_supervisor_update on public.targets for update to authenticated using ((select public.current_role()) = 'supervisor'::public.app_role) with check ((select public.current_role()) = 'supervisor'::public.app_role and approved_by = (select auth.uid()));
create policy targets_supervisor_insert on public.targets for insert to authenticated with check ((select public.current_role()) = 'supervisor'::public.app_role and approved_by = (select auth.uid()));

create policy approvals_admin_all on public.approvals for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy approvals_assigned_read on public.approvals for select to authenticated using ((select public.is_assigned_to_session(session_id)));
create policy approvals_supervisor_insert on public.approvals for insert to authenticated with check (
  (select public.current_role()) = 'supervisor'::public.app_role
  and reviewer_id = (select auth.uid()) and (select public.is_assigned_to_session(session_id))
);

create policy audit_admin_all on public.audit_log for all to authenticated using ((select public.current_role()) = 'admin'::public.app_role) with check ((select public.current_role()) = 'admin'::public.app_role);
create policy audit_assigned_read on public.audit_log for select to authenticated using (session_id is not null and (select public.is_assigned_to_session(session_id)));

create view public.v_kpi_completion with (security_invoker = true) as
select s.id as session_id,
       count(a.id) filter (where a.status = 'present'::public.attendance_status and c.completed)::numeric as numerator,
       count(a.id) filter (where a.status = 'present'::public.attendance_status)::numeric as denominator,
       round(100.0 * count(a.id) filter (where a.status = 'present'::public.attendance_status and c.completed)
         / nullif(count(a.id) filter (where a.status = 'present'::public.attendance_status), 0), 2) as value
from public.sessions as s
left join public.attendance as a on a.session_id = s.id
left join public.individual_task_completion as c on c.session_id = a.session_id and c.student_id = a.student_id
where (select public.current_role()) in ('admin'::public.app_role, 'teacher'::public.app_role, 'observer'::public.app_role, 'supervisor'::public.app_role)
group by s.id;

create view public.v_kpi_test_average with (security_invoker = true) as
select a.session_id,
       a.id as assessment_id,
       coalesce(sum(sc.score), 0)::numeric as numerator,
       count(sc.id)::numeric as denominator,
       round(sum(sc.score) / nullif(count(sc.id), 0), 2) as value
from public.assessments as a
left join public.scores as sc on sc.assessment_id = a.id
where a.kind in ('pre'::public.assessment_kind, 'post'::public.assessment_kind, 'practice'::public.assessment_kind)
  and (select public.current_role()) in ('admin'::public.app_role, 'teacher'::public.app_role, 'observer'::public.app_role, 'supervisor'::public.app_role)
group by a.session_id, a.id;

create view public.v_kpi_on_task with (security_invoker = true) as
select s.id as session_id,
       count(o.id) filter (where o.value = 'on_task'::public.observation_value)::numeric as numerator,
       count(o.id) filter (where o.value in ('on_task'::public.observation_value, 'off_task'::public.observation_value))::numeric as denominator,
       round(100.0 * count(o.id) filter (where o.value = 'on_task'::public.observation_value)
         / nullif(count(o.id) filter (where o.value in ('on_task'::public.observation_value, 'off_task'::public.observation_value)), 0), 2) as value
from public.sessions as s
left join public.attendance as present on present.session_id = s.id and present.status = 'present'::public.attendance_status
left join public.observations as o on o.session_id = present.session_id and o.student_id = present.student_id
where (select public.current_role()) in ('admin'::public.app_role, 'teacher'::public.app_role, 'observer'::public.app_role, 'supervisor'::public.app_role)
group by s.id;

create view public.v_kpi_redirections with (security_invoker = true) as
select s.id as session_id,
       coalesce(r.numerator, 0)::numeric as numerator,
       coalesce(p.denominator, 0)::numeric as denominator,
       case when coalesce(p.denominator, 0) = 0 then null::numeric else coalesce(r.numerator, 0)::numeric end as value
from public.sessions as s
left join lateral (
  select count(*) as numerator from public.redirections as r
  where r.session_id = s.id and not r.is_group and r.in_window and r.excluded_type is null
) as r on true
left join lateral (
  select count(*) as denominator from public.attendance as a
  where a.session_id = s.id and a.status = 'present'::public.attendance_status
) as p on true
where (select public.current_role()) in ('admin'::public.app_role, 'teacher'::public.app_role, 'observer'::public.app_role, 'supervisor'::public.app_role)
;

grant select on public.v_kpi_completion, public.v_kpi_test_average, public.v_kpi_on_task, public.v_kpi_redirections to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('activity-files', 'activity-files', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('evidence', 'evidence', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy activity_files_objects_read on storage.objects for select to authenticated using (
  bucket_id = 'activity-files' and exists (
    select 1 from public.activity_files as f
    where f.bucket_id = storage.objects.bucket_id and f.storage_path = storage.objects.name
  )
);
create policy activity_files_objects_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'activity-files' and exists (
    select 1 from public.activity_files as f
    where f.bucket_id = storage.objects.bucket_id and f.storage_path = storage.objects.name
      and public.is_session_teacher(f.session_id)
  )
);
create policy evidence_objects_read on storage.objects for select to authenticated using (
  bucket_id = 'evidence' and exists (
    select 1 from public.evidence as e
    where e.bucket_id = storage.objects.bucket_id and e.storage_path = storage.objects.name
  )
);
create policy evidence_objects_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'evidence' and exists (
    select 1 from public.evidence as e
    where e.bucket_id = storage.objects.bucket_id and e.storage_path = storage.objects.name
      and e.author_id = (select auth.uid())
  )
);

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'session_state') then
    alter publication supabase_realtime add table public.session_state;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rotations') then
    alter publication supabase_realtime add table public.rotations;
  end if;
end;
$$;

-- Avoid allowing app roles to change authorization claims through the profiles table.
revoke insert, delete on public.profiles from authenticated;
revoke update (id, student_id, created_at, updated_at) on public.profiles from authenticated;

