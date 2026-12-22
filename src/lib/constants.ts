export const ROSARY_MYSTERIES = {
  joyful: {
    title: 'Joyful Mysteries',
    titleMl: 'സന്തോഷത്തിന്റെ രഹസ്യങ്ങൾ',
    mysteries: [
      'The Annunciation',
      'The Visitation',
      'The Nativity',
      'The Presentation',
      'Finding Jesus in the Temple',
    ],
    mysteriesMl: [
      'മംഗളവാർത്ത അറിയിക്കൽ',
      'മറിയത്തിന്റെ സന്ദർശനം',
      'യേശുവിന്റെ ജനനം',
      'യേശുവിനെ ദേവാലയത്തിൽ സമർപ്പിക്കൽ',
      'ദേവാലയത്തിൽ യേശുവിനെ കണ്ടെത്തൽ',
    ],
  },
  sorrowful: {
    title: 'Sorrowful Mysteries',
    titleMl: 'ദുഃഖത്തിന്റെ രഹസ്യങ്ങൾ',
    mysteries: [
      'The Agony in the Garden',
      'The Scourging at the Pillar',
      'The Crowning with Thorns',
      'The Carrying of the Cross',
      'The Crucifixion',
    ],
    mysteriesMl: [
      'തോട്ടത്തിലെ വേദന',
      'സ്തംഭത്തിൽ അടിക്കപ്പെടൽ',
      'മുൾക്കിരീടം അണിയിക്കൽ',
      'കുരിശ് ചുമക്കൽ',
      'കുരിശിലെ മരണം',
    ],
  },
  glorious: {
    title: 'Glorious Mysteries',
    titleMl: 'മഹത്വത്തിന്റെ രഹസ്യങ്ങൾ',
    mysteries: [
      'The Resurrection',
      'The Ascension',
      'The Descent of the Holy Spirit',
      'The Assumption',
      'The Coronation of Mary',
    ],
    mysteriesMl: [
      'ഉയിർപ്പ്',
      'സ്വർഗ്ഗാരോഹണം',
      'പരിശുദ്ധാത്മാവിന്റെ അവതരണം',
      'മറിയത്തിന്റെ സ്വർഗ്ഗാരോപണം',
      'മറിയത്തിന്റെ കിരീടധാരണം',
    ],
  },
  luminous: {
    title: 'Luminous Mysteries',
    titleMl: 'വെളിച്ചത്തിന്റെ രഹസ്യങ്ങൾ',
    mysteries: [
      'The Baptism of Jesus',
      'The Wedding at Cana',
      'The Proclamation of the Kingdom',
      'The Transfiguration',
      'The Institution of the Eucharist',
    ],
    mysteriesMl: [
      'യേശുവിന്റെ ജ്ഞാനസ്നാനം',
      'കാനായിലെ വിവാഹം',
      'ദൈവരാജ്യത്തിന്റെ പ്രഘോഷണം',
      'രൂപാന്തരീകരണം',
      'കൂദാശയുടെ സ്ഥാപനം',
    ],
  },
} as const

export type MysterySet = keyof typeof ROSARY_MYSTERIES

export const MYSTERY_ORDER: MysterySet[] = ['joyful', 'sorrowful', 'glorious', 'luminous']

export const GUIDED_AUDIO_OPTIONS = [
  { id: 'joyful', url: '/audio/joyful-rosary.mp3', mysterySet: 'joyful' as MysterySet },
  { id: 'sorrowful', url: '/audio/sorrowful-rosary.mp3', mysterySet: 'sorrowful' as MysterySet },
  { id: 'glorious', url: '/audio/glorious-rosary.mp3', mysterySet: 'glorious' as MysterySet },
  { id: 'luminous', url: '/audio/luminous-rosary.mp3', mysterySet: 'luminous' as MysterySet },
] as const

export const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'kn', label: 'Kannada' },
  { value: 'ml', label: 'Malayalam' },
  { value: 'ta', label: 'Tamil' },
] as const

export const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? ''
