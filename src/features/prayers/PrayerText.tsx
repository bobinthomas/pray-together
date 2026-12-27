import { useEffect, useMemo, useRef } from 'react'
import { alignSpokenWords, tokenizePrayerText } from '@/features/rosary/rosary'
import { wordAt } from '@/lib/readAloud'
import { cn } from '@/lib/utils'

/** A prayer whose words light up as they are read aloud, or as the person says them. */
export function PrayerText({
  text,
  className,
  heard,
  followsVoice,
  reading,
  charIndex,
}: {
  text: string
  className?: string
  /** What the microphone has heard of this prayer. */
  heard: string
  /** The person is praying aloud, so words not said yet are dimmed. */
  followsVoice: boolean
  /** The app is reading this prayer aloud. */
  reading: boolean
  /** Where the reading voice is in the text. */
  charIndex: number | null
}) {
  const tokens = useMemo(() => tokenizePrayerText(text), [text])
  const said = useMemo(() => alignSpokenWords(tokens, heard), [tokens, heard])
  const readingWord = reading ? wordAt(tokens, charIndex) : null

  // Keep the word being read in view when the prayer is longer than the screen.
  const wordRef = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (readingWord !== null) wordRef.current?.scrollIntoView({ block: 'nearest' })
  }, [readingWord])

  return (
    <p className={cn(className, 'break-words leading-relaxed')}>
      {tokens.map((token, i) => {
        const word = token.wordIndex
        if (word === null) return token.text
        const isRead = readingWord !== null && word < readingWord
        const isSaid = !reading && said.has(word)
        return (
          <span
            key={i}
            ref={word === readingWord ? wordRef : undefined}
            data-reading={word === readingWord || undefined}
            className={cn(
              'scroll-my-12 rounded-sm transition-colors duration-150',
              word === readingWord && 'bg-primary text-primary-foreground',
              isRead && 'bg-accent/30 text-primary',
              isSaid && 'bg-accent/30 font-medium text-primary',
              !reading && !isSaid && followsVoice && 'text-muted-foreground',
            )}
          >
            {token.text}
          </span>
        )
      })}
    </p>
  )
}
