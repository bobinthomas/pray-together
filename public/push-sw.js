// Must match src/lib/language.ts, which saves the language here.
const SETTINGS_CACHE = 'app-settings'
const LANG_PATH = '/app-lang'

const TEXT = {
  en: {
    before30: 'Prayer begins in about 30 minutes.',
    before10: 'Prayer begins in about 10 minutes.',
    dailyTitle: 'Time for the Rosary',
    daily: 'Take a moment to pray today.',
    other: 'Time to pray.',
  },
  ml: {
    before30: 'ഏകദേശം 30 മിനിറ്റിനുള്ളിൽ പ്രാർത്ഥന തുടങ്ങും.',
    before10: 'ഏകദേശം 10 മിനിറ്റിനുള്ളിൽ പ്രാർത്ഥന തുടങ്ങും.',
    dailyTitle: 'ജപമാലയ്ക്കുള്ള സമയമായി',
    daily: 'ഇന്ന് പ്രാർത്ഥിക്കാൻ ഒരു നിമിഷം കണ്ടെത്തുക.',
    other: 'പ്രാർത്ഥിക്കാനുള്ള സമയമായി.',
  },
}

async function readLang() {
  try {
    const cache = await caches.open(SETTINGS_CACHE)
    const saved = await cache.match(LANG_PATH)
    return saved && (await saved.text()) === 'ml' ? 'ml' : 'en'
  } catch {
    return 'en'
  }
}

async function showReminder(data) {
  const text = TEXT[await readLang()]
  const daily = data.kind === 'daily'
  await self.registration.showNotification((daily ? text.dailyTitle : data.title) || 'PrayTogether', {
    body: text[data.kind] || text.other,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: data.tag,
    data: { url: data.url || '/pray' },
  })
}

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = (event.data && event.data.json()) || {}
  } catch {
    data = {}
  }
  event.waitUntil(showReminder(data))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = (event.notification.data && event.notification.data.url) || '/pray'
  const url = new URL(path, self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          if ('navigate' in client) {
            client.navigate(url).catch(() => {})
          }
          return client.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
