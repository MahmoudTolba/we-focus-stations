-- Task C (performance): indexes for columns used in session-scoped filters
-- and RLS joins. Existing coverage kept: students(class_id, code),
-- sessions(class_id, session_date), session_participants PK/auth index,
-- observations unique (slot_id, student_id), group_members (session_id,
-- group_id), scores unique (assessment_id, student_id) and
-- (session_id, student_id, id), the partial redirections window index.

create index if not exists activity_submissions_session_idx
  on public.activity_submissions (session_id, submitted_at desc);
create index if not exists activity_participation_session_idx
  on public.activity_participation (session_id);
create index if not exists qualitative_notes_session_idx
  on public.qualitative_notes (session_id, created_at desc);
create index if not exists evidence_session_idx
  on public.evidence (session_id, created_at desc);
create index if not exists timer_events_session_idx
  on public.timer_events (session_id, created_at desc);
create index if not exists redirections_session_time_idx
  on public.redirections (session_id, at_time);
create index if not exists submissions_assessment_student_idx
  on public.submissions (assessment_id, student_id);
create index if not exists assessments_session_kind_idx
  on public.assessments (session_id, kind, created_at desc);
