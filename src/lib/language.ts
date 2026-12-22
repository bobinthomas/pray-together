import { useSyncExternalStore } from 'react'

export type RosaryLang = 'en' | 'ml'

const LANG_KEY = 'rosary-lang'

function readLang(): RosaryLang {
  try {
    return localStorage.getItem(LANG_KEY) === 'ml' ? 'ml' : 'en'
  } catch {
    return 'en'
  }
}

let currentLang: RosaryLang = readLang()
const listeners = new Set<() => void>()

export function getLang(): RosaryLang {
  return currentLang
}

export function setStoredLang(lang: RosaryLang) {
  currentLang = lang
  try {
    localStorage.setItem(LANG_KEY, lang)
  } catch {
    // Storage is not available.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Saved language, shared by all screens and kept after a reload. */
export function useLang(): [RosaryLang, (lang: RosaryLang) => void] {
  const lang = useSyncExternalStore(
    subscribe,
    getLang,
    () => 'en' as RosaryLang,
  )
  return [lang, setStoredLang]
}
