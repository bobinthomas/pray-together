import { ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'

const PROGRESS_KEY = 'rosary-progress'

export interface RosaryProgress {
  mysterySet: MysterySet
  index: number
}

export function readProgress(): RosaryProgress | null {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as { mysterySet?: unknown; index?: unknown }
    if (typeof data.mysterySet !== 'string' || !(data.mysterySet in ROSARY_MYSTERIES)) return null
    if (typeof data.index !== 'number' || !Number.isInteger(data.index)) return null
    if (data.index <= 0 || data.index > 78) return null
    return { mysterySet: data.mysterySet as MysterySet, index: data.index }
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
