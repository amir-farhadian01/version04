import { useLanguage } from '../../i18n'
import type { Section } from '../../services/homeToday'

/** Where a fact comes from and how old it is. Every section of today carries one. */
export default function SourceNote({ of, day = false }: { of: Pick<Section<unknown>, 'source' | 'updatedAt'>; day?: boolean }) {
  const { t, dayTime, date } = useLanguage()
  const time = new Date(of.updatedAt)
  return (
    <p className="mt-2 text-sm text-nh-text-muted">
      <a href={of.source.url} target="_blank" rel="noopener noreferrer" className="text-nh-text-muted underline"><bdi lang="en">{of.source.name}</bdi></a>
      {' · '}<bdi>{t('today.updated', { time: day ? date(time) : dayTime(time) })}</bdi>
    </p>
  )
}
