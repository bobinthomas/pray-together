import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/features/auth/AuthProvider'
import { createGroup } from '@/features/groups/useGroups'
import { LANGUAGES } from '@/lib/constants'
import type { GroupType, LocationType } from '@/types/database'

export function CreateGroupPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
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
      setError(err instanceof Error ? err.message : 'Failed to create group')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold text-primary">Create a Group</h1>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="name">Group name</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Prayer type</Label>
          <Select value={type} onValueChange={(v) => setType(v as GroupType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rosary">Rosary</SelectItem>
              <SelectItem value="general">General prayer</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="private">Private group</Label>
          <Switch id="private" checked={isPrivate} onCheckedChange={setIsPrivate} />
        </div>
        <div className="space-y-2">
          <Label>Location</Label>
          <Select value={locationType} onValueChange={(v) => setLocationType(v as LocationType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="virtual">Virtual (online)</SelectItem>
              <SelectItem value="physical">In-person</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {locationType === 'physical' && (
          <div className="space-y-2">
            <Label htmlFor="location">Location details</Label>
            <Input
              id="location"
              value={locationDetails}
              onChange={(e) => setLocationDetails(e.target.value)}
              placeholder="Parish name, address..."
            />
          </div>
        )}
        <div className="space-y-2">
          <Label>Languages</Label>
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
          {loading ? 'Creating...' : 'Create group'}
        </Button>
      </form>
    </div>
  )
}
