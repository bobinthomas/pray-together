/** What the server sends. Must match worker/api.ts. */

export type GroupType = 'rosary' | 'general'
export type GroupVisibility = 'public' | 'private'
export type LocationType = 'virtual' | 'physical'
export type MemberRole = 'member' | 'leader' | 'admin'
export type SessionStatus = 'scheduled' | 'live' | 'completed' | 'cancelled'
export type Recurrence = 'none' | 'daily' | 'weekly'

export interface User {
  id: string
  email: string
}

export interface Profile {
  id: string
  display_name: string
  parish: string | null
  timezone: string
  onboarding_complete: boolean
}

export interface Group {
  id: string
  name: string
  description: string | null
  type: GroupType
  visibility: GroupVisibility
  location_type: LocationType
  location_details: string | null
  languages: string[]
  created_at: string
}

export type GroupWithMemberCount = Group & { member_count: number }

export interface Schedule {
  id: string
  title: string
  start_at: string
  duration_minutes: number
  timezone: string
  recurrence: Recurrence
}

export interface Session {
  id: string
  group_id: string
  schedule_id: string | null
  title: string
  starts_at: string
  ends_at: string
  status: SessionStatus
  leader_id: string | null
  guided_audio_url: string | null
  participant_count: number
}

export interface Intention {
  id: string
  content: string
  is_anonymous: boolean
  prayed_count: number
  created_at: string
}

export interface NotificationPrefs {
  user_id: string
  reminder_30: boolean
  reminder_10: boolean
  daily_prompt: boolean
  daily_prompt_time: string
  garden_enabled: boolean
  /** A phone is set to receive reminders. */
  push_on: boolean
}
