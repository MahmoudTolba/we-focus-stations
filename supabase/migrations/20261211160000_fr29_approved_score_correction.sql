-- Task 8B (FR-29): supervisor correction of an approved session's score.
-- The existing audit_scores trigger requires app.audit_reason and appends to
-- audit_log (old/new preserved, append-only). This RPC sets that GUC inside
-- the transaction so the trigger writes the audit row atomically with the
-- correction, and gates access to assigned supervisors (or admins).

create or replace function public.correct_approved_score(
  p_assessment_id uuid, p_student_id uuid, p_score numeric, p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
  v_approved_at timestamptz;
  v_actor uuid := (select auth.uid());
  v_score_id uuid;
  v_old_score numeric;
begin
  select a.session_id into v_session_id from public.assessments a where a.id = p_assessment_id;
  if v_session_id is null or v_actor is null then
    raise exception 'Assessment unavailable' using errcode = '42501';
  end if;
  if (select public.current_role()) = 'supervisor'::public.app_role then
    if not (select public.is_assigned_to_session(v_session_id)) then
      raise exception 'Only an assigned supervisor may correct approved results' using errcode = '42501';
    end if;
  elsif (select public.current_role()) <> 'admin'::public.app_role then
    raise exception 'Only an assigned supervisor may correct approved results' using errcode = '42501';
  end if;
  select s.approved_at into v_approved_at from public.sessions s where s.id = v_session_id;
  if v_approved_at is null then
    raise exception 'Session is not approved; use the normal entry flow' using errcode = '55000';
  end if;
  if p_reason is null or length(btrim(p_reason)) < 3 then
    raise exception 'A correction reason is required' using errcode = '22023';
  end if;
  if p_score is null or p_score not between 0 and 10 then
    raise exception 'Score must be between zero and ten' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.attendance at
    where at.session_id = v_session_id and at.student_id = p_student_id and at.status = 'present'
  ) then
    raise exception 'A score requires a present student' using errcode = '23514';
  end if;

  select sc.id, sc.score into v_score_id, v_old_score
  from public.scores sc
  where sc.assessment_id = p_assessment_id and sc.student_id = p_student_id;

  perform set_config('app.audit_reason', btrim(p_reason), true);

  insert into public.scores(session_id, assessment_id, student_id, score, source, graded_by)
  values (v_session_id, p_assessment_id, p_student_id, p_score, 'paper'::public.submission_source, v_actor)
  on conflict (assessment_id, student_id)
  do update set score = excluded.score, graded_by = excluded.graded_by, updated_at = now()
  returning id into v_score_id;

  return jsonb_build_object(
    'score_id', v_score_id,
    'session_id', v_session_id,
    'student_id', p_student_id,
    'old_score', v_old_score,
    'new_score', p_score,
    'reason', btrim(p_reason)
  );
end;
$$;

revoke all on function public.correct_approved_score(uuid, uuid, numeric, text) from public, anon;
grant execute on function public.correct_approved_score(uuid, uuid, numeric, text) to authenticated;
