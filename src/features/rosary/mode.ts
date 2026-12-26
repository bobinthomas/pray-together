/** How the prayer moves on: by voice, by tapping Next, when it was read aloud, or after a set time. */
export type PrayerMode = 'voice' | 'tap' | 'read' | 'timed'

const MODES: readonly unknown[] = ['voice', 'tap', 'read', 'timed'] satisfies PrayerMode[]

const KEY = 'prayer-mode'

/** The remembered choice, or null when the user has not chosen yet. */
export function readPrayerMode(): PrayerMode | null {
  try {
    const value = localStorage.getItem(KEY)
    return MODES.includes(value) ? (value as PrayerMode) : null
  } catch {
    return null
  }
}

export function savePrayerMode(mode: PrayerMode) {
  try {
    localStorage.setItem(KEY, mode)
  } catch {
    // Storage is not available.
  }
}

export const MODE_LABELS: Record<'en' | 'ml', Record<PrayerMode, string>> = {
  en: { voice: 'Follow my voice', tap: 'I will tap', read: 'Read to me', timed: 'Timed' },
  ml: { voice: 'എന്റെ ശബ്ദം പിന്തുടരുക', tap: 'ഞാൻ അമർത്താം', read: 'എനിക്കായി വായിക്കുക', timed: 'സമയം അനുസരിച്ച്' },
}
