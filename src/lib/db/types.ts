// Generated from the hosted project (zuuakjgjmtagrcfdtzmk) with the Supabase `generate_typescript_types`
// tool after migrations 0001-0004. Regenerate after schema changes. Helper types are trimmed.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      activity: {
        Row: { actor: string | null; at: string; id: string; kind: string; payload: NonNullable<Json>; trip_id: string }
        Insert: { actor?: string | null; at?: string; id?: string; kind: string; payload?: NonNullable<Json>; trip_id: string }
        Update: { actor?: string | null; at?: string; id?: string; kind?: string; payload?: NonNullable<Json>; trip_id?: string }
        Relationships: []
      }
      expense_shares: {
        Row: { amount_minor: number; expense_id: string; member_id: string }
        Insert: { amount_minor: number; expense_id: string; member_id: string }
        Update: { amount_minor?: number; expense_id?: string; member_id?: string }
        Relationships: []
      }
      expenses: {
        Row: {
          amount_minor: number
          category: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          is_fixed: boolean
          paid_by: string
          spent_on: string
          split_type: string
          title: string
          trip_id: string
          updated_at: string
          version: number
        }
        Insert: {
          amount_minor: number
          category: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          is_fixed?: boolean
          paid_by: string
          spent_on: string
          split_type: string
          title: string
          trip_id: string
          updated_at?: string
          version?: number
        }
        Update: Partial<Database["public"]["Tables"]["expenses"]["Insert"]>
        Relationships: []
      }
      members: {
        Row: {
          color: string
          display_name: string
          id: string
          joined_at: string
          left_at: string | null
          role: string
          trip_id: string
          upi_vpa: string | null
          user_id: string | null
        }
        Insert: {
          color?: string
          display_name: string
          id?: string
          joined_at?: string
          left_at?: string | null
          role?: string
          trip_id: string
          upi_vpa?: string | null
          user_id?: string | null
        }
        Update: Partial<Database["public"]["Tables"]["members"]["Insert"]>
        Relationships: []
      }
      settlements_paid: {
        Row: { amount_minor: number; from_member: string; id: string; paid_at: string; recorded_by: string | null; to_member: string; trip_id: string }
        Insert: { amount_minor: number; from_member: string; id?: string; paid_at?: string; recorded_by?: string | null; to_member: string; trip_id: string }
        Update: Partial<Database["public"]["Tables"]["settlements_paid"]["Insert"]>
        Relationships: []
      }
      stops: {
        Row: {
          arrive_at: string | null
          depart_at: string | null
          id: string
          lat: number | null
          lng: number | null
          mode_from_prev: string | null
          name: string
          notes: string | null
          position: number
          suggestions: Json | null
          suggestions_at: string | null
          trip_id: string
          updated_at: string
          version: number
        }
        Insert: {
          arrive_at?: string | null
          depart_at?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          mode_from_prev?: string | null
          name: string
          notes?: string | null
          position: number
          suggestions?: Json | null
          suggestions_at?: string | null
          trip_id: string
          updated_at?: string
          version?: number
        }
        Update: Partial<Database["public"]["Tables"]["stops"]["Insert"]>
        Relationships: []
      }
      trips: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string | null
          currency: string
          destination: string
          end_date: string
          id: string
          join_code: string
          name: string
          origin: string
          start_date: string
          status: string
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          destination: string
          end_date: string
          id?: string
          join_code: string
          name: string
          origin: string
          start_date: string
          status?: string
        }
        Update: Partial<Database["public"]["Tables"]["trips"]["Insert"]>
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      add_guest_member: { Args: { p_joined_at: string; p_name: string; p_trip: string }; Returns: string }
      close_trip: { Args: { p_trip: string }; Returns: undefined }
      create_trip: {
        Args: {
          p_currency: string
          p_destination: string
          p_display_name: string
          p_end: string
          p_name: string
          p_origin: string
          p_start: string
        }
        Returns: string
      }
      delete_expense: { Args: { p_id: string; p_version: number }; Returns: undefined }
      delete_stop: { Args: { p_id: string }; Returns: undefined }
      join_trip: { Args: { p_code: string; p_display_name: string }; Returns: string }
      record_payment: { Args: { p_amount: number; p_from: string; p_to: string; p_trip: string }; Returns: string }
      renormalise_stops: { Args: { p_trip: string }; Returns: undefined }
      reopen_trip: { Args: { p_trip: string }; Returns: undefined }
      save_stop_suggestions: { Args: { p_data: Json; p_stop: string }; Returns: undefined }
      undo_payment: { Args: { p_payment: string }; Returns: undefined }
      save_expense: {
        Args: {
          p_amount: number
          p_category: string
          p_id: string
          p_is_fixed: boolean
          p_paid_by: string
          p_shares: Json
          p_spent_on: string
          p_split_type: string
          p_title: string
          p_trip: string
          p_version: number
        }
        Returns: string
      }
      set_member_left: { Args: { p_left_at: string; p_member: string }; Returns: undefined }
      set_member_role: { Args: { p_member: string; p_role: string }; Returns: undefined }
      upsert_stop: {
        Args: {
          p_arrive: string
          p_depart: string
          p_id: string
          p_lat: number
          p_lng: number
          p_mode: string
          p_name: string
          p_notes: string
          p_position: number
          p_trip: string
          p_version: number
        }
        Returns: Database["public"]["Tables"]["stops"]["Row"]
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"]
