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

/** Tell the browser, screen readers and the reminders (public/push-sw.js) which language to use. */
function applyDocumentLang(lang: RosaryLang) {
  if (typeof document !== 'undefined') document.documentElement.lang = lang
  if (typeof caches === 'undefined') return
  caches
    .open('app-settings')
    .then((cache) => cache.put('/app-lang', new Response(lang)))
    // Reminders are then shown in English.
    .catch(() => {})
}

let currentLang: RosaryLang = readLang()
applyDocumentLang(currentLang)
const listeners = new Set<() => void>()

export function getLang(): RosaryLang {
  return currentLang
}

export function setStoredLang(lang: RosaryLang) {
  currentLang = lang
  applyDocumentLang(lang)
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
