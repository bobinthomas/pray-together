import { BackLink } from '@/components/BackLink'
import { useLang } from '@/lib/language'

interface PolicySection {
  title: string
  text?: string
  items?: string[]
}

const POLICY: Record<'en' | 'ml', { title: string; updated: string; sections: PolicySection[] }> = {
  en: {
    title: 'Privacy Policy',
    updated: 'Last updated: December 2026',
    sections: [
      {
        title: 'Overview',
        text: 'PrayTogether ("we") helps Catholics and Christians connect for communal prayer. We respect your privacy and handle personal data in accordance with applicable laws, including India\'s Digital Personal Data Protection Act (DPDP).',
      },
      {
        title: 'Data we collect',
        items: [
          'Account information: the name and email address of your Google account, the display name you choose, your time zone, and your parish (optional)',
          'Group membership and prayer session participation',
          'Prayer intentions (anonymous intentions do not reveal your identity to other members)',
          'Prayers you finish while your prayer garden is on: which Rosary or novena day, the date and time, and the live session if you prayed in one',
          'Notification preferences and push subscription tokens',
        ],
      },
      {
        title: 'How we use data',
        items: [
          'To connect you with prayer groups and sessions',
          'To send session reminders and daily Rosary prompts you opt into',
          'To show you your own prayer garden. Other members cannot see it',
          'To maintain community safety through reporting and moderation',
        ],
      },
      {
        title: 'Data sharing',
        text: 'We do not sell your data. You sign in with Google, which tells us your name and email address. The app, its database and the live audio rooms run on Cloudflare, which handles data only as needed to provide the service. If you turn on reminders, they reach your phone, encrypted, through the push service of your browser, such as Google, Apple, Microsoft or Mozilla.',
      },
      {
        title: 'Your rights',
        text: 'You may request access, correction, or deletion of your account data by contacting us. You can delete prayer intentions you posted and leave groups at any time. You can turn off your prayer garden and delete your prayer history in Profile.',
      },
      { title: 'Contact', text: 'For privacy inquiries: privacy@praytogether.app' },
    ],
  },
  ml: {
    title: 'സ്വകാര്യതാ നയം',
    updated: 'അവസാനം പുതുക്കിയത്: ഡിസംബർ 2026',
    sections: [
      {
        title: 'ചുരുക്കം',
        text: 'ഒരുമിച്ച് പ്രാർത്ഥിക്കാൻ കത്തോലിക്കരെയും ക്രിസ്ത്യാനികളെയും PrayTogether ("ഞങ്ങൾ") സഹായിക്കുന്നു. ഞങ്ങൾ നിങ്ങളുടെ സ്വകാര്യതയെ മാനിക്കുന്നു. ഇന്ത്യയുടെ ഡിജിറ്റൽ വ്യക്തിഗത ഡാറ്റാ സംരക്ഷണ നിയമം (DPDP) ഉൾപ്പെടെയുള്ള ബാധകമായ നിയമങ്ങൾ അനുസരിച്ചാണ് വ്യക്തിഗത വിവരങ്ങൾ കൈകാര്യം ചെയ്യുന്നത്.',
      },
      {
        title: 'ഞങ്ങൾ ശേഖരിക്കുന്ന വിവരങ്ങൾ',
        items: [
          'അക്കൗണ്ട് വിവരങ്ങൾ: നിങ്ങളുടെ Google അക്കൗണ്ടിലെ പേരും ഇമെയിലും, നിങ്ങൾ തിരഞ്ഞെടുക്കുന്ന പ്രദർശന പേര്, സമയമേഖല, പള്ളി (നിർബന്ധമില്ല)',
          'ഗ്രൂപ്പ് അംഗത്വവും പ്രാർത്ഥനാ സെഷനുകളിലെ പങ്കാളിത്തവും',
          'പ്രാർത്ഥനാ ഉദ്ദേശ്യങ്ങൾ (പേരില്ലാതെ പങ്കിടുന്നവ മറ്റ് അംഗങ്ങൾക്ക് നിങ്ങൾ ആരെന്ന് വെളിപ്പെടുത്തില്ല)',
          'പ്രാർത്ഥനാ പൂന്തോട്ടം ഓണായിരിക്കുമ്പോൾ നിങ്ങൾ പൂർത്തിയാക്കുന്ന പ്രാർത്ഥനകൾ: ഏത് ജപമാല അല്ലെങ്കിൽ നൊവേന ദിവസം, തീയതിയും സമയവും, ലൈവ് സെഷനിലാണെങ്കിൽ ആ സെഷനും',
          'അറിയിപ്പ് ക്രമീകരണങ്ങളും പുഷ് സബ്സ്ക്രിപ്ഷൻ ടോക്കണുകളും',
        ],
      },
      {
        title: 'വിവരങ്ങൾ എങ്ങനെ ഉപയോഗിക്കുന്നു',
        items: [
          'പ്രാർത്ഥനാ ഗ്രൂപ്പുകളുമായും സെഷനുകളുമായും നിങ്ങളെ ബന്ധിപ്പിക്കാൻ',
          'നിങ്ങൾ തിരഞ്ഞെടുത്ത സെഷൻ ഓർമ്മപ്പെടുത്തലുകളും ദിവസേനയുള്ള ജപമാല ഓർമ്മപ്പെടുത്തലുകളും അയയ്ക്കാൻ',
          'നിങ്ങളുടെ പ്രാർത്ഥനാ പൂന്തോട്ടം നിങ്ങൾക്ക് കാണിക്കാൻ. മറ്റ് അംഗങ്ങൾക്ക് ഇത് കാണാനാവില്ല',
          'റിപ്പോർട്ടിംഗിലൂടെയും മോഡറേഷനിലൂടെയും സമൂഹത്തിന്റെ സുരക്ഷ നിലനിർത്താൻ',
        ],
      },
      {
        title: 'വിവരങ്ങൾ പങ്കിടൽ',
        text: 'ഞങ്ങൾ നിങ്ങളുടെ വിവരങ്ങൾ വിൽക്കുന്നില്ല. നിങ്ങൾ Google ഉപയോഗിച്ചാണ് സൈൻ ഇൻ ചെയ്യുന്നത്. Google നിങ്ങളുടെ പേരും ഇമെയിലും ഞങ്ങൾക്ക് നൽകുന്നു. ആപ്പും അതിന്റെ ഡാറ്റാബേസും ലൈവ് ഓഡിയോ മുറികളും Cloudflare-ലാണ് പ്രവർത്തിക്കുന്നത്. സേവനം നൽകാൻ ആവശ്യമായത്ര മാത്രമേ Cloudflare വിവരങ്ങൾ കൈകാര്യം ചെയ്യൂ. ഓർമ്മപ്പെടുത്തലുകൾ ഓണാക്കിയാൽ, അവ എൻക്രിപ്റ്റ് ചെയ്ത് നിങ്ങളുടെ ബ്രൗസറിന്റെ പുഷ് സേവനം (Google, Apple, Microsoft, Mozilla പോലുള്ളവ) വഴി ഫോണിലെത്തും.',
      },
      {
        title: 'നിങ്ങളുടെ അവകാശങ്ങൾ',
        text: 'ഞങ്ങളെ ബന്ധപ്പെട്ട് നിങ്ങളുടെ അക്കൗണ്ട് വിവരങ്ങൾ കാണാനോ തിരുത്താനോ നീക്കം ചെയ്യാനോ ആവശ്യപ്പെടാം. നിങ്ങൾ പങ്കിട്ട ഉദ്ദേശ്യങ്ങൾ നീക്കം ചെയ്യാനും ഗ്രൂപ്പുകൾ വിടാനും എപ്പോൾ വേണമെങ്കിലും കഴിയും. പ്രൊഫൈലിൽ പ്രാർത്ഥനാ പൂന്തോട്ടം ഓഫാക്കാനും പ്രാർത്ഥനാ ചരിത്രം നീക്കം ചെയ്യാനും കഴിയും.',
      },
      { title: 'ബന്ധപ്പെടുക', text: 'സ്വകാര്യത സംബന്ധിച്ച ചോദ്യങ്ങൾക്ക്: privacy@praytogether.app' },
    ],
  },
}

export function PrivacyPage() {
  const [lang] = useLang()
  const policy = POLICY[lang]
  return (
    <div className="px-4 py-6">
      <BackLink to="/profile" />
      <h1 className="text-2xl font-semibold text-primary">{policy.title}</h1>
      <p className="text-sm text-muted-foreground">{policy.updated}</p>
      <div className="mt-6 space-y-6">
        {policy.sections.map(({ title, text, items }) => (
          <section key={title} className="space-y-2">
            <h2 className="font-medium">{title}</h2>
            {text && <p className="text-sm">{text}</p>}
            {items && (
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
