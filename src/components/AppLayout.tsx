import { Home, Calendar, Users, User, Mic } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { useLang } from '@/lib/language'
import { InstallPrompt } from '@/components/InstallPrompt'

const navItems = [
  { to: '/', label: { en: 'Home', ml: 'ഹോം' }, icon: Home },
  { to: '/pray', label: { en: 'Pray', ml: 'പ്രാർത്ഥന' }, icon: Mic },
  { to: '/groups', label: { en: 'Groups', ml: 'ഗ്രൂപ്പ്' }, icon: Users },
  { to: '/schedule', label: { en: 'Schedule', ml: 'സമയം' }, icon: Calendar },
  { to: '/profile', label: { en: 'Profile', ml: 'പ്രൊഫൈൽ' }, icon: User },
]

export function AppLayout() {
  const [lang] = useLang()
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <main className="flex-1 pb-20">
        <Outlet />
      </main>
      <InstallPrompt />
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-lg items-center justify-around px-1 pb-[env(safe-area-inset-bottom)] pt-2">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex min-w-0 flex-auto flex-col items-center gap-1 rounded-lg px-0.5 py-2 text-center text-xs transition-colors',
                  isActive ? 'bg-muted font-semibold text-primary' : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              <Icon className="h-5 w-5" />
              {label[lang]}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
