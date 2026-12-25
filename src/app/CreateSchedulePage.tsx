import { useParams } from 'react-router-dom'
import { BackLink } from '@/components/BackLink'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthProvider'
import { createSchedule } from '@/features/scheduling/useSchedules'
import { useLang } from '@/lib/language'
import { getUserTimezone } from '@/lib/utils'

const UI = {
  en: {
    defaultTitle: 'Evening Rosary',
    failed: 'Failed to create schedule',
    heading: 'Schedule Prayer',
    name: 'Session title',
    date: 'Start date',
    time: 'Start time',
    duration: 'Duration (minutes)',
    recurrence: 'Repeat',
    none: 'One time',
    daily: 'Daily',
    weekly: 'Weekly',
    timezone: 'Timezone',
    saving: 'Saving...',
    create: 'Create schedule',
  },
  ml: {
    defaultTitle: 'സന്ധ്യാ ജപമാല',
    failed: 'സമയക്രമം തുടങ്ങാൻ കഴിഞ്ഞില്ല',
    heading: 'പ്രാർത്ഥന ഷെഡ്യൂൾ ചെയ്യുക',
    name: 'സെഷന്റെ പേര്',
    date: 'തുടങ്ങുന്ന തീയതി',
    time: 'തുടങ്ങുന്ന സമയം',
    duration: 'ദൈർഘ്യം (മിനിറ്റ്)',
    recurrence: 'ആവർത്തനം',
    none: 'ഒരു തവണ',
    daily: 'ദിവസവും',
    weekly: 'ആഴ്ചതോറും',
    timezone: 'സമയമേഖല',
    saving: 'സേവ് ചെയ്യുന്നു...',
    create: 'ഷെഡ്യൂൾ ചെയ്യുക',
  },
} as const

export function CreateSchedulePage() {
  const [lang] = useLang()
  const t = UI[lang]
  const { id: groupId } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [title, setTitle] = useState<string>(t.defaultTitle)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('18:00')
  const [duration, setDuration] = useState('30')
  const [recurrence, setRecurrence] = useState<'none' | 'daily' | 'weekly'>('weekly')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!groupId || !user) return
    setLoading(true)
    setError(null)
    try {
      const startAt = new Date(`${date}T${time}`)
      await createSchedule({
        groupId,
        title,
        startAt,
        durationMinutes: parseInt(duration, 10),
        timezone: getUserTimezone(),
        recurrence,
        userId: user.id,
      })
      navigate(`/groups/${groupId}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : t.failed)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="px-4 py-6">
      <BackLink to={`/groups/${groupId}`} />
      <h1 className="mb-6 text-2xl font-semibold text-primary">{t.heading}</h1>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="title">{t.name}</Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="date">{t.date}</Label>
          <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="time">{t.time}</Label>
          <Input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="duration">{t.duration}</Label>
          <Input id="duration" type="number" min={15} max={90} value={duration} onChange={(e) => setDuration(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>{t.recurrence}</Label>
          <Select value={recurrence} onValueChange={(v) => setRecurrence(v as typeof recurrence)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t.none}</SelectItem>
              <SelectItem value="daily">{t.daily}</SelectItem>
              <SelectItem value="weekly">{t.weekly}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="text-xs text-muted-foreground">{t.timezone}: {getUserTimezone()}</p>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={loading || !date}>
          {loading ? t.saving : t.create}
        </Button>
      </form>
    </div>
  )
}
