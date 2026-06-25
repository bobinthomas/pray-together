import { useCallback, useEffect, useState } from 'react'
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase'
import type { Group, GroupType, GroupVisibility, GroupWithMemberCount, LocationType } from '@/types/database'

export function useMyGroups() {
  const [groups, setGroups] = useState<GroupWithMemberCount[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setGroups([])
      setLoading(false)
      return
    }
    setLoading(true)
    const client = requireSupabase()
    const { data: memberships } = await client.from('group_members').select('group_id')
    if (!memberships?.length) {
      setGroups([])
      setLoading(false)
      return
    }
    const groupIds = memberships.map((m) => m.group_id)
    const { data } = await client.from('groups').select('*').in('id', groupIds)
    const withCounts = await Promise.all(
      (data ?? []).map(async (group) => {
        const { count } = await client
          .from('group_members')
          .select('*', { count: 'exact', head: true })
          .eq('group_id', group.id)
        return { ...group, member_count: count ?? 0 }
      }),
    )
    setGroups(withCounts)
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { groups, loading, refresh }
}

export function useDiscoverGroups(filters?: {
  type?: GroupType
  locationType?: LocationType
  search?: string
}) {
  const [groups, setGroups] = useState<GroupWithMemberCount[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      if (!isSupabaseConfigured) {
        setGroups([])
        setLoading(false)
        return
      }
      setLoading(true)
      const client = requireSupabase()
      let query = client.from('groups').select('*').eq('visibility', 'public')
      if (filters?.type) query = query.eq('type', filters.type)
      if (filters?.locationType) query = query.eq('location_type', filters.locationType)
      if (filters?.search) query = query.ilike('name', `%${filters.search}%`)
      const { data } = await query.order('created_at', { ascending: false })
      const withCounts = await Promise.all(
        (data ?? []).map(async (group) => {
          const { count } = await client
            .from('group_members')
            .select('*', { count: 'exact', head: true })
            .eq('group_id', group.id)
          return { ...group, member_count: count ?? 0 }
        }),
      )
      setGroups(withCounts)
      setLoading(false)
    }
    load()
  }, [filters?.type, filters?.locationType, filters?.search])

  return { groups, loading }
}

export function useGroup(groupId: string | undefined) {
  const [group, setGroup] = useState<Group | null>(null)
  const [memberCount, setMemberCount] = useState(0)
  const [isMember, setIsMember] = useState(false)
  const [role, setRole] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!groupId || !isSupabaseConfigured) {
      setLoading(false)
      return
    }
    setLoading(true)
    const client = requireSupabase()
    const { data: groupData } = await client.from('groups').select('*').eq('id', groupId).maybeSingle()
    setGroup(groupData)
    const { count } = await client
      .from('group_members')
      .select('*', { count: 'exact', head: true })
      .eq('group_id', groupId)
    setMemberCount(count ?? 0)
    const {
      data: { user },
    } = await client.auth.getUser()
    if (user) {
      const { data: membership } = await client
        .from('group_members')
        .select('role')
        .eq('group_id', groupId)
        .eq('user_id', user.id)
        .maybeSingle()
      setIsMember(!!membership)
      setRole(membership?.role ?? null)
    }
    setLoading(false)
  }, [groupId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { group, memberCount, isMember, role, loading, refresh }
}

export async function createGroup(input: {
  name: string
  description: string
  type: GroupType
  visibility: GroupVisibility
  locationType: LocationType
  locationDetails: string
  languages: string[]
  userId: string
}) {
  const client = requireSupabase()
  const { data: group, error } = await client
    .from('groups')
    .insert({
      name: input.name,
      description: input.description || null,
      type: input.type,
      visibility: input.visibility,
      location_type: input.locationType,
      location_details: input.locationDetails || null,
      languages: input.languages,
      created_by: input.userId,
    })
    .select()
    .single()
  if (error) throw error
  await client.from('group_members').insert({
    group_id: group.id,
    user_id: input.userId,
    role: 'admin',
  })
  return group
}

export async function joinGroup(groupId: string, userId: string) {
  const client = requireSupabase()
  const { error } = await client.from('group_members').insert({
    group_id: groupId,
    user_id: userId,
    role: 'member',
  })
  if (error) throw error
}

export async function leaveGroup(groupId: string, userId: string) {
  const client = requireSupabase()
  const { error } = await client.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId)
  if (error) throw error
}

export async function createInvite(groupId: string, userId: string) {
  const client = requireSupabase()
  const token = crypto.getRandomValues(new Uint8Array(16)).reduce((s, b) => s + b.toString(16).padStart(2, '0'), '')
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 30)
  const { data, error } = await client
    .from('invites')
    .insert({
      token,
      group_id: groupId,
      created_by: userId,
      expires_at: expiresAt.toISOString(),
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function redeemInvite(token: string, userId: string) {
  const client = requireSupabase()
  const { data: invite, error } = await client.from('invites').select('*').eq('token', token).maybeSingle()
  if (error || !invite) throw new Error('Invalid invite link')
  if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
    throw new Error('This invite link has expired')
  }
  const { data: existing } = await client
    .from('group_members')
    .select('id')
    .eq('group_id', invite.group_id)
    .eq('user_id', userId)
    .maybeSingle()
  if (!existing) {
    await client.from('group_members').insert({
      group_id: invite.group_id,
      user_id: userId,
      role: 'member',
    })
  }
  return invite.group_id
}
