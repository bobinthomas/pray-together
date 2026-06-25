import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, LoadingSpinner } from '@/components/ui/loading'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useDiscoverGroups, useMyGroups } from '@/features/groups/useGroups'
import type { GroupType, LocationType } from '@/types/database'

export function GroupsPage() {
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<GroupType | 'all'>('all')
  const [locationFilter, setLocationFilter] = useState<LocationType | 'all'>('all')
  const { groups: myGroups, loading: myLoading } = useMyGroups()
  const { groups: publicGroups, loading: discoverLoading } = useDiscoverGroups({
    search: search || undefined,
    type: typeFilter === 'all' ? undefined : typeFilter,
    locationType: locationFilter === 'all' ? undefined : locationFilter,
  })

  const discoverGroups = publicGroups.filter((g) => !myGroups.some((m) => m.id === g.id))

  return (
    <div className="px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-primary">Groups</h1>
        <Button asChild size="sm">
          <Link to="/groups/new">
            <Plus className="h-4 w-4" />
            Create
          </Link>
        </Button>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Search groups..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as GroupType | 'all')}>
          <SelectTrigger>
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="rosary">Rosary</SelectItem>
            <SelectItem value="general">General prayer</SelectItem>
          </SelectContent>
        </Select>
        <Select value={locationFilter} onValueChange={(v) => setLocationFilter(v as LocationType | 'all')}>
          <SelectTrigger>
            <SelectValue placeholder="Location" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All locations</SelectItem>
            <SelectItem value="virtual">Virtual</SelectItem>
            <SelectItem value="physical">In-person</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {myLoading ? (
        <LoadingSpinner />
      ) : myGroups.length > 0 ? (
        <section className="mb-8">
          <h2 className="mb-3 font-medium">Your groups</h2>
          <div className="space-y-3">
            {myGroups.map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <h2 className="mb-3 font-medium">Discover</h2>
        {discoverLoading ? (
          <LoadingSpinner />
        ) : discoverGroups.length === 0 ? (
          <EmptyState title="No groups found" description="Try different filters or create your own group." />
        ) : (
          <div className="space-y-3">
            {discoverGroups.map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function GroupCard({ group }: { group: { id: string; name: string; description: string | null; type: string; location_type: string; member_count: number; languages: string[] } }) {
  return (
    <Link to={`/groups/${group.id}`}>
      <Card className="transition-colors hover:bg-muted/50">
        <CardHeader className="p-4">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base">{group.name}</CardTitle>
            <Badge variant={group.type === 'rosary' ? 'accent' : 'secondary'}>{group.type}</Badge>
          </div>
          {group.description && (
            <p className="line-clamp-2 text-sm text-muted-foreground">{group.description}</p>
          )}
          <div className="flex flex-wrap gap-2 pt-1 text-xs text-muted-foreground">
            <span>{group.member_count} members</span>
            <span>·</span>
            <span>{group.location_type}</span>
            {group.languages.length > 0 && (
              <>
                <span>·</span>
                <span>{group.languages.join(', ')}</span>
              </>
            )}
          </div>
        </CardHeader>
      </Card>
    </Link>
  )
}
