import { ROSARY_MYSTERIES, type MysterySet } from '@/lib/constants'
import type { RosaryLang } from '@/lib/language'

export type { RosaryLang }

export type PrayerKey =
  | 'signOfCross'
  | 'creed'
  | 'ourFather'
  | 'hailMary'
  | 'gloryBe'
  | 'fatima'
  | 'hailHolyQueen'

export type StepKind = PrayerKey | 'mystery'
export type StepPhase = 'opening' | 'decade' | 'closing'
export type MatchMode = 'end' | 'start'

export interface PrayerContent {
  name: string
  text: string
  /** Spoken phrases that mark the end of this prayer. Lowercase, plain words. */
  anchors: string[]
  /** Short text shown as a listening hint. */
  hint: string
}

export type PrayerDefinition = Record<RosaryLang, PrayerContent>

export const PRAYERS: Record<PrayerKey, PrayerDefinition> = {
  signOfCross: {
    en: {
      name: 'Sign of the Cross',
      text: 'In the name of the Father, and of the Son, and of the Holy Spirit. Amen.',
      anchors: ['holy spirit'],
      hint: 'holy spirit',
    },
    ml: {
      name: 'കുരിശടയാളം',
      text: 'പിതാവിന്റെയും പുത്രന്റെയും പരിശുദ്ധാത്മാവിന്റെയും നാമത്തിൽ. ആമേൻ.',
      anchors: ['നാമത്തിൽ ആമേൻ', 'നാമത്തിൽ'],
      hint: 'നാമത്തിൽ ആമേൻ',
    },
  },
  creed: {
    en: {
      name: "Apostles' Creed",
      text: "I believe in God, the Father almighty, Creator of heaven and earth, and in Jesus Christ, his only Son, our Lord, who was conceived by the Holy Spirit, born of the Virgin Mary, suffered under Pontius Pilate, was crucified, died and was buried; he descended into hell; on the third day he rose again from the dead; he ascended into heaven, and is seated at the right hand of God the Father almighty; from there he will come to judge the living and the dead. I believe in the Holy Spirit, the holy catholic Church, the communion of saints, the forgiveness of sins, the resurrection of the body, and life everlasting. Amen.",
      anchors: ['life everlasting', 'everlasting life', 'everlasting amen'],
      hint: 'life everlasting',
    },
    ml: {
      name: 'വിശ്വാസപ്രമാണം',
      text: 'ഞാൻ സർവ്വശക്തനായ പിതാവായ ദൈവത്തിലും, ആകാശത്തിന്റെയും ഭൂമിയുടെയും സ്രഷ്ടാവിലും, അവന്റെ ഏകപുത്രനായ നമ്മുടെ കർത്താവായ യേശുക്രിസ്തുവിലും വിശ്വസിക്കുന്നു. അവൻ പരിശുദ്ധാത്മാവിനാൽ ഗർഭം ധരിക്കപ്പെട്ടു. കന്യകയായ മറിയത്തിൽ നിന്ന് ജനിച്ചു. പൊന്തിയോസ് പീലാത്തൊസിന്റെ കാലത്ത് പീഡിപ്പിക്കപ്പെട്ടു. കുരിശിൽ തറയ്ക്കപ്പെട്ടു. മരിച്ചു. അടക്കപ്പെട്ടു. മൂന്നാം ദിവസം മരിച്ചവരിൽ നിന്ന് ഉയിർത്തെഴുന്നേറ്റു. സ്വർഗ്ഗത്തിലേക്ക് ആരോഹണം ചെയ്തു. സർവ്വശക്തനായ പിതാവായ ദൈവത്തിന്റെ വലതുഭാഗത്ത് ഇരിക്കുന്നു. അവിടെനിന്ന് ജീവിക്കുന്നവരെയും മരിച്ചവരെയും ന്യായം വിധിക്കാൻ അവൻ വരും. ഞാൻ പരിശുദ്ധാത്മാവിലും, പരിശുദ്ധ സാർവ്വലൗകിക സഭയിലും, പുണ്യവാന്മാരുടെ സഹവാസത്തിലും, പാപങ്ങളുടെ മോചനത്തിലും, ശരീരത്തിന്റെ പുനരുത്ഥാനത്തിലും, നിത്യജീവനിലും വിശ്വസിക്കുന്നു. ആമേൻ.',
      anchors: ['നിത്യജീവനിലും'],
      hint: 'നിത്യജീവനിലും വിശ്വസിക്കുന്നു',
    },
  },
  ourFather: {
    en: {
      name: 'Our Father',
      text: 'Our Father, who art in heaven, hallowed be thy name; thy kingdom come, thy will be done on earth as it is in heaven. Give us this day our daily bread, and forgive us our trespasses, as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil. Amen.',
      anchors: ['deliver us from evil', 'from evil amen'],
      hint: 'deliver us from evil',
    },
    ml: {
      name: 'സ്വർഗ്ഗസ്ഥനായ ഞങ്ങളുടെ പിതാവ്',
      text: 'സ്വർഗ്ഗസ്ഥനായ ഞങ്ങളുടെ പിതാവേ, അവിടുത്തെ നാമം വിശുദ്ധീകരിക്കപ്പെടേണമേ. അവിടുത്തെ രാജ്യം വരേണമേ. അവിടുത്തെ ഇഷ്ടം സ്വർഗ്ഗത്തിലെപ്പോലെ ഭൂമിയിലും ആകേണമേ. ഞങ്ങളുടെ അനുദിന അപ്പം ഇന്ന് ഞങ്ങൾക്ക് നൽകേണമേ. ഞങ്ങളുടെ കടക്കാരോട് ഞങ്ങൾ ക്ഷമിക്കുന്നതുപോലെ ഞങ്ങളുടെ കടങ്ങൾ ഞങ്ങളോടും ക്ഷമിക്കേണമേ. ഞങ്ങളെ പരീക്ഷണത്തിൽ കൂട്ടരുതേ. തിന്മയിൽനിന്ന് ഞങ്ങളെ രക്ഷിക്കേണമേ. ആമേൻ.',
      anchors: ['രക്ഷിക്കേണമേ'],
      hint: 'ഞങ്ങളെ രക്ഷിക്കേണമേ',
    },
  },
  hailMary: {
    en: {
      name: 'Hail Mary',
      text: 'Hail Mary, full of grace, the Lord is with thee. Blessed art thou among women, and blessed is the fruit of thy womb, Jesus. Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.',
      anchors: ['of our death'],
      hint: 'hour of our death',
    },
    ml: {
      name: 'നന്മ നിറഞ്ഞ മറിയം',
      text: 'നന്മ നിറഞ്ഞ മറിയമേ, സ്വസ്തി. കർത്താവ് അവിടുത്തോടുകൂടെ. സ്ത്രീകളിൽ അവിടുന്ന് അനുഗൃഹീതയാകുന്നു. അവിടുത്തെ ഉദരഫലമായ യേശു അനുഗൃഹീതനാകുന്നു. പരിശുദ്ധ മറിയമേ, ദൈവമാതാവേ, പാപികളായ ഞങ്ങൾക്കുവേണ്ടി ഇപ്പോഴും ഞങ്ങളുടെ മരണസമയത്തും കർത്താവായ ദൈവത്തോട് അപേക്ഷിക്കേണമേ. ആമേൻ.',
      anchors: ['മരണസമയത്തും', 'അപേക്ഷിക്കേണമേ'],
      hint: 'മരണസമയത്തും അപേക്ഷിക്കേണമേ',
    },
  },
  gloryBe: {
    en: {
      name: 'Glory Be',
      text: 'Glory be to the Father, and to the Son, and to the Holy Spirit. As it was in the beginning, is now, and ever shall be, world without end. Amen.',
      anchors: ['world without end'],
      hint: 'world without end',
    },
    ml: {
      name: 'ത്രിത്വസ്തുതി',
      text: 'പിതാവിനും പുത്രനും പരിശുദ്ധാത്മാവിനും മഹത്വം. ആദിയിൽ ആയിരുന്നതുപോലെ ഇപ്പോഴും എന്നേക്കും ആയിരിക്കട്ടെ. ആമേൻ.',
      anchors: ['ആയിരിക്കട്ടെ'],
      hint: 'എന്നേക്കും ആയിരിക്കട്ടെ',
    },
  },
  fatima: {
    en: {
      name: 'Fatima Prayer',
      text: 'O my Jesus, forgive us our sins, save us from the fires of hell; lead all souls to heaven, especially those in most need of thy mercy. Amen.',
      anchors: ['need of thy mercy', 'need of your mercy', 'in most need'],
      hint: 'most need of thy mercy',
    },
    ml: {
      name: 'ഫാത്തിമ പ്രാർത്ഥന',
      text: 'എന്റെ യേശുവേ, ഞങ്ങളുടെ പാപങ്ങൾ ക്ഷമിക്കേണമേ. നരകാഗ്നിയിൽനിന്ന് ഞങ്ങളെ രക്ഷിക്കേണമേ. എല്ലാ ആത്മാക്കളെയും സ്വർഗ്ഗത്തിലേക്ക് നയിക്കേണമേ. അവിടുത്തെ കാരുണ്യത്തിന് ഏറ്റവും ആവശ്യമുള്ളവരെ പ്രത്യേകം നയിക്കേണമേ. ആമേൻ.',
      anchors: ['പ്രത്യേകം നയിക്കേണമേ', 'ആവശ്യമുള്ളവരെ'],
      hint: 'പ്രത്യേകം നയിക്കേണമേ',
    },
  },
  hailHolyQueen: {
    en: {
      name: 'Hail Holy Queen',
      text: 'Hail, Holy Queen, Mother of mercy, our life, our sweetness, and our hope. To thee do we cry, poor banished children of Eve. To thee do we send up our sighs, mourning and weeping in this valley of tears. Turn then, most gracious advocate, thine eyes of mercy toward us; and after this our exile show unto us the blessed fruit of thy womb, Jesus. O clement, O loving, O sweet Virgin Mary. Pray for us, O holy Mother of God, that we may be made worthy of the promises of Christ. Amen.',
      anchors: ['promises of christ', 'worthy of the promises'],
      hint: 'promises of Christ',
    },
    ml: {
      name: 'സ്വസ്തി പരിശുദ്ധ റാണി',
      text: 'സ്വസ്തി പരിശുദ്ധ റാണിയേ, കാരുണ്യത്തിന്റെ മാതാവേ, ഞങ്ങളുടെ ജീവനേ, ഞങ്ങളുടെ മാധുര്യമേ, ഞങ്ങളുടെ പ്രത്യാശേ, സ്വസ്തി. ഹവയുടെ പുത്രിമാരായ പ്രവാസികളായ ഞങ്ങൾ അവിടുത്തോട് നിലവിളിക്കുന്നു. കണ്ണീരുതട്ടിൽ കരഞ്ഞും വിലപിച്ചും ഞങ്ങൾ അവിടുത്തോട് നിശ്വാസം അയക്കുന്നു. ആകയാൽ ഞങ്ങളുടെ മധ്യസ്ഥയേ, കാരുണ്യത്തിന്റെ കണ്ണുകൾ ഞങ്ങളിലേക്ക് തിരിക്കേണമേ. ഈ പ്രവാസത്തിനുശേഷം അവിടുത്തെ ഉദരഫലമായ യേശുവിനെ ഞങ്ങൾക്ക് കാണിച്ചു തരേണമേ. ദയാലുവായ യേശുവേ, മധുരമായ മറിയമേ, പരിശുദ്ധ കന്യകമാരേ, അനുഗ്രഹിക്കപ്പെട്ടവളായ ദൈവമാതാവേ, ഞങ്ങൾക്കുവേണ്ടി അപേക്ഷിക്കേണമേ. ക്രിസ്തുവിന്റെ വാഗ്ദാനങ്ങൾക്ക് ഞങ്ങളെ യോഗ്യരാക്കേണമേ. ആമേൻ.',
      anchors: ['യോഗ്യരാക്കേണമേ', 'വാഗ്ദാനങ്ങൾക്ക് ഞങ്ങളെ'],
      hint: 'ഞങ്ങളെ യോഗ്യരാക്കേണമേ',
    },
  },
}

const MYSTERY_START: Record<RosaryLang, { anchors: string[]; hint: string }> = {
  en: { anchors: ['our father'], hint: 'Our Father' },
  ml: {
    anchors: ['സ്വർഗ്ഗസ്ഥനായ ഞങ്ങളുടെ പിതാവേ', 'ഞങ്ങളുടെ പിതാവേ'],
    hint: 'സ്വർഗ്ഗസ്ഥനായ ഞങ്ങളുടെ പിതാവേ',
  },
}

export interface RosaryStep {
  id: string
  kind: StepKind
  phase: StepPhase
  title: string
  subtitle: string
  mysteryIndex: number | null
  decadeIndex: number | null
  prayer: PrayerContent | null
  /** Phrases that advance this step when heard. */
  anchors: string[]
  /** 'end' matches the end of a prayer. 'start' matches the start of the next prayer (mystery announcements). */
  matchMode: MatchMode
  hint: string
}

/**
 * Build the full Rosary: opening prayers, five decades, and closing prayers.
 * Each step advances by tap or by voice.
 */
export function buildRosarySteps(mysterySet: MysterySet, lang: RosaryLang = 'en'): RosaryStep[] {
  const mysteries = ROSARY_MYSTERIES[mysterySet]
  const mysteryNames = lang === 'ml' ? mysteries.mysteriesMl : mysteries.mysteries
  const openingLabel = lang === 'ml' ? 'ആരംഭ പ്രാർത്ഥനകൾ' : 'Opening prayers'
  const closingLabel = lang === 'ml' ? 'സമാപന പ്രാർത്ഥനകൾ' : 'Closing prayers'
  const steps: RosaryStep[] = []

  function addPrayer(
    key: PrayerKey,
    phase: StepPhase,
    subtitle: string,
    extra?: { title?: string; mysteryIndex?: number; decadeIndex?: number },
  ) {
    const prayer = PRAYERS[key][lang]
    steps.push({
      id: `${key}-${steps.length}`,
      kind: key,
      phase,
      title: extra?.title ?? prayer.name,
      subtitle,
      mysteryIndex: extra?.mysteryIndex ?? null,
      decadeIndex: extra?.decadeIndex ?? null,
      prayer,
      anchors: prayer.anchors,
      matchMode: 'end',
      hint: prayer.hint,
    })
  }

  function hailMaryTitle(index: number, total: number): string {
    return lang === 'ml'
      ? `${PRAYERS.hailMary.ml.name} ${index} / ${total}`
      : `Hail Mary ${index} of ${total}`
  }

  // Opening
  addPrayer('signOfCross', 'opening', openingLabel)
  addPrayer('creed', 'opening', openingLabel)
  addPrayer('ourFather', 'opening', openingLabel)
  for (let i = 1; i <= 3; i++) {
    addPrayer('hailMary', 'opening', openingLabel, { title: hailMaryTitle(i, 3) })
  }
  addPrayer('gloryBe', 'opening', openingLabel)

  // Five decades
  for (let d = 0; d < 5; d++) {
    const decadeSubtitle = mysteryNames[d]
    const mysteryStart = MYSTERY_START[lang]
    steps.push({
      id: `mystery-${d}`,
      kind: 'mystery',
      phase: 'decade',
      title: mysteryNames[d],
      subtitle: lang === 'ml' ? `രഹസ്യം ${d + 1} / 5` : `Mystery ${d + 1} of 5`,
      mysteryIndex: d,
      decadeIndex: d,
      prayer: null,
      anchors: mysteryStart.anchors,
      matchMode: 'start',
      hint: mysteryStart.hint,
    })
    addPrayer('ourFather', 'decade', decadeSubtitle, { decadeIndex: d, mysteryIndex: d })
    for (let i = 1; i <= 10; i++) {
      addPrayer('hailMary', 'decade', decadeSubtitle, {
        title: hailMaryTitle(i, 10),
        decadeIndex: d,
        mysteryIndex: d,
      })
    }
    addPrayer('gloryBe', 'decade', decadeSubtitle, { decadeIndex: d, mysteryIndex: d })
    addPrayer('fatima', 'decade', decadeSubtitle, { decadeIndex: d, mysteryIndex: d })
  }

  // Closing
  addPrayer('hailHolyQueen', 'closing', closingLabel)
  addPrayer('signOfCross', 'closing', closingLabel)

  return steps
}

/** One short sentence for each mystery, for children's mode. */
export const CHILD_NOTES: Record<RosaryLang, Record<MysterySet, string[]>> = {
  en: {
    joyful: [
      'The angel tells Mary she will be the mother of Jesus.',
      'Mary visits her cousin Elizabeth to help her.',
      'Baby Jesus is born in Bethlehem.',
      'Mary and Joseph bring baby Jesus to the temple.',
      'Mary and Joseph find young Jesus in the temple.',
    ],
    sorrowful: [
      'Jesus prays to his Father in the garden.',
      'Soldiers hurt Jesus at the pillar.',
      'Soldiers put a crown of thorns on Jesus.',
      'Jesus carries the heavy cross.',
      'Jesus dies on the cross for us.',
    ],
    glorious: [
      'Jesus rises from the dead.',
      'Jesus goes back to heaven.',
      'The Holy Spirit comes to Mary and the apostles.',
      'Mary is taken to heaven with body and soul.',
      'Mary is crowned Queen of heaven.',
    ],
    luminous: [
      'John baptizes Jesus in the river Jordan.',
      'Jesus turns water into wine at a wedding.',
      "Jesus tells everyone about God's kingdom.",
      'Jesus shines with light on the mountain.',
      'Jesus gives us the Eucharist at the Last Supper.',
    ],
  },
  ml: {
    joyful: [
      'യേശുവിന്റെ അമ്മയാകുമെന്ന് മാലാഖ മറിയത്തോട് പറയുന്നു.',
      'സഹായിക്കാൻ മറിയം ബന്ധുവായ എലിസബത്തിനെ സന്ദർശിക്കുന്നു.',
      'കുഞ്ഞു യേശു ബേത്ലഹേമിൽ ജനിക്കുന്നു.',
      'മറിയവും യോസേഫും കുഞ്ഞു യേശുവിനെ ദേവാലയത്തിൽ കൊണ്ടുവരുന്നു.',
      'യുവാവായ യേശുവിനെ മറിയവും യോസേഫും ദേവാലയത്തിൽ കണ്ടെത്തുന്നു.',
    ],
    sorrowful: [
      'യേശു തോട്ടത്തിൽ പിതാവിനോട് പ്രാർത്ഥിക്കുന്നു.',
      'സൈനികർ യേശുവിനെ സ്തംഭത്തിൽ കെട്ടി ദ്രോഹിക്കുന്നു.',
      'സൈനികർ യേശുവിന്റെ തലയിൽ മുൾക്കിരീടം വയ്ക്കുന്നു.',
      'യേശു കനമുള്ള കുരിശ് ചുമക്കുന്നു.',
      'യേശു നമുക്കുവേണ്ടി കുരിശിൽ മരിക്കുന്നു.',
    ],
    glorious: [
      'യേശു മരണത്തിൽ നിന്ന് ഉയിർത്തെഴുന്നേൽക്കുന്നു.',
      'യേശു തിരികെ സ്വർഗ്ഗത്തിലേക്ക് പോകുന്നു.',
      'പരിശുദ്ധാത്മാവ് മറിയത്തിനും അപ്പോസ്തലന്മാർക്കും വരുന്നു.',
      'മറിയത്തെ ശരീരത്തോടെ സ്വർഗ്ഗത്തിലേക്ക് എടുക്കുന്നു.',
      'മറിയത്തെ സ്വർഗ്ഗത്തിന്റെ രാജ്ഞിയായി കിരീടമണിയിക്കുന്നു.',
    ],
    luminous: [
      'യോർദ്ദാൻ നദിയിൽ യോഹന്നാൻ യേശുവിനെ ജ്ഞാനസ്നാനം ചെയ്യിക്കുന്നു.',
      'വിവാഹത്തിൽ യേശു വെള്ളം വീഞ്ഞാക്കി മാറ്റുന്നു.',
      'ദൈവരാജ്യത്തെക്കുറിച്ച് യേശു എല്ലാവരോടും പറയുന്നു.',
      'മലയിൽ യേശു വെളിച്ചത്തോടെ തിളങ്ങുന്നു.',
      'അന്ത്യ അത്താഴത്തിൽ യേശു നമുക്ക് കൂദാശ നൽകുന്നു.',
    ],
  },
}

/** Standard mysteries for each day of the week. */
export function getTodayMysterySet(date: Date = new Date()): MysterySet {
  switch (date.getDay()) {
    case 0:
      return 'glorious' // Sunday
    case 1:
      return 'joyful' // Monday
    case 2:
      return 'sorrowful' // Tuesday
    case 3:
      return 'glorious' // Wednesday
    case 4:
      return 'luminous' // Thursday
    case 5:
      return 'sorrowful' // Friday
    default:
      return 'joyful' // Saturday
  }
}

export function normalizeTranscript(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function matchesAnchor(transcript: string, anchors: string[]): boolean {
  const normalized = normalizeTranscript(transcript)
  if (!normalized) return false
  return anchors.some((anchor) => {
    const target = normalizeTranscript(anchor)
    return target.length > 0 && normalized.includes(target)
  })
}

export interface PrayerToken {
  /** Text as it appears in the prayer, including punctuation. */
  text: string
  /** Word number for highlighting, or null for whitespace. */
  wordIndex: number | null
}

export function tokenizePrayerText(text: string): PrayerToken[] {
  const tokens: PrayerToken[] = []
  let wordIndex = 0
  for (const chunk of text.split(/(\s+)/)) {
    if (!chunk) continue
    if (/^\s+$/.test(chunk) || !normalizeWord(chunk)) {
      tokens.push({ text: chunk, wordIndex: null })
      continue
    }
    tokens.push({ text: chunk, wordIndex })
    wordIndex++
  }
  return tokens
}

const WORD_EQUIVALENTS: Record<string, string> = {
  thee: 'the',
  thy: 'the',
  thou: 'you',
  art: 'are',
  hale: 'hail',
  hollowed: 'hallowed',
}

function normalizeWord(raw: string): string {
  return raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}]/gu, '')
}

function canonicalWord(word: string): string {
  return WORD_EQUIVALENTS[word] ?? word
}

function withinEditDistance(a: string, b: string, max: number): boolean {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > max) return false
  let previous = new Array<number>(b.length + 1)
  let current = new Array<number>(b.length + 1)
  for (let j = 0; j <= b.length; j++) previous[j] = j
  for (let i = 1; i <= a.length; i++) {
    current[0] = i
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
      if (current[j] < rowMin) rowMin = current[j]
    }
    if (rowMin > max) return false
    const swap = previous
    previous = current
    current = swap
  }
  return previous[b.length] <= max
}

/** True when a heard word matches a written word, allowing small speech-recognition errors. */
export function wordsMatch(heard: string, written: string): boolean {
  const a = canonicalWord(heard)
  const b = canonicalWord(written)
  if (!a || !b) return false
  if (a === b) return true
  const longest = Math.max(a.length, b.length)
  const max = longest <= 3 ? 0 : longest <= 6 ? 1 : 2
  if (max === 0) return false
  return withinEditDistance(a, b, max)
}

/**
 * Return the indexes of written words that have been spoken.
 * Handles small recognition errors and words that the recognizer skipped.
 */
export function alignSpokenWords(tokens: PrayerToken[], heard: string): Set<number> {
  const highlighted = new Set<number>()
  const target: string[] = []
  for (const token of tokens) {
    if (token.wordIndex !== null) target[token.wordIndex] = normalizeWord(token.text)
  }
  const spoken = heard
    .split(/\s+/)
    .map(normalizeWord)
    .filter(Boolean)
  let pointer = 0
  for (const word of spoken) {
    if (pointer >= target.length) break
    const limit = Math.min(target.length, pointer + 5)
    for (let p = pointer; p < limit; p++) {
      if (wordsMatch(word, target[p])) {
        for (let k = pointer; k <= p; k++) highlighted.add(k)
        pointer = p + 1
        break
      }
    }
  }
  return highlighted
}
