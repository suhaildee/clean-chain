// Generated from the Supabase schema (supabase/migrations). Regenerate after schema changes.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Rel = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: '17.1' };
  public: {
    Tables: {
      challenge_members: {
        Row: {
          challenge_id: string;
          holds: Json;
          joined_at: string;
          joined_on: string;
          left_on: string | null;
          reminder_time: string;
          user_id: string;
        };
        Insert: {
          challenge_id: string;
          holds?: Json;
          joined_at?: string;
          joined_on: string;
          left_on?: string | null;
          reminder_time?: string;
          user_id: string;
        };
        Update: {
          challenge_id?: string;
          holds?: Json;
          joined_at?: string;
          joined_on?: string;
          left_on?: string | null;
          reminder_time?: string;
          user_id?: string;
        };
        Relationships: Rel[];
      };
      challenges: {
        Row: {
          created_at: string;
          custom_label: string | null;
          daily_cost: number | null;
          evening_message: string | null;
          habit_type: string;
          id: string;
          invite_code: string;
          length_days: number | null;
          owner_id: string;
          start_date: string;
        };
        Insert: {
          created_at?: string;
          custom_label?: string | null;
          daily_cost?: number | null;
          evening_message?: string | null;
          habit_type: string;
          id?: string;
          invite_code?: string;
          length_days?: number | null;
          owner_id: string;
          start_date: string;
        };
        Update: {
          custom_label?: string | null;
          daily_cost?: number | null;
          evening_message?: string | null;
          habit_type?: string;
          length_days?: number | null;
          start_date?: string;
        };
        Relationships: Rel[];
      };
      checkins: {
        Row: { challenge_id: string; created_at: string; date: string; id: string; status: string; user_id: string };
        Insert: { challenge_id: string; created_at?: string; date: string; id?: string; status: string; user_id: string };
        Update: { status?: string };
        Relationships: Rel[];
      };
      blocks: {
        Row: { blocked_id: string; blocker_id: string; created_at: string };
        Insert: { blocked_id: string; blocker_id: string };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
      nudges: {
        Row: { challenge_id: string; created_at: string; day: string; from_user_id: string; id: string; to_user_id: string };
        Insert: { challenge_id: string; from_user_id: string; to_user_id: string };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
      reports: {
        Row: {
          challenge_id: string | null;
          created_at: string;
          details: string | null;
          id: string;
          reason: string;
          reported_id: string | null;
          reporter_id: string;
        };
        Insert: { challenge_id?: string | null; details?: string | null; reason: string; reported_id?: string | null; reporter_id: string };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
      cheers: {
        Row: {
          challenge_id: string;
          created_at: string;
          from_user_id: string;
          id: string;
          kind: string;
          milestone: string | null;
          to_user_id: string;
        };
        Insert: { challenge_id: string; from_user_id: string; kind: string; milestone?: string | null; to_user_id: string };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
      freezes: {
        Row: { challenge_id: string; created_at: string; date: string; user_id: string };
        Insert: { challenge_id: string; date: string; user_id: string };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
      milestones: {
        Row: {
          challenge_id: string;
          created_at: string;
          id: string;
          kind: string;
          reached_on: string;
          user_id: string | null;
          value: number;
        };
        Insert: { challenge_id: string; kind: string; reached_on: string; user_id?: string | null; value: number };
        Update: Record<string, never>;
        Relationships: Rel[];
      };
      profiles: {
        Row: {
          allow_name_on_friend_cards: boolean;
          avatar_emoji: string;
          created_at: string;
          display_name: string;
          id: string;
          show_slips_to_group: boolean;
          timezone: string;
        };
        Insert: {
          allow_name_on_friend_cards?: boolean;
          avatar_emoji?: string;
          display_name?: string;
          id: string;
          show_slips_to_group?: boolean;
          timezone?: string;
        };
        Update: {
          allow_name_on_friend_cards?: boolean;
          avatar_emoji?: string;
          display_name?: string;
          show_slips_to_group?: boolean;
          timezone?: string;
        };
        Relationships: Rel[];
      };
      push_tokens: {
        Row: { token: string; updated_at: string; user_id: string };
        Insert: { token: string; updated_at?: string; user_id: string };
        Update: { updated_at?: string };
        Relationships: Rel[];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      my_referrals: {
        Args: Record<PropertyKey, never>;
        Returns: {
          friends_joined: number;
          friends_qualified: number;
          toward_next: number;
          months_this_year: number;
          pending_rewards: number;
          was_referred: boolean;
        }[];
      };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      group_checkins: { Args: { p_challenge: string }; Returns: { date: string; status: string; user_id: string }[] };
      import_solo_challenge: { Args: { p: Json }; Returns: string };
      join_challenge: { Args: { p_code: string; p_reminder?: string }; Returns: string };
      leave_challenge: { Args: { p_challenge: string }; Returns: undefined };
      remove_member: { Args: { p_challenge: string; p_user: string }; Returns: undefined };
      new_invite_code: { Args: Record<PropertyKey, never>; Returns: string };
      preview_invite: {
        Args: { p_code: string };
        Returns: {
          challenge_id: string;
          custom_label: string;
          habit_type: string;
          length_days: number;
          member_count: number;
          owner_name: string;
          start_date: string;
        }[];
      };
      set_on_hold: { Args: { p_challenge: string; p_on: boolean }; Returns: undefined };
      use_freeze: { Args: { p_challenge: string; p_date: string }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
