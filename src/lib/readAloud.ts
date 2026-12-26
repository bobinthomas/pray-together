import { useEffect, useRef, useState } from 'react'

export function canReadAloud(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/** iPhones only let a page speak by itself after it has spoken during a tap. */
export function unlockSpeech() {
  if (!canReadAloud()) return
  const silence = new SpeechSynthesisUtterance(' ')
  silence.volume = 0
  window.speechSynthesis.speak(silence)
}

const language = (tag: string) => tag.toLowerCase().split(/[-_]/)[0]

/** True when a voice speaks the language, or when the list of voices is not loaded yet. */
export function hasVoice(voices: readonly { lang: string }[], lang: string): boolean {
  return voices.length === 0 || voices.some((v) => language(v.lang) === language(lang))
}

/**
 * Without an exact match, prefer a voice on this device: online voices can stop
 * in the middle of a long prayer. Null leaves the choice to the browser.
 */
export function pickVoice<V extends { lang: string; localService: boolean }>(
  voices: readonly V[],
  lang: string,
): V | null {
  const tag = (v: V) => v.lang.toLowerCase().replace('_', '-')
  if (voices.some((v) => tag(v) === lang.toLowerCase())) return null
  return voices.find((v) => v.localService && language(v.lang) === language(lang)) ?? null
}

/** The number of the word at this place in the text. Between words it is the word before. */
export function wordAt(
  tokens: readonly { text: string; wordIndex: number | null }[],
  charIndex: number | null,
): number | null {
  if (charIndex === null) return null
  let start = 0
  let word: number | null = null
  for (const token of tokens) {
    if (start > charIndex) break
    word = token.wordIndex ?? word
    start += token.text.length
  }
  return word
}

/** Reads one text aloud with the voices of the browser. */
export function useReadAloud(lang: string) {
  const supported = canReadAloud()
  const [speaking, setSpeaking] = useState(false)
  /** Where the voice is in the text. Null when not reading, or when the voice does not tell. */
  const [charIndex, setCharIndex] = useState<number | null>(null)
  // Without a voice the browser stays silent and reports no error.
  const [silentLang, setSilentLang] = useState<string | null>(null)
  const current = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    if (!supported) return
    const synth = window.speechSynthesis
    // Browsers load the voices after they are first asked for, some of them later than others.
    const onVoices = () => {
      if (hasVoice(synth.getVoices(), lang)) setSilentLang(null)
    }
    synth.getVoices()
    synth.addEventListener?.('voiceschanged', onVoices)
    return () => {
      synth.removeEventListener?.('voiceschanged', onVoices)
      synth.cancel()
    }
    // Also stops when the language changes, because the text on the screen changes too.
  }, [supported, lang])

  function stop() {
    current.current = null
    setSpeaking(false)
    setCharIndex(null)
    if (supported) window.speechSynthesis.cancel()
  }

  /** onDone: the whole text was read. onFail: it stopped by itself before that. */
  function start(text: string, onDone?: () => void, onFail?: () => void) {
    if (!supported) return
    setSilentLang(null)
    const synth = window.speechSynthesis
    if (!hasVoice(synth.getVoices(), lang)) {
      setSilentLang(lang)
      onFail?.()
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = lang
    const voice = pickVoice(synth.getVoices(), lang)
    if (voice) utterance.voice = voice
    const finish = (event: SpeechSynthesisEvent) => {
      // An earlier text that was cancelled must not end this one.
      if (current.current !== utterance) return
      current.current = null
      setSpeaking(false)
      setCharIndex(null)
      const silent = !hasVoice(synth.getVoices(), lang)
      if (silent) setSilentLang(lang)
      if (event.type === 'end' && !silent) onDone?.()
      else onFail?.()
    }
    utterance.onboundary = (event) => {
      if (current.current === utterance && event.name !== 'sentence') setCharIndex(event.charIndex)
    }
    utterance.onend = finish
    utterance.onerror = finish
    current.current = utterance
    synth.speak(utterance)
    setSpeaking(true)
  }

  function toggle(text: string) {
    if (speaking) stop()
    else start(text)
  }

  return { supported, speaking, charIndex, noVoice: silentLang === lang, start, toggle, stop }
}
