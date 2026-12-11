export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          created_at: string
          created_by: string
          duration_min: number
          external_url: string | null
          id: string
          instructions: string
          kahoot_url: string | null
          materials: string
          safety_rules: string
          session_id: string
          station: Database["public"]["Enums"]["station_code"]
          steps: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          duration_min: number
          external_url?: string | null
          id?: string
          instructions: string
          kahoot_url?: string | null
          materials?: string
          safety_rules?: string
          session_id: string
          station: Database["public"]["Enums"]["station_code"]
          steps?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          duration_min?: number
          external_url?: string | null
          id?: string
          instructions?: string
          kahoot_url?: string | null
          materials?: string
          safety_rules?: string
          session_id?: string
          station?: Database["public"]["Enums"]["station_code"]
          steps?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "activities_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "activities_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "activities_station_fkey"
            columns: ["station"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["code"]
          },
        ]
      }
      activity_files: {
        Row: {
          activity_id: string
          bucket_id: string
          content_type: string
          created_at: string
          id: string
          session_id: string
          storage_path: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          bucket_id?: string
          content_type: string
          created_at?: string
          id?: string
          session_id: string
          storage_path: string
          uploaded_by: string
        }
        Update: {
          activity_id?: string
          bucket_id?: string
          content_type?: string
          created_at?: string
          id?: string
          session_id?: string
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_files_session_id_activity_id_fkey"
            columns: ["session_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "activity_files_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_participation: {
        Row: {
          activity_id: string
          created_at: string
          id: string
          notes: string
          participated: boolean
          recorded_by: string
          session_id: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          id?: string
          notes?: string
          participated: boolean
          recorded_by: string
          session_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          id?: string
          notes?: string
          participated?: boolean
          recorded_by?: string
          session_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_participation_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_participation_session_id_activity_id_fkey"
            columns: ["session_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "activity_participation_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: false
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
        ]
      }
      activity_submissions: {
        Row: {
          activity_id: string
          answers: NonNullable<Json>
          auto_score: number
          client_request_id: string
          feedback: NonNullable<Json>
          id: string
          score: number | null
          session_id: string
          source: Database["public"]["Enums"]["submission_source"]
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          answers: NonNullable<Json>
          auto_score?: number
          client_request_id: string
          feedback?: NonNullable<Json>
          id?: string
          score?: number | null
          session_id: string
          source?: Database["public"]["Enums"]["submission_source"]
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at?: string
        }
        Update: {
          activity_id?: string
          answers?: NonNullable<Json>
          auto_score?: number
          client_request_id?: string
          feedback?: NonNullable<Json>
          id?: string
          score?: number | null
          session_id?: string
          source?: Database["public"]["Enums"]["submission_source"]
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_submissions_session_id_activity_id_fkey"
            columns: ["session_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "activity_submissions_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: false
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
        ]
      }
      approvals: {
        Row: {
          created_at: string
          decision: Database["public"]["Enums"]["approval_decision"]
          id: string
          note: string | null
          reviewer_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: Database["public"]["Enums"]["approval_decision"]
          id?: string
          note?: string | null
          reviewer_id: string
          session_id: string
        }
        Update: {
          created_at?: string
          decision?: Database["public"]["Enums"]["approval_decision"]
          id?: string
          note?: string | null
          reviewer_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approvals_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "approvals_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "approvals_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
        ]
      }
      assessments: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_closed: boolean
          kind: Database["public"]["Enums"]["assessment_kind"]
          session_id: string
          total_points: number
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_closed?: boolean
          kind: Database["public"]["Enums"]["assessment_kind"]
          session_id: string
          total_points?: number
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_closed?: boolean
          kind?: Database["public"]["Enums"]["assessment_kind"]
          session_id?: string
          total_points?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "assessments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "assessments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
        ]
      }
      attendance: {
        Row: {
          created_at: string
          id: string
          recorded_by: string
          session_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          recorded_by: string
          session_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          recorded_by?: string
          session_id?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          actor: string
          created_at: string
          id: number
          new: Json | null
          old: Json | null
          reason: string
          row_id: string
          session_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          id?: never
          new?: Json | null
          old?: Json | null
          reason: string
          row_id: string
          session_id?: string | null
          table_name: string
        }
        Update: {
          actor?: string
          created_at?: string
          id?: never
          new?: Json | null
          old?: Json | null
          reason?: string
          row_id?: string
          session_id?: string | null
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "audit_log_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "audit_log_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
        ]
      }
      class_assignments: {
        Row: {
          assigned_by: string | null
          class_id: string
          created_at: string
          profile_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          class_id: string
          created_at?: string
          profile_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          assigned_by?: string | null
          class_id?: string
          created_at?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "class_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_assignments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          academic_year: string | null
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string | null
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          academic_year?: string | null
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      evidence: {
        Row: {
          author_id: string
          bucket_id: string
          client_request_id: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["evidence_kind"]
          no_improvement: boolean
          session_id: string
          storage_path: string
          student_id: string | null
          suggested_changes: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          bucket_id?: string
          client_request_id?: string | null
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["evidence_kind"]
          no_improvement?: boolean
          session_id: string
          storage_path: string
          student_id?: string | null
          suggested_changes?: string | null
        }
        Update: {
          author_id?: string
          bucket_id?: string
          client_request_id?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["evidence_kind"]
          no_improvement?: boolean
          session_id?: string
          storage_path?: string
          student_id?: string | null
          suggested_changes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evidence_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evidence_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "evidence_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "evidence_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "evidence_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: false
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
        ]
      }
      group_members: {
        Row: {
          assigned_at: string
          group_id: string
          session_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          group_id: string
          session_id: string
          student_id: string
        }
        Update: {
          assigned_at?: string
          group_id?: string
          session_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_session_id_group_id_fkey"
            columns: ["session_id", "group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "group_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          created_at: string
          display_order: number
          id: string
          name: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order: number
          id?: string
          name: string
          session_id: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "groups_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "groups_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
        ]
      }
      individual_task_completion: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          on_time: boolean
          recorded_by: string
          session_id: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          on_time?: boolean
          recorded_by: string
          session_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          on_time?: boolean
          recorded_by?: string
          session_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "individual_task_completion_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "individual_task_completion_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: true
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
        ]
      }
      individual_tasks: {
        Row: {
          created_by: string
          instructions: string
          required_parts: string
          session_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_by: string
          instructions: string
          required_parts?: string
          session_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_by?: string
          instructions?: string
          required_parts?: string
          session_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "individual_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "individual_tasks_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "individual_tasks_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "individual_tasks_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "individual_tasks_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
        ]
      }
      join_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          session_id: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "join_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "join_codes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "join_codes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "join_codes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "join_codes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
        ]
      }
      observation_slots: {
        Row: {
          created_at: string
          id: string
          session_id: string
          slot_time: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          session_id: string
          slot_time: string
        }
        Update: {
          created_at?: string
          id?: string
          session_id?: string
          slot_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "observation_slots_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "observation_slots_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "observation_slots_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "observation_slots_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
        ]
      }
      observations: {
        Row: {
          created_at: string
          id: string
          observer_id: string
          session_id: string
          slot_id: string
          source: Database["public"]["Enums"]["submission_source"]
          student_id: string
          updated_at: string
          value: Database["public"]["Enums"]["observation_value"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          observer_id: string
          session_id: string
          slot_id: string
          source?: Database["public"]["Enums"]["submission_source"]
          student_id: string
          updated_at?: string
          value: Database["public"]["Enums"]["observation_value"]
        }
        Update: {
          created_at?: string
          id?: string
          observer_id?: string
          session_id?: string
          slot_id?: string
          source?: Database["public"]["Enums"]["submission_source"]
          student_id?: string
          updated_at?: string
          value?: Database["public"]["Enums"]["observation_value"]
        }
        Relationships: [
          {
            foreignKeyName: "observations_observer_id_fkey"
            columns: ["observer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "observations_session_id_slot_id_fkey"
            columns: ["session_id", "slot_id"]
            isOneToOne: false
            referencedRelation: "observation_slots"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "observations_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: false
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          locale: string
          role: Database["public"]["Enums"]["app_role"]
          student_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id: string
          locale?: string
          role?: Database["public"]["Enums"]["app_role"]
          student_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          locale?: string
          role?: Database["public"]["Enums"]["app_role"]
          student_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      qualitative_notes: {
        Row: {
          author_id: string
          axis: Database["public"]["Enums"]["qualitative_axis"]
          client_request_id: string | null
          created_at: string
          id: string
          interpretation: string
          observed: string
          session_id: string
          station: Database["public"]["Enums"]["station_code"] | null
          student_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          axis: Database["public"]["Enums"]["qualitative_axis"]
          client_request_id?: string | null
          created_at?: string
          id?: string
          interpretation: string
          observed: string
          session_id: string
          station?: Database["public"]["Enums"]["station_code"] | null
          student_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          axis?: Database["public"]["Enums"]["qualitative_axis"]
          client_request_id?: string | null
          created_at?: string
          id?: string
          interpretation?: string
          observed?: string
          session_id?: string
          station?: Database["public"]["Enums"]["station_code"] | null
          student_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "qualitative_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualitative_notes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualitative_notes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "qualitative_notes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "qualitative_notes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "qualitative_notes_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: false
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
          {
            foreignKeyName: "qualitative_notes_station_fkey"
            columns: ["station"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["code"]
          },
        ]
      }
      questions: {
        Row: {
          activity_id: string | null
          assessment_id: string | null
          body: string
          correct_answer: Json | null
          created_at: string
          display_order: number
          feedback: string | null
          id: string
          options: Json | null
          points: number
          type: Database["public"]["Enums"]["question_type"]
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          assessment_id?: string | null
          body: string
          correct_answer?: Json | null
          created_at?: string
          display_order?: number
          feedback?: string | null
          id?: string
          options?: Json | null
          points?: number
          type: Database["public"]["Enums"]["question_type"]
        }
        Update: {
          activity_id?: string | null
          assessment_id?: string | null
          body?: string
          correct_answer?: Json | null
          created_at?: string
          display_order?: number
          feedback?: string | null
          id?: string
          options?: Json | null
          points?: number
          type?: Database["public"]["Enums"]["question_type"]
        }
        Relationships: [
          {
            foreignKeyName: "questions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_test_average"
            referencedColumns: ["assessment_id"]
          },
        ]
      }
      redirections: {
        Row: {
          at_time: string
          client_request_id: string | null
          created_at: string
          excluded_type:
            | Database["public"]["Enums"]["redirection_excluded_type"]
            | null
          id: string
          in_window: boolean | null
          is_group: boolean
          observer_id: string
          reason: string
          session_id: string
          station: Database["public"]["Enums"]["station_code"] | null
          student_id: string | null
        }
        ComputedFields: never
        Insert: {
          at_time: string
          client_request_id?: string | null
          created_at?: string
          excluded_type?:
            | Database["public"]["Enums"]["redirection_excluded_type"]
            | null
          id?: string
          in_window?: never
          is_group?: boolean
          observer_id: string
          reason: string
          session_id: string
          station?: Database["public"]["Enums"]["station_code"] | null
          student_id?: string | null
        }
        Update: {
          at_time?: string
          client_request_id?: string | null
          created_at?: string
          excluded_type?:
            | Database["public"]["Enums"]["redirection_excluded_type"]
            | null
          id?: string
          in_window?: never
          is_group?: boolean
          observer_id?: string
          reason?: string
          session_id?: string
          station?: Database["public"]["Enums"]["station_code"] | null
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "redirections_observer_id_fkey"
            columns: ["observer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redirections_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redirections_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "redirections_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "redirections_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "redirections_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: false
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
          {
            foreignKeyName: "redirections_station_fkey"
            columns: ["station"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["code"]
          },
        ]
      }
      rotations: {
        Row: {
          created_at: string
          group_id: string
          id: string
          round: number
          session_id: string
          station: Database["public"]["Enums"]["station_code"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          round: number
          session_id: string
          station: Database["public"]["Enums"]["station_code"]
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          round?: number
          session_id?: string
          station?: Database["public"]["Enums"]["station_code"]
        }
        Relationships: [
          {
            foreignKeyName: "rotations_session_id_group_id_fkey"
            columns: ["session_id", "group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "rotations_station_fkey"
            columns: ["station"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["code"]
          },
        ]
      }
      scores: {
        Row: {
          assessment_id: string
          created_at: string
          graded_by: string | null
          id: string
          score: number
          session_id: string
          source: Database["public"]["Enums"]["submission_source"]
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          created_at?: string
          graded_by?: string | null
          id?: string
          score: number
          session_id: string
          source: Database["public"]["Enums"]["submission_source"]
          student_id: string
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          created_at?: string
          graded_by?: string | null
          id?: string
          score?: number
          session_id?: string
          source?: Database["public"]["Enums"]["submission_source"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scores_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scores_session_id_assessment_id_fkey"
            columns: ["session_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "scores_session_id_assessment_id_fkey"
            columns: ["session_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_test_average"
            referencedColumns: ["session_id", "assessment_id"]
          },
          {
            foreignKeyName: "scores_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: false
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
        ]
      }
      session_participants: {
        Row: {
          auth_user_id: string | null
          created_at: string
          id: string
          joined_at: string | null
          session_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          id?: string
          joined_at?: string | null
          session_id: string
          student_id: string
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          id?: string
          joined_at?: string | null
          session_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_participants_auth_user_id_fkey"
            columns: ["auth_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "session_participants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      session_state: {
        Row: {
          active_assessment_id: string | null
          paused_at: string | null
          paused_ms_total: number
          phase: Database["public"]["Enums"]["session_phase"]
          phase_durations: NonNullable<Json>
          phase_started_at: string | null
          round: number | null
          session_id: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          active_assessment_id?: string | null
          paused_at?: string | null
          paused_ms_total?: number
          phase?: Database["public"]["Enums"]["session_phase"]
          phase_durations?: NonNullable<Json>
          phase_started_at?: string | null
          round?: number | null
          session_id: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          active_assessment_id?: string | null
          paused_at?: string | null
          paused_ms_total?: number
          phase?: Database["public"]["Enums"]["session_phase"]
          phase_durations?: NonNullable<Json>
          phase_started_at?: string | null
          round?: number | null
          session_id?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_state_session_id_active_assessment_id_fkey"
            columns: ["session_id", "active_assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "session_state_session_id_active_assessment_id_fkey"
            columns: ["session_id", "active_assessment_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_test_average"
            referencedColumns: ["session_id", "assessment_id"]
          },
          {
            foreignKeyName: "session_state_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_state_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "session_state_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "session_state_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "session_state_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      session_templates: {
        Row: {
          class_id: string | null
          configuration: NonNullable<Json>
          created_at: string
          created_by: string
          id: string
          lesson_title: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          configuration?: NonNullable<Json>
          created_at?: string
          created_by: string
          id?: string
          lesson_title: string
          name: string
          updated_at?: string
        }
        Update: {
          class_id?: string | null
          configuration?: NonNullable<Json>
          created_at?: string
          created_by?: string
          id?: string
          lesson_title?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_templates_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          class_id: string
          created_at: string
          end_time: string
          id: string
          lesson_title: string
          measurement_type: Database["public"]["Enums"]["measurement_type"]
          mode: Database["public"]["Enums"]["session_mode"]
          session_date: string
          start_time: string
          status: Database["public"]["Enums"]["session_status"]
          teacher_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          class_id: string
          created_at?: string
          end_time: string
          id?: string
          lesson_title: string
          measurement_type: Database["public"]["Enums"]["measurement_type"]
          mode?: Database["public"]["Enums"]["session_mode"]
          session_date: string
          start_time: string
          status?: Database["public"]["Enums"]["session_status"]
          teacher_id: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          class_id?: string
          created_at?: string
          end_time?: string
          id?: string
          lesson_title?: string
          measurement_type?: Database["public"]["Enums"]["measurement_type"]
          mode?: Database["public"]["Enums"]["session_mode"]
          session_date?: string
          start_time?: string
          status?: Database["public"]["Enums"]["session_status"]
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stations: {
        Row: {
          code: Database["public"]["Enums"]["station_code"]
          created_at: string
          display_order: number
        }
        ComputedFields: never
        Insert: {
          code: Database["public"]["Enums"]["station_code"]
          created_at?: string
          display_order: number
        }
        Update: {
          code?: Database["public"]["Enums"]["station_code"]
          created_at?: string
          display_order?: number
        }
        Relationships: []
      }
      students: {
        Row: {
          class_id: string
          code: string
          created_at: string
          display_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          code: string
          created_at?: string
          display_name: string
          id?: string
        }
        Update: {
          class_id?: string
          code?: string
          created_at?: string
          display_name?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_grades: {
        Row: {
          assessment_id: string
          auto_score: number
          final_score: number | null
          graded_by: string | null
          session_id: string
          student_id: string
          submission_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          auto_score?: number
          final_score?: number | null
          graded_by?: string | null
          session_id: string
          student_id: string
          submission_id: string
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          auto_score?: number
          final_score?: number | null
          graded_by?: string | null
          session_id?: string
          student_id?: string
          submission_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_grades_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_grades_session_id_assessment_id_fkey"
            columns: ["session_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "submission_grades_session_id_assessment_id_fkey"
            columns: ["session_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_test_average"
            referencedColumns: ["session_id", "assessment_id"]
          },
          {
            foreignKeyName: "submission_grades_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: false
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
          {
            foreignKeyName: "submission_grades_session_id_submission_id_fkey"
            columns: ["session_id", "submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["session_id", "id"]
          },
        ]
      }
      submissions: {
        Row: {
          answers: NonNullable<Json>
          assessment_id: string
          client_request_id: string
          created_at: string
          id: string
          session_id: string
          source: Database["public"]["Enums"]["submission_source"]
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          assessment_id: string
          client_request_id: string
          created_at?: string
          id?: string
          session_id: string
          source: Database["public"]["Enums"]["submission_source"]
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          assessment_id?: string
          client_request_id?: string
          created_at?: string
          id?: string
          session_id?: string
          source?: Database["public"]["Enums"]["submission_source"]
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_session_id_assessment_id_fkey"
            columns: ["session_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["session_id", "id"]
          },
          {
            foreignKeyName: "submissions_session_id_assessment_id_fkey"
            columns: ["session_id", "assessment_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_test_average"
            referencedColumns: ["session_id", "assessment_id"]
          },
          {
            foreignKeyName: "submissions_session_id_student_id_fkey"
            columns: ["session_id", "student_id"]
            isOneToOne: false
            referencedRelation: "session_participants"
            referencedColumns: ["session_id", "student_id"]
          },
        ]
      }
      targets: {
        Row: {
          approved_by: string | null
          created_at: string
          id: string
          is_reference: boolean
          kpi: Database["public"]["Enums"]["kpi_code"]
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          id?: string
          is_reference?: boolean
          kpi: Database["public"]["Enums"]["kpi_code"]
          updated_at?: string
          value: number
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          id?: string
          is_reference?: boolean
          kpi?: Database["public"]["Enums"]["kpi_code"]
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "targets_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      timer_events: {
        Row: {
          action: string
          actor: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          session_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          session_id: string
        }
        Update: {
          action?: string
          actor?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timer_events_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timer_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timer_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "timer_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "timer_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
        ]
      }
    }
    Views: {
      v_kpi_completion: {
        Row: {
          denominator: number | null
          numerator: number | null
          session_id: string | null
          value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_kpi_on_task: {
        Row: {
          denominator: number | null
          numerator: number | null
          session_id: string | null
          value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_kpi_redirections: {
        Row: {
          denominator: number | null
          numerator: number | null
          session_id: string | null
          value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_kpi_test_average: {
        Row: {
          assessment_id: string | null
          denominator: number | null
          numerator: number | null
          session_id: string | null
          value: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "assessments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_completion"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "assessments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_on_task"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "assessments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_kpi_redirections"
            referencedColumns: ["session_id"]
          },
        ]
      }
    }
    Functions: {
      close_session_assessment: {
        Args: { p_assessment_id: string }
        Returns: undefined
      }
      consume_join_attempt: { Args: { p_ip_hash: string }; Returns: boolean }
      correct_approved_score: {
        Args: {
          p_assessment_id: string
          p_reason: string
          p_score: number
          p_student_id: string
        }
        Returns: Json
      }
      current_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      current_student_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_current_student_activity: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_current_student_questions: {
        Args: { p_session_id: string }
        Returns: {
          body: string
          correct_answer: Json
          feedback: string
          options: Json
          points: number
          question_id: string
          question_type: Database["public"]["Enums"]["question_type"]
        }[]
      }
      get_student_individual_task: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_teacher_activity_attempts: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_teacher_activity_participation: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_teacher_assessment_attempts: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_teacher_individual_task: {
        Args: { p_session_id: string }
        Returns: Json
      }
      grade_activity_submission: {
        Args: { p_score: number; p_submission_id: string }
        Returns: string
      }
      grade_assessment_submission: {
        Args: { p_score: number; p_submission_id: string }
        Returns: undefined
      }
      is_assigned_to_class: { Args: { p_class_id: string }; Returns: boolean }
      is_assigned_to_session: {
        Args: { p_session_id: string }
        Returns: boolean
      }
      is_current_student_activity: {
        Args: { p_activity_id: string }
        Returns: boolean
      }
      is_session_participant: {
        Args: { p_session_id: string }
        Returns: boolean
      }
      is_session_teacher: { Args: { p_session_id: string }; Returns: boolean }
      join_session: {
        Args: { p_join_code: string; p_student_code: string }
        Returns: {
          auth_user_id: string | null
          created_at: string
          id: string
          joined_at: string | null
          session_id: string
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "session_participants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_activity_participation: {
        Args: {
          p_activity_id: string
          p_notes: string
          p_participated: boolean
          p_student_id: string
        }
        Returns: undefined
      }
      record_kahoot_activity_result: {
        Args: {
          p_activity_id: string
          p_client_request_id: string
          p_score: number
          p_student_id: string
        }
        Returns: Json
      }
      record_paper_assessment_result: {
        Args: {
          p_assessment_id: string
          p_client_request_id: string
          p_score: number
          p_source?: Database["public"]["Enums"]["submission_source"]
          p_student_id: string
        }
        Returns: Json
      }
      replace_activity_questions: {
        Args: { p_activity_id: string; p_questions: Json }
        Returns: undefined
      }
      replace_assessment_questions: {
        Args: { p_assessment_id: string; p_questions: Json }
        Returns: undefined
      }
      save_activity_content: {
        Args: {
          p_duration_min: number
          p_external_url: string
          p_instructions: string
          p_kahoot_url: string
          p_materials: string
          p_safety_rules: string
          p_session_id: string
          p_station: Database["public"]["Enums"]["station_code"]
          p_steps: string
          p_title: string
        }
        Returns: string
      }
      save_individual_task: {
        Args: {
          p_instructions: string
          p_required_parts: string
          p_session_id: string
          p_title: string
        }
        Returns: undefined
      }
      set_session_groups: {
        Args: { p_groups: Json; p_session_id: string }
        Returns: undefined
      }
      submit_activity_answers: {
        Args: {
          p_activity_id: string
          p_answers: Json
          p_client_request_id: string
        }
        Returns: Json
      }
      submit_assessment_attempt: {
        Args: {
          p_answers: Json
          p_assessment_id: string
          p_client_request_id: string
        }
        Returns: Json
      }
      switch_session_student: {
        Args: {
          p_auth_user_id: string
          p_session_id: string
          p_student_code: string
        }
        Returns: {
          auth_user_id: string | null
          created_at: string
          id: string
          joined_at: string | null
          session_id: string
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "session_participants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      transition_session_timer: {
        Args: {
          p_action: string
          p_reason?: string
          p_session_id: string
          p_station_minutes?: number
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "teacher" | "observer" | "supervisor" | "student"
      approval_decision: "approved" | "rejected"
      assessment_kind: "practice" | "pre" | "post" | "individual_task"
      attendance_status: "present" | "absent"
      evidence_kind: "student_work" | "exit_ticket" | "observation_record"
      kpi_code:
        | "kpi1_completion"
        | "kpi2_test_average"
        | "kpi3_on_task"
        | "kpi4_redirections"
      measurement_type: "pre" | "during" | "post"
      observation_value: "on_task" | "off_task" | "unavailable"
      qualitative_axis: "focus" | "participation" | "transition" | "completion"
      question_type: "mcq" | "true_false" | "open"
      redirection_excluded_type: "content_explanation" | "transition_signal"
      session_mode: "stations" | "traditional"
      session_phase:
        | "setup"
        | "station"
        | "transition"
        | "exit"
        | "assessment"
        | "feedback"
        | "finished"
      session_status: "draft" | "ready" | "running" | "finished"
      station_code: "digital" | "movement" | "writing"
      submission_source: "online" | "paper" | "kahoot_manual" | "import"
      submission_status: "submitted" | "graded" | "invalidated"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "teacher", "observer", "supervisor", "student"],
      approval_decision: ["approved", "rejected"],
      assessment_kind: ["practice", "pre", "post", "individual_task"],
      attendance_status: ["present", "absent"],
      evidence_kind: ["student_work", "exit_ticket", "observation_record"],
      kpi_code: [
        "kpi1_completion",
        "kpi2_test_average",
        "kpi3_on_task",
        "kpi4_redirections",
      ],
      measurement_type: ["pre", "during", "post"],
      observation_value: ["on_task", "off_task", "unavailable"],
      qualitative_axis: ["focus", "participation", "transition", "completion"],
      question_type: ["mcq", "true_false", "open"],
      redirection_excluded_type: ["content_explanation", "transition_signal"],
      session_mode: ["stations", "traditional"],
      session_phase: [
        "setup",
        "station",
        "transition",
        "exit",
        "assessment",
        "feedback",
        "finished",
      ],
      session_status: ["draft", "ready", "running", "finished"],
      station_code: ["digital", "movement", "writing"],
      submission_source: ["online", "paper", "kahoot_manual", "import"],
      submission_status: ["submitted", "graded", "invalidated"],
    },
  },
} as const
