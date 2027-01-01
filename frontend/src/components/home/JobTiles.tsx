import { Car, Leaf, MessageSquareText, Scissors, Sparkles, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../i18n'

/** The jobs people look for most. Each opens the form where they write what they need. */
export const JOBS = [
  { job: 'car', Icon: Car },
  { job: 'hair', Icon: Scissors },
  { job: 'plumber', Icon: Wrench },
  { job: 'cleaning', Icon: Sparkles },
  { job: 'garden', Icon: Leaf },
] as const
export type Job = (typeof JOBS)[number]['job']

export default function JobTiles() {
  const { t } = useLanguage()
  const tile = 'flex min-h-[88px] min-w-0 flex-col items-center justify-center gap-2 rounded-2xl bg-nh-surface-elevated px-1.5 py-3 text-center text-sm font-bold leading-snug text-nh-text [overflow-wrap:anywhere] no-underline hover:text-nh-primary'
  return (
    <section aria-labelledby="need-a-job">
      <h2 id="need-a-job" className="mb-3 text-2xl font-extrabold text-nh-text">{t('jobs.title')}</h2>
      <div className="grid grid-cols-3 gap-2">
        {JOBS.map(({ job, Icon }) => (
          <Link key={job} to={`/request?job=${job}`} className={tile}><Icon size={26} aria-hidden="true" className="text-nh-primary" />{t(`jobs.${job}`)}</Link>
        ))}
        <Link to="/request" className={tile}><MessageSquareText size={26} aria-hidden="true" className="text-nh-primary" />{t('jobs.other')}</Link>
      </div>
    </section>
  )
}
