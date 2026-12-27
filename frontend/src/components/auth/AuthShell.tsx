import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, MapPin, ShieldCheck } from 'lucide-react'

const HIGHLIGHTS = [
  { icon: MapPin, title: 'What’s happening nearby', text: 'Local news, events and posts from your neighbourhood.' },
  { icon: ShieldCheck, title: 'Trusted local pros', text: 'Compare verified businesses and real reviews.' },
  { icon: CalendarCheck, title: 'Book in a few taps', text: 'Request, book and pay without the back-and-forth.' },
]

export function BrandMark({ className = '', onBlue = false }: { className?: string; onBlue?: boolean }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2.5 ${className}`} aria-label="Neighborly home">
      <span className={`grid h-10 w-10 place-items-center rounded-xl ${onBlue ? 'bg-white/15' : 'bg-nh-primary'}`}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" fill="white" />
        </svg>
      </span>
      <span className={`font-heading text-xl font-bold tracking-tight ${onBlue ? 'text-white' : 'text-nh-text'}`}>Neighborly</span>
    </Link>
  )
}

/**
 * Full-screen frame for sign-in pages: a brand panel beside the form on wide
 * screens, and a compact brand header above it on phones.
 */
export function AuthShell({ title, subtitle, children, footer }: {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-nh-bg text-nh-text lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden bg-nh-primary text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <BrandMark className="relative" onBlue />

        <div className="relative max-w-md">
          <h2 className="font-heading text-5xl font-extrabold leading-tight tracking-tight">
            Everything local,<br />
            in one place.
          </h2>
          <ul className="mt-10 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15 text-white">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-white/90">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/90">© {new Date().getFullYear()} Neighborly · <Link to="/terms" className="underline">Terms</Link> · <Link to="/privacy" className="underline">Privacy</Link></p>
      </aside>

      {/* Form panel */}
      <main className="relative flex min-h-screen flex-col px-5 py-8 sm:px-8 lg:min-h-0 lg:justify-center ">
        <div className="relative mx-auto flex w-full max-w-[420px] flex-1 flex-col lg:flex-none">
          <BrandMark className="mb-10 lg:hidden" />
          <h1 className="font-heading text-[34px] font-extrabold leading-tight tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-nh-text-secondary">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-nh-text-secondary">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
