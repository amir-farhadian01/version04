import { useQuery } from '@tanstack/react-query'
import { Car, Leaf, MessageSquareText, Scissors, Sparkles, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../i18n'
import api from '../../lib/api'

/** The jobs people look for most. The pattern finds the service in the catalogue, which has English names. */
const JOBS = [
  { label: 'jobs.car', Icon: Car, service: /(car|auto|automotive|vehicle) repair|mechanic/i },
  { label: 'jobs.hair', Icon: Scissors, service: /hair|barber|beauty/i },
  { label: 'jobs.plumber', Icon: Wrench, service: /plumb/i },
  { label: 'jobs.cleaning', Icon: Sparkles, service: /clean/i },
  { label: 'jobs.garden', Icon: Leaf, service: /garden|lawn|snow|landscap/i },
] as const

export default function JobTiles() {
  const { t } = useLanguage()
  const { data: services = [] } = useQuery<{ id: string; name: string }[]>({
    queryKey: ['service-catalog'],
    queryFn: async () => (await api.get<{ items: { id: string; name: string }[] }>('/service-catalog')).data.items,
    staleTime: 5 * 60 * 1000,
  })
  const tile = 'flex min-h-[92px] flex-col justify-between rounded-2xl bg-nh-surface-elevated p-4 text-lg font-bold leading-snug text-nh-text no-underline hover:text-nh-primary'
  return (
    <section aria-labelledby="need-a-job">
      <h2 id="need-a-job" className="mb-3 text-2xl font-extrabold text-nh-text">{t('jobs.title')}</h2>
      <div className="grid grid-cols-2 gap-3">
        {JOBS.map(({ label, Icon, service }) => {
          const found = services.find(({ name }) => service.test(name))
          return (
            <Link key={label} to={found ? `/order/new?serviceId=${encodeURIComponent(found.id)}` : '/order/new'} className={tile}>
              <Icon size={26} aria-hidden="true" className="text-nh-primary" />{t(label)}
            </Link>
          )
        })}
        <Link to="/order/new" className={tile}><MessageSquareText size={26} aria-hidden="true" className="text-nh-primary" />{t('jobs.other')}</Link>
      </div>
    </section>
  )
}
