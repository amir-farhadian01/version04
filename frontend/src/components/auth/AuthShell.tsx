import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, MapPin, ShieldCheck, Sparkles } from 'lucide-react'

const HIGHLIGHTS = [
  { icon: MapPin, title: 'What’s happening nearby', text: 'Local news, events and posts from your neighbourhood.' },
  { icon: ShieldCheck, title: 'Trusted local pros', text: 'Compare verified businesses and real reviews.' },
  { icon: CalendarCheck, title: 'Book in a few taps', text: 'Request, book and pay without the back-and-forth.' },
]

export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2.5 ${className}`} aria-label="Neighborly home">
      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-nh-primary to-nh-purple shadow-[0_8px_24px_-8px_rgba(79,142,247,0.8)]">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" fill="white" />
        </svg>
      </span>
      <span className="font-heading text-xl font-bold tracking-tight text-nh-text">Neighborly</span>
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
      <aside className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(79,142,247,0.35),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(139,92,246,0.35),transparent_55%)]" />
        <div aria-hidden="true" className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,0.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.6)_1px,transparent_1px)] [background-size:44px_44px]" />
        <BrandMark className="relative" />

        <div className="relative max-w-md">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-nh-text-secondary backdrop-blur">
            <Sparkles size={14} className="text-nh-accent" aria-hidden="true" /> Your neighbourhood, connected
          </p>
          <h2 className="font-heading text-4xl font-bold leading-tight tracking-tight">
            Everything local,<br />
            <span className="bg-gradient-to-r from-nh-primary via-[#7aa8ff] to-nh-purple bg-clip-text text-transparent">in one place.</span>
          </h2>
          <ul className="mt-10 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-nh-primary">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-nh-text-secondary">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-nh-text-secondary">© {new Date().getFullYear()} Neighborly · <Link to="/terms" className="hover:text-nh-text-secondary">Terms</Link> · <Link to="/privacy" className="hover:text-nh-text-secondary">Privacy</Link></p>
      </aside>

      {/* Form panel */}
      <main className="relative flex min-h-screen flex-col px-5 py-8 sm:px-8 lg:min-h-0 lg:justify-center lg:border-l lg:border-white/5 lg:bg-nh-surface/40">
        <div aria-hidden="true" className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-nh-primary/20 blur-3xl lg:hidden" />
        <div className="relative mx-auto flex w-full max-w-[420px] flex-1 flex-col lg:flex-none">
          <BrandMark className="mb-10 lg:hidden" />
          <h1 className="font-heading text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-nh-text-secondary">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-nh-text-secondary">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
