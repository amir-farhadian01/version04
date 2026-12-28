import { Link } from 'react-router-dom'
import { useLanguage } from '../../i18n'
import { useHomeBanner } from '../../services/homeContentApi.js'

function bannerUrl(value: string | null | undefined) {
  const url = value?.trim()
  if (!url || /[\\\s]/.test(url)) return null
  if (url.startsWith('/') && !url.startsWith('//')) return url
  try {
    const parsed = new URL(url)
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      !parsed.username && !parsed.password ? parsed.href : null
  } catch {
    return null
  }
}

export default function PublishedHomeBanner() {
  const { data: banner } = useHomeBanner()
  const { t } = useLanguage()
  if (!banner) return null

  const image = bannerUrl(banner.imageUrl)
  const href = bannerUrl(banner.linkUrl)
  const linkClass = 'mt-2 inline-block text-sm font-semibold text-nh-primary underline focus-visible:outline focus-visible:outline-2'

  return (
    <section aria-label={t('banner.label')} className="overflow-hidden rounded-2xl border border-nh-border bg-nh-surface">
      {image && <img src={image} alt="" className="h-32 w-full object-cover" referrerPolicy="no-referrer" />}
      <div dir="auto" className="p-4">
        <h2 className="text-base font-bold text-nh-text">{banner.title}</h2>
        {banner.subtitle && <p className="mt-1 text-sm text-nh-text-secondary">{banner.subtitle}</p>}
        {href?.startsWith('/') ? (
          <Link to={href} className={linkClass} aria-label={`${t('banner.more')}: ${banner.title}`}>{t('banner.more')}</Link>
        ) : href ? (
          <a href={href} className={linkClass} aria-label={`${t('banner.more')}: ${banner.title}`} rel="noreferrer">{t('banner.more')}</a>
        ) : null}
      </div>
    </section>
  )
}
