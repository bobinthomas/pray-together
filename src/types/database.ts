export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type GroupType = 'rosary' | 'general'
export type GroupVisibility = 'public' | 'private'
export type LocationType = 'virtual' | 'physical'
export type MemberRole = 'member' | 'leader' | 'admin'
export type SessionStatus = 'scheduled' | 'live' | 'completed' | 'cancelled'
export type SessionMode = 'live' | 'async'

type TableDef<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export interface Database {
  public: {
    Tables: {
      profiles: TableDef<
        {
          id: string
          display_name: string
          parish: string | null
          timezone: string
          avatar_url: string | null
          phone: string | null
          onboarding_complete: boolean
          created_at: string
          updated_at: string
        },
        {
          id: string
          display_name: string
          parish?: string | null
          timezone?: string
          avatar_url?: string | null
          phone?: string | null
          onboarding_complete?: boolean
          created_at?: string
          updated_at?: string
        }
      >
      groups: TableDef<
        {
          id: string
          name: string
          description: string | null
          type: GroupType
          visibility: GroupVisibility
          location_type: LocationType
          location_details: string | null
          languages: string[]
          created_by: string
          created_at: string
          updated_at: string
        },
        {
          id?: string
          name: string
          description?: string | null
          type?: GroupType
          visibility?: GroupVisibility
          location_type?: LocationType
          location_details?: string | null
          languages?: string[]
          created_by: string
          created_at?: string
          updated_at?: string
        }
      >
      group_members: TableDef<
        {
          id: string
          group_id: string
          user_id: string
          role: MemberRole
          joined_at: string
        },
        {
          id?: string
          group_id: string
          user_id: string
          role?: MemberRole
          joined_at?: string
        }
      >
      schedules: TableDef<
        {
          id: string
          group_id: string
          title: string
          recurrence_rule: string | null
          start_at: string
          duration_minutes: number
          timezone: string
          google_event_id: string | null
          created_by: string
          created_at: string
        },
        {
          id?: string
          group_id: string
          title: string
          recurrence_rule?: string | null
          start_at: string
          duration_minutes?: number
          timezone: string
          google_event_id?: string | null
          created_by: string
          created_at?: string
        }
      >
      sessions: TableDef<
        {
          id: string
          group_id: string
          schedule_id: string | null
          title: string
          starts_at: string
          ends_at: string | null
          status: SessionStatus
          mode: SessionMode
          livekit_room_name: string | null
          leader_id: string | null
          guided_audio_url: string | null
          participant_count: number
          created_at: string
        },
        {
          id?: string
          group_id: string
          schedule_id?: string | null
          title: string
          starts_at: string
          ends_at?: string | null
          status?: SessionStatus
          mode?: SessionMode
          livekit_room_name?: string | null
          leader_id?: string | null
          guided_audio_url?: string | null
          participant_count?: number
          created_at?: string
        }
      >
      session_participants: TableDef<
        {
          id: string
          session_id: string
          user_id: string
          joined_at: string
          left_at: string | null
        },
        {
          id?: string
          session_id: string
          user_id: string
          joined_at?: string
          left_at?: string | null
        }
      >
      intentions: TableDef<
        {
          id: string
          group_id: string
          author_id: string | null
          content: string
          is_anonymous: boolean
          prayed_count: number
          is_hidden: boolean
          is_reported: boolean
          created_at: string
        },
        {
          id?: string
          group_id: string
          author_id?: string | null
          content: string
          is_anonymous?: boolean
          prayed_count?: number
          is_hidden?: boolean
          is_reported?: boolean
          created_at?: string
        }
      >
      invites: TableDef<
        {
          id: string
          token: string
          group_id: string
          expires_at: string | null
          created_by: string
          created_at: string
        },
        {
          id?: string
          token: string
          group_id: string
          expires_at?: string | null
          created_by: string
          created_at?: string
        }
      >
      notification_prefs: TableDef<
        {
          id: string
          user_id: string
          reminder_30: boolean
          reminder_10: boolean
          daily_prompt: boolean
          /** Missing until migration 004 has run. */
          garden_enabled?: boolean
          daily_prompt_time: string
          push_subscription: Json | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          user_id: string
          reminder_30?: boolean
          reminder_10?: boolean
          daily_prompt?: boolean
          garden_enabled?: boolean
          daily_prompt_time?: string
          push_subscription?: Json | null
          created_at?: string
          updated_at?: string
        }
      >
      prayer_log: TableDef<
        {
          id: string
          user_id: string
          kind: 'rosary' | 'novena_day'
          mystery_set: string | null
          novena_id: string | null
          novena_day: number | null
          prayed_on: string
          dedupe_key: string
          created_at: string
        },
        {
          id?: string
          user_id: string
          kind: 'rosary' | 'novena_day'
          mystery_set?: string | null
          novena_id?: string | null
          novena_day?: number | null
          prayed_on: string
          dedupe_key: string
          created_at?: string
        }
      >
    }
    Views: Record<string, never>
    Functions: {
      pray_for_intention: {
        Args: { intention_id: string }
        Returns: undefined
      }
      report_intention: {
        Args: { intention_id: string }
        Returns: undefined
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

export type Profile = Database['public']['Tables']['profiles']['Row']
export type Group = Database['public']['Tables']['groups']['Row']
export type GroupMember = Database['public']['Tables']['group_members']['Row']
export type Schedule = Database['public']['Tables']['schedules']['Row']
export type Session = Database['public']['Tables']['sessions']['Row']
export type Intention = Database['public']['Tables']['intentions']['Row']
export type Invite = Database['public']['Tables']['invites']['Row']
export type NotificationPrefs = Database['public']['Tables']['notification_prefs']['Row']

export type GroupWithMemberCount = Group & { member_count: number }
