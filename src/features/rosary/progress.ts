import type { MysterySet } from '@/lib/constants'

const PROGRESS_KEY = 'rosary-progress'
const MYSTERY_SETS: readonly string[] = ['joyful', 'sorrowful', 'glorious', 'luminous'] satisfies MysterySet[]

/** One Rosary from start to finish, also when it is continued later. */
export interface RosaryRun {
  runId: string
  /** Null when it was started before the app kept the time. */
  startedAt: number | null
}

export interface RosaryProgress {
  mysterySet: MysterySet
  index: number
  run: RosaryRun
}

export function newRun(startedAt: number | null = Date.now()): RosaryRun {
  const random = Math.random().toString(36).slice(2)
  return { runId: `${Date.now().toString(36)}-${random}`, startedAt }
}

function readRun(value: unknown): RosaryRun {
  const run = value as { runId?: unknown; startedAt?: unknown } | null | undefined
  if (typeof run?.runId !== 'string') return newRun(null)
  return { runId: run.runId, startedAt: typeof run.startedAt === 'number' ? run.startedAt : null }
}

export function readProgress(): RosaryProgress | null {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as { mysterySet?: unknown; index?: unknown; run?: unknown }
    if (typeof data.mysterySet !== 'string' || !MYSTERY_SETS.includes(data.mysterySet)) return null
    if (typeof data.index !== 'number' || !Number.isInteger(data.index)) return null
    if (data.index <= 0 || data.index > 78) return null
    return { mysterySet: data.mysterySet as MysterySet, index: data.index, run: readRun(data.run) }
  } catch {
    return null
  }
}

export function saveProgress(progress: RosaryProgress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress))
  } catch {
    // Storage is not available.
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(PROGRESS_KEY)
  } catch {
    // Storage is not available.
  }
}
