export type PrayerId =
  | 'rosary'
  | 'divineMercy'
  | 'perpetualHelp'
  | 'stAnthony'
  | 'sacredHeart'
  | 'holySpirit'
  | 'stJude'
  | 'velankanni'

export interface LocalizedText {
  en: string
  ml: string
}

export interface NovenaContent {
  id: PrayerId
  kind: 'novena'
  name: LocalizedText
  intro: LocalizedText
  prayer: LocalizedText
}

export interface PrayerOption {
  id: PrayerId
  kind: 'rosary' | 'novena'
  name: LocalizedText
}

export const NOVENA_DAYS = 9

export const NOVENAS: NovenaContent[] = [
  {
    id: 'divineMercy',
    kind: 'novena',
    name: { en: 'Divine Mercy Novena', ml: 'ദിവ്യകാരുണ്യ നൊവേന' },
    intro: {
      en: 'Pray this prayer on nine days. Trust in the mercy of God.',
      ml: 'ഒമ്പത് ദിവസം ഈ പ്രാർത്ഥന ചൊല്ലുക. ദൈവത്തിന്റെ കരുണയിൽ ഭരമേൽപ്പിക്കുക.',
    },
    prayer: {
      en: "Eternal Father, I offer you the Body and Blood, Soul and Divinity of your dearly beloved Son, our Lord Jesus Christ, in atonement for our sins and those of the whole world. For the sake of his sorrowful Passion, have mercy on us and on the whole world. Amen.",
      ml: 'നിത്യപിതാവേ, ഞങ്ങളുടെയും ലോകമെമ്പാടുമുള്ളവരുടെയും പാപങ്ങളുടെ പരിഹാരമായി, അവിടുത്തെ പ്രിയപുത്രനായ കർത്താവായ യേശുക്രിസ്തുവിന്റെ തിരുശരീരവും തിരുരക്തവും ആത്മാവും ദൈവത്വവും അവിടുത്തേക്ക് സമർപ്പിക്കുന്നു. അവന്റെ ദുഃഖാർത്തമായ പീഡനങ്ങളെപ്രതി, ഞങ്ങളിലും ലോകമെമ്പാടുമുള്ളവരിലും കരുണയുണ്ടാകണമേ. ആമേൻ.',
    },
  },
  {
    id: 'perpetualHelp',
    kind: 'novena',
    name: { en: 'Our Lady of Perpetual Help', ml: 'നിത്യസഹായ മാതാവ്' },
    intro: {
      en: 'Ask Mary for help in every need on nine days.',
      ml: 'എല്ലാ ആവശ്യങ്ങളിലും സഹായത്തിനായി ഒമ്പത് ദിവസം മറിയത്തോട് അപേക്ഷിക്കുക.',
    },
    prayer: {
      en: 'O Mother of Perpetual Help, you are the refuge of sinners and the hope of the dying. Look on me with kindness and help me in every need. Never let me be separated from your Son, Jesus. Amen.',
      ml: 'നിത്യസഹായ മാതാവേ, നിങ്ങൾ പാപികളുടെ അഭയവും മരിക്കുന്നവരുടെ പ്രത്യാശയുമാണ്. ദയയോടെ എന്നിലേക്ക് നോക്കി എന്റെ എല്ലാ ആവശ്യങ്ങളിലും സഹായിക്കണമേ. നിങ്ങളുടെ പുത്രനായ യേശുവിൽ നിന്ന് എന്നെ ഒരിക്കലും അകറ്റരുതേ. ആമേൻ.',
    },
  },
  {
    id: 'stAnthony',
    kind: 'novena',
    name: { en: 'St. Anthony Novena', ml: 'വിശുദ്ധ അന്തോണീസ് നൊവേന' },
    intro: {
      en: 'Ask St. Anthony to pray with you on nine days.',
      ml: 'ഒമ്പത് ദിവസം വിശുദ്ധ അന്തോണീസിനോട് പ്രാർത്ഥിക്കാൻ അപേക്ഷിക്കുക.',
    },
    prayer: {
      en: "O glorious St. Anthony, you are a powerful helper in need. I ask you to pray for me and for all who call on you. Help me to seek God's will in my life. Amen.",
      ml: 'മഹത്വമുള്ള വിശുദ്ധ അന്തോണീസേ, ആവശ്യസമയത്ത് കരുത്തുള്ള സഹായിയാണ് നിങ്ങൾ. നിങ്ങളെ വിളിക്കുന്ന എനിക്കുവേണ്ടിയും എല്ലാവർക്കുവേണ്ടിയും പ്രാർത്ഥിക്കണമേ. ദൈവത്തിന്റെ ഇഷ്ടം എന്റെ ജീവിതത്തിൽ കണ്ടെത്താൻ സഹായിക്കണമേ. ആമേൻ.',
    },
  },
  {
    id: 'sacredHeart',
    kind: 'novena',
    name: { en: 'Sacred Heart Novena', ml: 'തിരുഹൃദയ നൊവേന' },
    intro: {
      en: 'Pray to the Sacred Heart of Jesus on nine days.',
      ml: 'ഒമ്പത് ദിവസം യേശുവിന്റെ തിരുഹൃദയത്തോട് പ്രാർത്ഥിക്കുക.',
    },
    prayer: {
      en: 'O Sacred Heart of Jesus, full of love for us, make our hearts like yours. Help us to love God and our neighbour. We place our trust in you. Amen.',
      ml: 'യേശുവിന്റെ തിരുഹൃദയമേ, ഞങ്ങളോടുള്ള സ്നേഹത്താൽ നിറഞ്ഞവനേ, ഞങ്ങളുടെ ഹൃദയങ്ങളെ അവിടുത്തെ ഹൃദയം പോലെ ആക്കണമേ. ദൈവത്തെയും സഹജീവികളെയും സ്നേഹിക്കാൻ ഞങ്ങളെ സഹായിക്കണമേ. ഞങ്ങളുടെ പ്രത്യാശ അവിടുത്തെയിൽ വെക്കുന്നു. ആമേൻ.',
    },
  },
  {
    id: 'holySpirit',
    kind: 'novena',
    name: { en: 'Holy Spirit Novena', ml: 'പരിശുദ്ധാത്മാവ് നൊവേന' },
    intro: {
      en: 'Ask the Holy Spirit for light and strength on nine days.',
      ml: 'വെളിച്ചത്തിനും ശക്തിക്കുമായി ഒമ്പത് ദിവസം പരിശുദ്ധാത്മാവിനോട് അപേക്ഷിക്കുക.',
    },
    prayer: {
      en: 'Come, Holy Spirit, fill the hearts of your faithful and kindle in them the fire of your love. Send out your Spirit and they shall be created, and you shall renew the face of the earth. Amen.',
      ml: 'പരിശുദ്ധാത്മാവേ വരണമേ. അവിടുത്തെ വിശ്വാസികളുടെ ഹൃദയങ്ങളെ നിറക്കുകയും അവരിൽ അവിടുത്തെ സ്നേഹത്തിന്റെ അഗ്നി ജ്വലിപ്പിക്കുകയും ചെയ്യണമേ. അവിടുത്തെ ആത്മാവിനെ അയക്കുക, അവർ സൃഷ്ടിക്കപ്പെടും. ഭൂമിയുടെ മുഖം അവിടുന്ന് പുതുക്കും. ആമേൻ.',
    },
  },
  {
    id: 'stJude',
    kind: 'novena',
    name: { en: 'St. Jude Novena', ml: 'വിശുദ്ധ യൂദാ തദേവൂസ് നൊവേന' },
    intro: {
      en: 'Ask St. Jude to pray with you in times of need.',
      ml: 'ആവശ്യസമയത്ത് പ്രാർത്ഥിക്കാൻ വിശുദ്ധ യൂദാ തദേവൂസിനോട് അപേക്ഷിക്കുക.',
    },
    prayer: {
      en: 'O glorious St. Jude, faithful servant and friend of Jesus, the Church honours you and calls on you in times of need. Pray for me and for all who ask for your help. Amen.',
      ml: 'മഹത്വമുള്ള വിശുദ്ധ യൂദാ തദേവൂസേ, യേശുവിന്റെ വിശ്വസ്ത ദാസനും സ്നേഹിതനുമായ നിങ്ങളെ സഭ ബഹുമാനിക്കുകയും ആവശ്യസമയത്ത് വിളിക്കുകയും ചെയ്യുന്നു. എനിക്കുവേണ്ടിയും സഹായം തേടുന്ന എല്ലാവർക്കുവേണ്ടിയും പ്രാർത്ഥിക്കണമേ. ആമേൻ.',
    },
  },
  {
    id: 'velankanni',
    kind: 'novena',
    name: { en: 'Our Lady of Good Health, Velankanni', ml: 'വേളാങ്കണ്ണി മാതാവ്' },
    intro: {
      en: 'Pray to Our Lady of Good Health for healing and peace on nine days.',
      ml: 'സൗഖ്യത്തിനും സമാധാനത്തിനുമായി ഒമ്പത് ദിവസം നല്ല ആരോഗ്യത്തിന്റെ മാതാവിനോട് പ്രാർത്ഥിക്കുക.',
    },
    prayer: {
      en: 'O Mary, Our Lady of Good Health, you care for the sick and the suffering. Watch over us and our families. Ask your Son Jesus to heal us and give us peace. Amen.',
      ml: 'നല്ല ആരോഗ്യത്തിന്റെ മാതാവായ മറിയമേ, രോഗികളെയും ദുഃഖിതരെയും നിങ്ങൾ സംരക്ഷിക്കുന്നു. ഞങ്ങളെയും ഞങ്ങളുടെ കുടുംബങ്ങളെയും കാത്തുരക്ഷിക്കണമേ. ഞങ്ങളെ സുഖപ്പെടുത്തി സമാധാനം നൽകാൻ നിങ്ങളുടെ പുത്രനായ യേശുവിനോട് അപേക്ഷിക്കണമേ. ആമേൻ.',
    },
  },
]

export const PRAYER_OPTIONS: PrayerOption[] = [
  { id: 'rosary', kind: 'rosary', name: { en: 'Holy Rosary', ml: 'ജപമാല' } },
  ...NOVENAS,
]

const CHOICES_KEY = 'prayer-choices'

export function loadPrayerChoices(): PrayerId[] {
  try {
    const raw = localStorage.getItem(CHOICES_KEY)
    if (!raw) return ['rosary']
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return ['rosary']
    const valid = parsed.filter(
      (id): id is PrayerId => typeof id === 'string' && PRAYER_OPTIONS.some((p) => p.id === id),
    )
    return valid.length > 0 ? valid : ['rosary']
  } catch {
    return ['rosary']
  }
}

export function savePrayerChoices(ids: PrayerId[]) {
  try {
    localStorage.setItem(CHOICES_KEY, JSON.stringify(ids))
  } catch {
    // Storage is not available.
  }
}
