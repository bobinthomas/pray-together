export const ROSARY_MYSTERIES = {
  joyful: {
    title: 'Joyful Mysteries',
    mysteries: [
      'The Annunciation',
      'The Visitation',
      'The Nativity',
      'The Presentation',
      'Finding Jesus in the Temple',
    ],
  },
  sorrowful: {
    title: 'Sorrowful Mysteries',
    mysteries: [
      'The Agony in the Garden',
      'The Scourging at the Pillar',
      'The Crowning with Thorns',
      'The Carrying of the Cross',
      'The Crucifixion',
    ],
  },
  glorious: {
    title: 'Glorious Mysteries',
    mysteries: [
      'The Resurrection',
      'The Ascension',
      'The Descent of the Holy Spirit',
      'The Assumption',
      'The Coronation of Mary',
    ],
  },
  luminous: {
    title: 'Luminous Mysteries',
    mysteries: [
      'The Baptism of Jesus',
      'The Wedding at Cana',
      'The Proclamation of the Kingdom',
      'The Transfiguration',
      'The Institution of the Eucharist',
    ],
  },
} as const

export type MysterySet = keyof typeof ROSARY_MYSTERIES

export const GUIDED_AUDIO_OPTIONS = [
  {
    id: 'joyful',
    label: 'Joyful Mysteries',
    url: '/audio/joyful-rosary.mp3',
    mysterySet: 'joyful' as MysterySet,
  },
  {
    id: 'sorrowful',
    label: 'Sorrowful Mysteries',
    url: '/audio/sorrowful-rosary.mp3',
    mysterySet: 'sorrowful' as MysterySet,
  },
  {
    id: 'glorious',
    label: 'Glorious Mysteries',
    url: '/audio/glorious-rosary.mp3',
    mysterySet: 'glorious' as MysterySet,
  },
  {
    id: 'luminous',
    label: 'Luminous Mysteries',
    url: '/audio/luminous-rosary.mp3',
    mysterySet: 'luminous' as MysterySet,
  },
] as const

export const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'kn', label: 'Kannada' },
  { value: 'ml', label: 'Malayalam' },
  { value: 'ta', label: 'Tamil' },
] as const

export const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? ''
