import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import type { GroupType, GroupVisibility, GroupWithMemberCount, LocationType, MemberRole } from '@/types/database'

export function useMyGroups() {
  const [groups, setGroups] = useState<GroupWithMemberCount[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    setGroups(await api<GroupWithMemberCount[]>('GET', 'groups/mine').catch(() => []))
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
    let current = true
    async function load() {
      setLoading(true)
      const query = new URLSearchParams()
      if (filters?.type) query.set('type', filters.type)
      if (filters?.locationType) query.set('location_type', filters.locationType)
      if (filters?.search) query.set('search', filters.search)
      const found = await api<GroupWithMemberCount[]>('GET', `groups?${query}`).catch(() => [])
      // An answer to an earlier search can come late.
      if (!current) return
      setGroups(found)
      setLoading(false)
    }
    load()
    return () => {
      current = false
    }
  }, [filters?.type, filters?.locationType, filters?.search])

  return { groups, loading }
}

export function useGroup(groupId: string | undefined) {
  const [group, setGroup] = useState<(GroupWithMemberCount & { role: MemberRole | null }) | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!groupId) return setLoading(false)
    setLoading(true)
    setGroup(
      await api<GroupWithMemberCount & { role: MemberRole | null }>('GET', `groups/${groupId}`).catch(() => null),
    )
    setLoading(false)
  }, [groupId])

  useEffect(() => {
    refresh()
  }, [refresh])

  const role = group?.role ?? null
  return { group, memberCount: group?.member_count ?? 0, isMember: role !== null, role, loading, refresh }
}

export function createGroup(input: {
  name: string
  description: string
  type: GroupType
  visibility: GroupVisibility
  locationType: LocationType
  locationDetails: string
  languages: string[]
}) {
  return api<{ id: string }>('POST', 'groups', {
    name: input.name,
    description: input.description,
    type: input.type,
    visibility: input.visibility,
    location_type: input.locationType,
    location_details: input.locationDetails,
    languages: input.languages,
  })
}

export const joinGroup = (groupId: string) => api('PUT', `groups/${groupId}/membership`)

export const leaveGroup = (groupId: string) => api('DELETE', `groups/${groupId}/membership`)

export const createInvite = (groupId: string) => api<{ token: string }>('POST', `groups/${groupId}/invites`)

export async function redeemInvite(token: string) {
  return (await api<{ group_id: string }>('POST', `invites/${encodeURIComponent(token)}/use`)).group_id
}
