-- Task 7B: FR-20 alert log, FR-24 qualitative notes, FR-25 evidence.
-- Adds client_request_id idempotency columns (NFR-04), restricts writes to
-- assigned observers (teachers/supervisors read via existing assigned-read
-- policies), and tightens evidence storage reads to assigned staff/author.

alter table public.redirections add column if not exists client_request_id uuid;
alter table public.qualitative_notes add column if not exists client_request_id uuid;
alter table public.evidence add column if not exists client_request_id uuid;

create unique index if not exists redirections_client_request_id_unique
  on public.redirections (client_request_id) where client_request_id is not null;
create unique index if not exists qualitative_notes_client_request_id_unique
  on public.qualitative_notes (client_request_id) where client_request_id is not null;
create unique index if not exists evidence_client_request_id_unique
  on public.evidence (client_request_id) where client_request_id is not null;

grant select, insert, update on public.redirections to authenticated;
grant select, insert, update on public.qualitative_notes to authenticated;
grant select, insert, update on public.evidence to authenticated;

drop policy if exists redirections_recorder_all on public.redirections;
create policy redirections_observer_insert on public.redirections
  for insert to authenticated
  with check (
    (select public.current_role()) = 'observer'::public.app_role
    and (select public.is_assigned_to_session(session_id))
    and observer_id = (select auth.uid())
  );

drop policy if exists notes_recorder_all on public.qualitative_notes;
create policy notes_observer_insert on public.qualitative_notes
  for insert to authenticated
  with check (
    (select public.current_role()) = 'observer'::public.app_role
    and (select public.is_assigned_to_session(session_id))
    and author_id = (select auth.uid())
  );

drop policy if exists evidence_recorder_all on public.evidence;
create policy evidence_observer_insert on public.evidence
  for insert to authenticated
  with check (
    (select public.current_role()) = 'observer'::public.app_role
    and (select public.is_assigned_to_session(session_id))
    and author_id = (select auth.uid())
  );

drop policy if exists evidence_objects_read on storage.objects;
create policy evidence_objects_read on storage.objects
  for select to authenticated using (
    bucket_id = 'evidence' and exists (
      select 1 from public.evidence as e
      where e.bucket_id = storage.objects.bucket_id and e.storage_path = storage.objects.name
        and (e.author_id = (select auth.uid())
          or (select public.current_role()) = 'admin'::public.app_role
          or (select public.is_assigned_to_session(e.session_id)))
    )
  );
