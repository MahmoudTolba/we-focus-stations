// Generated from the local Supabase schema shape. Regenerate with `npm run db:types`.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row extends Record<string, unknown>> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};
type Id = { id: string };
type Timestamps = { created_at: string; updated_at?: string };

type Rows = {
  profiles: Id & Timestamps & { role: Database['public']['Enums']['app_role']; full_name: string; locale: string; student_id: string | null };
  classes: Id & { name: string; academic_year: string | null; created_at: string };
  class_assignments: { profile_id: string; class_id: string; role: Database['public']['Enums']['app_role']; assigned_by: string | null; created_at: string };
  students: Id & { class_id: string; code: string; display_name: string; created_at: string };
  sessions: Id & Timestamps & { class_id: string; teacher_id: string; lesson_title: string; session_date: string; start_time: string; end_time: string; measurement_type: Database['public']['Enums']['measurement_type']; mode: Database['public']['Enums']['session_mode']; status: Database['public']['Enums']['session_status']; approved_at: string | null; approved_by: string | null };
  session_templates: Id & Timestamps & { class_id: string | null; created_by: string; name: string; lesson_title: string; configuration: Json };
  join_codes: Id & { session_id: string; code: string; expires_at: string; created_by: string; created_at: string };
  session_participants: Id & { session_id: string; student_id: string; auth_user_id: string | null; joined_at: string | null; created_at: string };
  stations: { code: Database['public']['Enums']['station_code']; display_order: number; created_at: string };
  groups: Id & { session_id: string; name: string; display_order: number; created_at: string };
  group_members: { session_id: string; group_id: string; student_id: string; assigned_at: string };
  rotations: Id & { session_id: string; group_id: string; round: number; station: Database['public']['Enums']['station_code']; created_at: string };
  assessments: Id & { session_id: string; kind: Database['public']['Enums']['assessment_kind']; total_points: number; is_closed: boolean; version: number; created_by: string; created_at: string };
  session_state: { session_id: string; phase: Database['public']['Enums']['session_phase']; round: number | null; active_assessment_id: string | null; phase_started_at: string | null; paused_at: string | null; paused_ms_total: number; phase_durations: Json; updated_by: string; updated_at: string };
  timer_events: Id & { session_id: string; action: string; payload: Json; actor: string; created_at: string };
  activities: Id & Timestamps & { session_id: string; station: Database['public']['Enums']['station_code']; title: string; instructions: string; duration_min: number; external_url: string | null; kahoot_url: string | null; created_by: string };
  activity_files: Id & { session_id: string; activity_id: string; bucket_id: string; storage_path: string; content_type: string; uploaded_by: string; created_at: string };
  questions: Id & { activity_id: string | null; assessment_id: string | null; type: Database['public']['Enums']['question_type']; body: string; options: Json | null; correct_answer: Json | null; feedback: string | null; points: number; display_order: number; created_at: string };
  attendance: Id & Timestamps & { session_id: string; student_id: string; status: Database['public']['Enums']['attendance_status']; recorded_by: string };
  submissions: Id & Timestamps & { session_id: string; assessment_id: string; student_id: string; answers: Json; client_request_id: string; source: Database['public']['Enums']['submission_source']; submitted_at: string; status: Database['public']['Enums']['submission_status'] };
  scores: Id & Timestamps & { session_id: string; assessment_id: string; student_id: string; score: number; source: Database['public']['Enums']['submission_source']; graded_by: string };
  individual_task_completion: Id & Timestamps & { session_id: string; student_id: string; completed: boolean; on_time: boolean; recorded_by: string };
  observation_slots: Id & { session_id: string; slot_time: string; created_at: string };
  observations: Id & Timestamps & { session_id: string; slot_id: string; student_id: string; value: Database['public']['Enums']['observation_value']; observer_id: string };
  redirections: Id & { session_id: string; at_time: string; student_id: string | null; is_group: boolean; station: Database['public']['Enums']['station_code'] | null; reason: string; observer_id: string; excluded_type: Database['public']['Enums']['redirection_excluded_type'] | null; in_window: boolean; created_at: string };
  qualitative_notes: Id & Timestamps & { session_id: string; student_id: string | null; axis: Database['public']['Enums']['qualitative_axis']; station: Database['public']['Enums']['station_code'] | null; observed: string; interpretation: string; author_id: string };
  evidence: Id & { session_id: string; student_id: string | null; bucket_id: string; storage_path: string; kind: Database['public']['Enums']['evidence_kind']; no_improvement: boolean; suggested_changes: string | null; author_id: string; created_at: string };
  targets: Id & Timestamps & { kpi: Database['public']['Enums']['kpi_code']; value: number; is_reference: boolean; approved_by: string | null };
  approvals: Id & { session_id: string; decision: Database['public']['Enums']['approval_decision']; reviewer_id: string; note: string | null; created_at: string };
  audit_log: { id: number; table_name: string; row_id: string; session_id: string | null; old: Json | null; new: Json | null; reason: string; actor: string; created_at: string };
};

export type Database = {
  public: {
    Tables: { [K in keyof Rows]: Table<Rows[K]> };
    Views: {
      v_kpi_completion: { Row: { session_id: string; numerator: number; denominator: number; value: number | null }; Relationships: [] };
      v_kpi_test_average: { Row: { session_id: string; assessment_id: string; numerator: number; denominator: number; value: number | null }; Relationships: [] };
      v_kpi_on_task: { Row: { session_id: string; numerator: number; denominator: number; value: number | null }; Relationships: [] };
      v_kpi_redirections: { Row: { session_id: string; numerator: number; denominator: number; value: number }; Relationships: [] };
    };
    Functions: {
      current_role: { Args: Record<PropertyKey, never>; Returns: Database['public']['Enums']['app_role'] | null };
      current_student_id: { Args: Record<PropertyKey, never>; Returns: string | null };
      is_assigned_to_class: { Args: { p_class_id: string }; Returns: boolean };
      is_assigned_to_session: { Args: { p_session_id: string }; Returns: boolean };
      is_current_student_activity: { Args: { p_activity_id: string }; Returns: boolean };
      is_session_participant: { Args: { p_session_id: string }; Returns: boolean };
      is_session_teacher: { Args: { p_session_id: string }; Returns: boolean };
      join_session: { Args: { p_join_code: string; p_student_code: string }; Returns: Rows['session_participants'] };
      get_current_student_questions: { Args: { p_session_id: string }; Returns: { question_id: string; question_type: Database['public']['Enums']['question_type']; body: string; options: Json | null; correct_answer: Json | null; feedback: string | null; points: number }[] };
    };
    Enums: {
      app_role: 'admin' | 'teacher' | 'observer' | 'supervisor' | 'student';
      measurement_type: 'pre' | 'during' | 'post';
      session_mode: 'stations' | 'traditional';
      session_status: 'draft' | 'ready' | 'running' | 'finished';
      station_code: 'digital' | 'movement' | 'writing';
      session_phase: 'setup' | 'station' | 'transition' | 'exit' | 'assessment' | 'feedback' | 'finished';
      question_type: 'mcq' | 'true_false' | 'open';
      assessment_kind: 'practice' | 'pre' | 'post' | 'individual_task';
      attendance_status: 'present' | 'absent';
      submission_source: 'online' | 'paper' | 'kahoot_manual' | 'import';
      submission_status: 'submitted' | 'graded' | 'invalidated';
      observation_value: 'on_task' | 'off_task' | 'unavailable';
      redirection_excluded_type: 'content_explanation' | 'transition_signal';
      qualitative_axis: 'focus' | 'participation' | 'transition' | 'completion';
      evidence_kind: 'student_work' | 'exit_ticket' | 'observation_record';
      kpi_code: 'kpi1_completion' | 'kpi2_test_average' | 'kpi3_on_task' | 'kpi4_redirections';
      approval_decision: 'approved' | 'rejected';
    };
    CompositeTypes: Record<string, never>;
  };
};
