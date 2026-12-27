import { cn } from '@/lib/utils'

/** The counts are always written next to these drawings, so screen readers skip them. */

export function Rose({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 40" aria-hidden="true" className={cn('h-10 w-8 shrink-0', className)}>
      <path d="M16 21v18" fill="none" stroke="#4f7a4c" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 33c-1-5-5-7-9-6 1 5 5 7 9 6Z" fill="#4f7a4c" />
      <path d="M16 30c1-4 5-6 8-5-1 4-4 6-8 5Z" fill="#638f5f" />
      <path d="M4 10c0 9 5 14 12 14s12-5 12-14c-4-1-7 0-9 2l-3-3-3 3c-2-2-5-3-9-2Z" fill="#a83a52" />
      <path d="M8 7c0 8 3 13 8 13s8-5 8-13c-3-1-5-1-8 1-3-2-5-2-8-1Z" fill="#c4556c" />
      <circle cx="16" cy="9" r="6.5" fill="#d8798c" />
      <path
        d="M12.5 9c0-4 7-4 7 0 0 3.5-5 3.5-5 .5 0-2 3-2 3 0"
        fill="none"
        stroke="#a83a52"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Candle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 40" aria-hidden="true" className={cn('h-10 w-8 shrink-0', className)}>
      <circle cx="16" cy="9" r="8" fill="#c9a227" opacity="0.2" />
      <path d="M16 2c4 5 4.5 7 4.5 8.500a4.5 4.5 0 0 1-9 0C11.5 9 12 7 16 2Z" fill="#c9a227" />
      <path d="M16 7c2 2.5 2 3.5 2 4.500a2 2 0 0 1-4 0c0-1 0-2 2-4.500Z" fill="#fff3c4" />
      <path d="M16 14v4" stroke="#1a2332" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="10.5" y="17.5" width="11" height="18" rx="1.5" fill="#fffaf0" stroke="#857f72" />
      <path d="M10.5 21c2 0 2 4 3.5 4s1.5-5 3-5 2 2 4.5 1v-2a1.5 1.5 0 0 0-1.5-1.500h-8a1.5 1.5 0 0 0-1.5 1.500Z" fill="#e8e4dc" />
      <path d="M6 36.500h20" stroke="#8a6d10" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
