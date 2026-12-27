import { useEffect, useRef, useState } from 'react'
import { matchesAnchor, type MatchMode } from '@/features/rosary/rosary'

interface SpeechAlternativeLike {
  transcript: string
}

interface SpeechResultLike {
  isFinal: boolean
  length: number
  [index: number]: SpeechAlternativeLike
}

interface SpeechResultListLike {
  length: number
  [index: number]: SpeechResultLike
}

interface SpeechResultEventLike {
  resultIndex: number
  results: SpeechResultListLike
}

interface SpeechErrorEventLike {
  error: string
}

interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  maxAlternatives: number
  processLocally?: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: SpeechErrorEventLike) => void) | null
  onresult: ((event: SpeechResultEventLike) => void) | null
}

type SpeechRecognitionCtor = (new () => SpeechRecognitionLike) & {
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function isSpeechSupported(): boolean {
  return getSpeechRecognitionCtor() !== null
}

export type SpeechErrorCode = 'blocked' | 'start' | 'network' | 'stopped'

export interface SpeechAdvanceState {
  supported: boolean
  listening: boolean
  /** Text of the words being spoken right now (the latest interim result). */
  interim: string
  /** Words heard for the current step, used for word highlighting. */
  heard: string
  error: SpeechErrorCode | null
  /** True when speech is recognized on this device, not by a network service. */
  onDevice: boolean
}

/**
 * Listen to the microphone and call onAdvance when the current step's phrases are heard.
 *
 * Recognition runs continuously while enabled. Anchors, match mode and the advance
 * callback are read from refs, so step changes do not restart the microphone.
 * `heard` and `interim` reset whenever `stepId` changes.
 */
export function useSpeechAdvance({
  enabled,
  stepId,
  anchors,
  matchMode,
  onAdvance,
  lang = 'en-IN',
  attempt = 0,
}: {
  enabled: boolean
  /** Unique id of the current step. A change clears heard words. */
  stepId: string
  anchors: string[]
  matchMode: MatchMode
  onAdvance: () => void
  lang?: string
  /** Change this number to start the microphone again after an error. */
  attempt?: number
}): SpeechAdvanceState {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [heard, setHeard] = useState('')
  const [error, setError] = useState<SpeechErrorCode | null>(null)
  const [onDevice, setOnDevice] = useState(false)
  const supported = isSpeechSupported()

  const anchorsRef = useRef(anchors)
  anchorsRef.current = anchors
  const matchModeRef = useRef(matchMode)
  matchModeRef.current = matchMode
  const onAdvanceRef = useRef(onAdvance)
  onAdvanceRef.current = onAdvance

  // Word tracking state shared with the recognition handlers.
  // Result indices above ignoreThroughIndex belong to the current step.
  const ignoreThroughIndexRef = useRef(-1)
  const activeIndexRef = useRef(-1)
  const committedTextRef = useRef('')
  const committedIndicesRef = useRef<Set<number>>(new Set())
  const voiceAdvanceRef = useRef(false)
  const voiceAdvanceIgnoreRef = useRef(-1)

  // Clear heard words on every step change. After a voice advance, ignore the
  // utterance that finished the last step. A mystery step ('start' mode) keeps
  // its utterance because the same Our Father continues on the next step.
  useEffect(() => {
    committedTextRef.current = ''
    committedIndicesRef.current = new Set()
    if (voiceAdvanceRef.current) {
      ignoreThroughIndexRef.current = voiceAdvanceIgnoreRef.current
      voiceAdvanceRef.current = false
    } else {
      ignoreThroughIndexRef.current = activeIndexRef.current
    }
    setHeard('')
    setInterim('')
  }, [stepId])

  useEffect(() => {
    if (!enabled) {
      setListening(false)
      setInterim('')
      setHeard('')
      setOnDevice(false)
      return
    }
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) return

    setError(null)
    const recognition = new Ctor()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = lang
    recognition.maxAlternatives = 3

    let stopped = false
    let restartTimer: number | undefined
    let watchdogTimer: number | undefined
    let startedThisAttempt = false
    // Result index already used to advance an end-anchored step. Stops a final
    // result from advancing a second time after its interim result matched.
    let lastMatchedIndex = -1

    const stopWithError = (message: SpeechErrorCode) => {
      if (stopped) return
      stopped = true
      if (restartTimer !== undefined) window.clearTimeout(restartTimer)
      if (watchdogTimer !== undefined) window.clearTimeout(watchdogTimer)
      setListening(false)
      setError(message)
      try {
        recognition.abort()
      } catch {
        // Recognition was not running.
      }
    }

    // Some browsers fail silently when the microphone permission is denied:
    // no start and no error event. Check the permission state if recognition
    // has not started after a short wait.
    const watchStart = () => {
      if (watchdogTimer !== undefined) window.clearTimeout(watchdogTimer)
      watchdogTimer = window.setTimeout(() => {
        watchdogTimer = undefined
        if (stopped || startedThisAttempt) return
        if (!navigator.permissions) {
          stopWithError('start')
          return
        }
        navigator.permissions
          .query({ name: 'microphone' })
          .then((status) => {
            if (stopped || startedThisAttempt) return
            if (status.state === 'prompt') {
              // The user has not answered the permission prompt yet. Check again.
              watchStart()
              return
            }
            stopWithError('start')
          })
          .catch(() => {
            if (stopped || startedThisAttempt) return
            stopWithError('start')
          })
      }, 3000)
    }

    const start = () => {
      if (stopped) return
      startedThisAttempt = false
      try {
        recognition.start()
      } catch {
        // Recognition is already running.
        startedThisAttempt = true
      }
      if (!startedThisAttempt) watchStart()
    }

    recognition.onstart = () => {
      startedThisAttempt = true
      if (watchdogTimer !== undefined) {
        window.clearTimeout(watchdogTimer)
        watchdogTimer = undefined
      }
      lastMatchedIndex = -1
      activeIndexRef.current = -1
      ignoreThroughIndexRef.current = -1
      committedTextRef.current = ''
      committedIndicesRef.current = new Set()
      setHeard('')
      setListening(true)
    }

    recognition.onend = () => {
      setListening(false)
      if (stopped) return
      if (!startedThisAttempt) {
        stopWithError('start')
        return
      }
      restartTimer = window.setTimeout(start, 300)
    }

    recognition.onerror = (event) => {
      if (stopped) return
      const code = event.error
      if (code === 'no-speech' || code === 'aborted') return
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        stopWithError('blocked')
        return
      }
      if (code === 'network') {
        setError('network')
        return
      }
      setError('stopped')
    }

    recognition.onresult = (event) => {
      if (stopped) return
      setError(null)
      const currentAnchors = anchorsRef.current
      const startMode = matchModeRef.current === 'start'
      const activeIndex = event.results.length - 1
      activeIndexRef.current = activeIndex

      // Collect the words heard for this step: finished utterances plus the
      // utterance that is still in progress.
      let interimText = ''
      for (let i = 0; i < event.results.length; i++) {
        if (i <= ignoreThroughIndexRef.current) continue
        const result = event.results[i]
        const transcript = result[0]?.transcript ?? ''
        if (result.isFinal) {
          if (!committedIndicesRef.current.has(i)) {
            committedIndicesRef.current.add(i)
            committedTextRef.current = `${committedTextRef.current} ${transcript}`.trim()
          }
        } else if (i === activeIndex) {
          interimText = transcript
        }
      }
      setHeard(`${committedTextRef.current} ${interimText}`.trim())
      setInterim(interimText)

      // Advance when the current step's phrases are heard.
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (!startMode && i <= lastMatchedIndex) continue
        const result = event.results[i]
        let matched = false
        for (let j = 0; j < result.length; j++) {
          if (matchesAnchor(result[j].transcript, currentAnchors)) {
            matched = true
            break
          }
        }
        if (matched) {
          if (!startMode) lastMatchedIndex = i
          voiceAdvanceRef.current = true
          voiceAdvanceIgnoreRef.current = startMode ? i - 1 : i
          onAdvanceRef.current()
          return
        }
      }
    }

    // Prefer on-device recognition when the browser supports it and the
    // language is ready. Then the audio stays on the device.
    const startRecognition = async () => {
      if ('processLocally' in Ctor.prototype && typeof Ctor.available === 'function') {
        try {
          const status = await Ctor.available({ langs: [lang], processLocally: true })
          if (stopped) return
          if (status === 'available') {
            recognition.processLocally = true
            setOnDevice(true)
          }
        } catch {
          // Use the browser's default speech service.
        }
      }
      start()
    }
    void startRecognition()

    return () => {
      stopped = true
      if (restartTimer !== undefined) window.clearTimeout(restartTimer)
      if (watchdogTimer !== undefined) window.clearTimeout(watchdogTimer)
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      recognition.onstart = null
      try {
        recognition.stop()
      } catch {
        // Recognition was not started.
      }
      setListening(false)
      setOnDevice(false)
    }
  }, [enabled, lang, attempt])

  return {
    supported,
    listening: enabled && listening,
    interim,
    heard,
    error,
    onDevice,
  }
}
