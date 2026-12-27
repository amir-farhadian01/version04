import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

interface Service {
  id: string
  name: string
  category: string | null
}

const SHORT = 6

/** The services that can be booked; a tap starts the request. */
export default function ServiceList() {
  const [all, setAll] = useState(false)
  const { data: services = [] } = useQuery<Service[]>({
    queryKey: ['service-catalog'],
    queryFn: async () => (await api.get<{ items: Service[] }>('/service-catalog')).data.items,
    staleTime: 5 * 60 * 1000,
  })
  if (services.length === 0) return null

  return (
    <section>
      <h2 className="mb-3 text-base font-bold text-nh-text font-heading">Book a service</h2>
      <ul className="m-0 grid list-none grid-cols-2 gap-2.5 p-0">
        {(all ? services : services.slice(0, SHORT)).map((service) => (
          <li key={service.id}>
            <Link
              to={`/order/new?serviceId=${service.id}`}
              className="flex h-full min-h-[76px] flex-col justify-center rounded-2xl border border-nh-border bg-nh-surface px-4 py-3 no-underline hover:border-nh-primary"
            >
              <span className="text-sm font-semibold leading-snug text-nh-text">{service.name}</span>
              {service.category && <span className="mt-1 text-xs text-nh-text-secondary">{service.category}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {services.length > SHORT && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 w-full border-0 bg-transparent py-3 text-sm font-semibold text-nh-primary cursor-pointer">
          {all ? 'Show fewer' : `Show all ${services.length} services`}
        </button>
      )}
    </section>
  )
}
