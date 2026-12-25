/** How the prayer moves on: by voice, by tapping Next, or after a set time. */
export type PrayerMode = 'voice' | 'tap' | 'timed'

const KEY = 'prayer-mode'

/** The remembered choice, or null when the user has not chosen yet. */
export function readPrayerMode(): PrayerMode | null {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'voice' || value === 'tap' || value === 'timed' ? value : null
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
  en: { voice: 'Follow my voice', tap: 'I will tap', timed: 'Timed' },
  ml: { voice: 'എന്റെ ശബ്ദം പിന്തുടരുക', tap: 'ഞാൻ അമർത്താം', timed: 'സമയം അനുസരിച്ച്' },
}
