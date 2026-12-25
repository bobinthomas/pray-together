import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BackLink } from '@/components/BackLink'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/features/auth/AuthProvider'
import { createGroup } from '@/features/groups/useGroups'
import { LANGUAGES } from '@/lib/constants'
import { useLang } from '@/lib/language'
import type { GroupType, LocationType } from '@/types/database'

const UI = {
  en: {
    title: 'Create a Group',
    groupName: 'Group name',
    description: 'Description',
    prayerType: 'Prayer type',
    rosary: 'Rosary',
    general: 'General prayer',
    privateGroup: 'Private group',
    location: 'Location',
    virtual: 'Virtual (online)',
    physical: 'In-person',
    locationDetails: 'Location details',
    locationPlaceholder: 'Parish name, address...',
    languages: 'Languages',
    creating: 'Creating...',
    create: 'Create group',
    failed: 'Failed to create group',
  },
  ml: {
    title: 'ഗ്രൂപ്പ് തുടങ്ങുക',
    groupName: 'ഗ്രൂപ്പിന്റെ പേര്',
    description: 'വിവരണം',
    prayerType: 'പ്രാർത്ഥനാ തരം',
    rosary: 'ജപമാല',
    general: 'പൊതു പ്രാർത്ഥന',
    privateGroup: 'സ്വകാര്യ ഗ്രൂപ്പ്',
    location: 'സ്ഥലം',
    virtual: 'ഓൺലൈൻ',
    physical: 'നേരിട്ട്',
    locationDetails: 'സ്ഥല വിവരങ്ങൾ',
    locationPlaceholder: 'പള്ളിയുടെ പേര്, വിലാസം...',
    languages: 'ഭാഷകൾ',
    creating: 'തയ്യാറാക്കുന്നു...',
    create: 'ഗ്രൂപ്പ് തുടങ്ങുക',
    failed: 'ഗ്രൂപ്പ് തുടങ്ങാൻ കഴിഞ്ഞില്ല',
  },
} as const

export function CreateGroupPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [lang] = useLang()
  const t = UI[lang]
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<GroupType>('rosary')
  const [isPrivate, setIsPrivate] = useState(false)
  const [locationType, setLocationType] = useState<LocationType>('virtual')
  const [locationDetails, setLocationDetails] = useState('')
  const [languages, setLanguages] = useState<string[]>(['en'])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function toggleLanguage(code: string) {
    setLanguages((prev) => (prev.includes(code) ? prev.filter((l) => l !== code) : [...prev, code]))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const group = await createGroup({
        name: name.trim(),
        description: description.trim(),
        type,
        visibility: isPrivate ? 'private' : 'public',
        locationType,
        locationDetails: locationDetails.trim(),
        languages,
        userId: user.id,
      })
      navigate(`/groups/${group.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : t.failed)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="px-4 py-6">
      <BackLink to="/groups" />
      <h1 className="mb-6 text-2xl font-semibold text-primary">{t.title}</h1>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="name">{t.groupName}</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">{t.description}</Label>
          <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>{t.prayerType}</Label>
          <Select value={type} onValueChange={(v) => setType(v as GroupType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rosary">{t.rosary}</SelectItem>
              <SelectItem value="general">{t.general}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="private">{t.privateGroup}</Label>
          <Switch id="private" checked={isPrivate} onCheckedChange={setIsPrivate} />
        </div>
        <div className="space-y-2">
          <Label>{t.location}</Label>
          <Select value={locationType} onValueChange={(v) => setLocationType(v as LocationType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="virtual">{t.virtual}</SelectItem>
              <SelectItem value="physical">{t.physical}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {locationType === 'physical' && (
          <div className="space-y-2">
            <Label htmlFor="location">{t.locationDetails}</Label>
            <Input
              id="location"
              value={locationDetails}
              onChange={(e) => setLocationDetails(e.target.value)}
              placeholder={t.locationPlaceholder}
            />
          </div>
        )}
        <div className="space-y-2">
          <Label>{t.languages}</Label>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map(({ value, label }) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={languages.includes(value) ? 'default' : 'outline'}
                onClick={() => toggleLanguage(value)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={loading || !name.trim() || languages.length === 0}>
          {loading ? t.creating : t.create}
        </Button>
      </form>
    </div>
  )
}
