import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLang } from '@/lib/language'

export function BackLink({ to }: { to: string }) {
  const [lang] = useLang()
  return (
    <Link
      to={to}
      className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-primary hover:bg-muted"
    >
      <ArrowLeft className="h-5 w-5" />
      {lang === 'ml' ? 'പിന്നോട്ട്' : 'Back'}
    </Link>
  )
}
