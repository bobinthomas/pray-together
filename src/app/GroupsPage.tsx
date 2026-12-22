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
import { LANGUAGES } from '@/lib/constants'
import { useLang } from '@/lib/language'
import type { GroupType, LocationType } from '@/types/database'

const UI = {
  en: {
    title: 'Groups',
    create: 'Create',
    search: 'Search groups...',
    type: 'Type',
    allTypes: 'All types',
    rosary: 'Rosary',
    general: 'General prayer',
    location: 'Location',
    allLocations: 'All locations',
    virtual: 'Virtual',
    physical: 'In-person',
    yourGroups: 'Your groups',
    discover: 'Discover',
    noGroups: 'No groups found',
    noGroupsDesc: 'Try different filters or create your own group.',
    members: (n: number) => `${n} members`,
  },
  ml: {
    title: 'ഗ്രൂപ്പുകൾ',
    create: 'തുടങ്ങുക',
    search: 'ഗ്രൂപ്പുകൾ തിരയുക...',
    type: 'തരം',
    allTypes: 'എല്ലാ തരങ്ങളും',
    rosary: 'ജപമാല',
    general: 'പൊതു പ്രാർത്ഥന',
    location: 'സ്ഥലം',
    allLocations: 'എല്ലാ സ്ഥലങ്ങളും',
    virtual: 'ഓൺലൈൻ',
    physical: 'നേരിട്ട്',
    yourGroups: 'നിങ്ങളുടെ ഗ്രൂപ്പുകൾ',
    discover: 'കണ്ടെത്തുക',
    noGroups: 'ഗ്രൂപ്പുകൾ കണ്ടെത്തിയില്ല',
    noGroupsDesc: 'മറ്റ് ഫിൽട്ടറുകൾ പരീക്ഷിക്കുക അല്ലെങ്കിൽ നിങ്ങളുടെ ഗ്രൂപ്പ് തുടങ്ങുക.',
    members: (n: number) => `${n} അംഗങ്ങൾ`,
  },
} as const

export function GroupsPage() {
  const [lang] = useLang()
  const t = UI[lang]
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
        <h1 className="text-2xl font-semibold text-primary">{t.title}</h1>
        <Button asChild size="sm">
          <Link to="/groups/new">
            <Plus className="h-4 w-4" />
            {t.create}
          </Link>
        </Button>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder={t.search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as GroupType | 'all')}>
          <SelectTrigger>
            <SelectValue placeholder={t.type} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t.allTypes}</SelectItem>
            <SelectItem value="rosary">{t.rosary}</SelectItem>
            <SelectItem value="general">{t.general}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={locationFilter} onValueChange={(v) => setLocationFilter(v as LocationType | 'all')}>
          <SelectTrigger>
            <SelectValue placeholder={t.location} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t.allLocations}</SelectItem>
            <SelectItem value="virtual">{t.virtual}</SelectItem>
            <SelectItem value="physical">{t.physical}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {myLoading ? (
        <LoadingSpinner />
      ) : myGroups.length > 0 ? (
        <section className="mb-8">
          <h2 className="mb-3 font-medium">{t.yourGroups}</h2>
          <div className="space-y-3">
            {myGroups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                typeLabel={group.type === 'rosary' ? t.rosary : t.general}
                locationLabel={group.location_type === 'virtual' ? t.virtual : t.physical}
                membersLabel={t.members(group.member_count)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <h2 className="mb-3 font-medium">{t.discover}</h2>
        {discoverLoading ? (
          <LoadingSpinner />
        ) : discoverGroups.length === 0 ? (
          <EmptyState title={t.noGroups} description={t.noGroupsDesc} />
        ) : (
          <div className="space-y-3">
            {discoverGroups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                typeLabel={group.type === 'rosary' ? t.rosary : t.general}
                locationLabel={group.location_type === 'virtual' ? t.virtual : t.physical}
                membersLabel={t.members(group.member_count)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function GroupCard({
  group,
  typeLabel,
  locationLabel,
  membersLabel,
}: {
  group: {
    id: string
    name: string
    description: string | null
    type: string
    location_type: string
    member_count: number
    languages: string[]
  }
  typeLabel: string
  locationLabel: string
  membersLabel: string
}) {
  return (
    <Link to={`/groups/${group.id}`}>
      <Card className="transition-colors hover:bg-muted/50">
        <CardHeader className="p-4">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base">{group.name}</CardTitle>
            <Badge variant={group.type === 'rosary' ? 'accent' : 'secondary'}>{typeLabel}</Badge>
          </div>
          {group.description && (
            <p className="line-clamp-2 text-sm text-muted-foreground">{group.description}</p>
          )}
          <div className="flex flex-wrap gap-2 pt-1 text-xs text-muted-foreground">
            <span>{membersLabel}</span>
            <span>·</span>
            <span>{locationLabel}</span>
            {group.languages.length > 0 && (
              <>
                <span>·</span>
                <span>
                  {group.languages
                    .map((code) => LANGUAGES.find((l) => l.value === code)?.label ?? code)
                    .join(', ')}
                </span>
              </>
            )}
          </div>
        </CardHeader>
      </Card>
    </Link>
  )
}
