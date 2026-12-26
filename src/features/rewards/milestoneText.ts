import type { MilestoneId } from '@/features/rewards/log'

interface MilestoneText {
  name: string
  reference: string
  /** Malayalam has no verses until the text comes from a published Bible. */
  verse?: string
}

/** English verses: Douay-Rheims Bible (public domain). */
export const MILESTONE_TEXT: Record<'en' | 'ml', Record<MilestoneId, MilestoneText>> = {
  en: {
    firstRosary: {
      name: 'First Rosary',
      reference: '1 Thessalonians 5:17',
      verse: 'Pray without ceasing.',
    },
    fourSets: {
      name: 'All four sets of mysteries',
      reference: 'Luke 2:19',
      verse: 'But Mary kept all these words, pondering them in her heart.',
    },
    firstNovena: {
      name: 'First novena finished',
      reference: 'Acts 1:14',
      verse: 'All these were persevering with one mind in prayer.',
    },
    rosary10: {
      name: '10 Rosaries',
      reference: 'Romans 12:12',
      verse: 'Rejoicing in hope. Patient in tribulation. Instant in prayer.',
    },
    rosary50: {
      name: '50 Rosaries',
      reference: 'Luke 1:46',
      verse: 'My soul doth magnify the Lord.',
    },
    rosary150: {
      name: '150 Rosaries',
      reference: 'Psalm 34:1',
      verse: 'I will bless the Lord at all times, his praise shall be always in my mouth.',
    },
  },
  ml: {
    firstRosary: { name: 'ആദ്യ ജപമാല', reference: '1 തെസലോനിക്കാ 5:17' },
    fourSets: { name: 'നാല് രഹസ്യക്കൂട്ടങ്ങളും', reference: 'ലൂക്കാ 2:19' },
    firstNovena: { name: 'ആദ്യ നൊവേന പൂർത്തിയായി', reference: 'അപ്പസ്തോല പ്രവർത്തനങ്ങൾ 1:14' },
    rosary10: { name: '10 ജപമാലകൾ', reference: 'റോമാ 12:12' },
    rosary50: { name: '50 ജപമാലകൾ', reference: 'ലൂക്കാ 1:46' },
    rosary150: { name: '150 ജപമാലകൾ', reference: 'സങ്കീർത്തനങ്ങൾ 34:1' },
  },
}
