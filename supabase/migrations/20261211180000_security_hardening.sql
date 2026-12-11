-- Task 9A security hardening (AT-01):
-- 1) Students must submit test attempts only through the SECURITY DEFINER
--    RPC (submit_assessment_attempt), which grades server-side and enforces
--    attendance/window rules. The direct-insert policy let a student create
--    ungraded submission rows bypassing those checks; drop it. Teacher
--    inserts (paper results) keep their policy.
-- 2) activity-files storage reads: previously any authenticated user with a
--    matching activity_files row could mint a signed URL. Restrict to the
--    uploader, admins, assigned staff, the session teacher chain, or a
--    student for whom the activity is currently assigned (mirrors the
--    evidence policy tightened in the Task 7B migration).

drop policy if exists submissions_student_insert on public.submissions;

drop policy if exists activity_files_objects_read on storage.objects;
create policy activity_files_objects_read on storage.objects
  for select to authenticated using (
    bucket_id = 'activity-files' and exists (
      select 1 from public.activity_files as f
      where f.bucket_id = storage.objects.bucket_id and f.storage_path = storage.objects.name
        and (f.uploaded_by = (select auth.uid())
          or (select public.current_role()) = 'admin'::public.app_role
          or (select public.is_assigned_to_session(f.session_id))
          or (select public.is_current_student_activity(f.activity_id)))
    )
  );
