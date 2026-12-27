import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Car, ChevronRight, FileText, Flame, Hammer, HeartPulse, Leaf, PawPrint, Plug, Scale, Scissors, Sparkles, Sun, Truck, Umbrella, Utensils, Wrench, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

interface Service {
  id: string
  name: string
  category: string | null
}

const SHORT = 6

/** The first match on the name, then on the category, decides the picture. */
const ICONS: [RegExp, LucideIcon][] = [
  [/clean|maid|laundry/i, Sparkles],
  [/insur/i, Umbrella],
  [/legal|notary|law/i, Scale],
  [/hair|barber|beauty|nail/i, Scissors],
  [/mov(e|ing)|deliver/i, Truck],
  [/\bcar\b|oil|tire|vehicle|auto/i, Car],
  [/plumb|repair|handy/i, Wrench],
  [/solar/i, Sun],
  [/electric/i, Plug],
  [/propane|fuel|gas\b/i, Flame],
  [/garden|lawn|snow|landscap/i, Leaf],
  [/pet|dog|cat\b/i, PawPrint],
  [/health|massage|therap|dent/i, HeartPulse],
  [/food|cater|cook|chef/i, Utensils],
  [/renovat|build|construct|paint|roof/i, Hammer],
]

function iconFor(service: Service): LucideIcon {
  for (const text of [service.name, service.category ?? '']) {
    const match = ICONS.find(([pattern]) => pattern.test(text))
    if (match) return match[1]
  }
  return FileText
}

/** The services that can be booked; a tap starts the request. */
export default function ServiceList() {
  const [all, setAll] = useState(false)
  const { data: services = [], isLoading, isError, refetch } = useQuery<Service[]>({
    queryKey: ['service-catalog'],
    queryFn: async () => (await api.get<{ items: Service[] }>('/service-catalog')).data.items,
    staleTime: 5 * 60 * 1000,
  })
  if (isLoading) return <div role="status" aria-label="Loading services" className="h-60 animate-pulse rounded-2xl bg-nh-surface" />
  if (isError && services.length === 0) {
    return (
      <div className="rounded-2xl border border-nh-border bg-nh-surface px-4 py-4 text-sm text-nh-text-secondary">
        We could not load the services.{' '}
        <button type="button" onClick={() => void refetch()} className="border-0 bg-transparent p-1 font-semibold text-nh-primary cursor-pointer">Try again</button>
      </div>
    )
  }
  if (services.length === 0) return null

  return (
    <section>
      <h2 className="sr-only">Book a service</h2>
      <ul className="m-0 list-none p-0">
        {(all ? services : services.slice(0, SHORT)).map((service) => {
          const Icon = iconFor(service)
          return (
            <li key={service.id} className="border-b border-nh-border">
              <Link to={`/order/new?serviceId=${service.id}`} className="flex min-h-[64px] items-center gap-4 py-3 text-nh-text no-underline hover:text-nh-primary">
                <Icon size={26} aria-hidden="true" className="shrink-0 text-nh-primary" />
                <span className="flex-1 text-lg font-bold leading-snug">{service.name}</span>
                <ChevronRight size={22} aria-hidden="true" className="shrink-0 text-nh-text-muted" />
              </Link>
            </li>
          )
        })}
      </ul>
      {services.length > SHORT && (
        <button type="button" onClick={() => setAll(!all)} className="w-full border-0 bg-transparent py-4 text-base font-bold text-nh-primary cursor-pointer">
          {all ? 'Show fewer' : `Show all ${services.length} services`}
        </button>
      )}
    </section>
  )
}
