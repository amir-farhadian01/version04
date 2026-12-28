import { Link } from 'react-router-dom'
import { useLanguage } from '../../i18n'

export function PublicInfoLinks() {
  const { t } = useLanguage()
  return (
    <nav aria-label={t('info.label')} className="flex flex-wrap justify-center gap-x-4 gap-y-2 px-3 py-3 text-sm text-nh-text-muted">
      <Link className="underline focus-visible:outline" to="/about">{t('info.about')}</Link>
      <Link className="underline focus-visible:outline" to="/contact">{t('info.contact')}</Link>
      <Link className="underline focus-visible:outline" to="/terms">{t('info.terms')}</Link>
      <Link className="underline focus-visible:outline" to="/privacy">{t('info.privacy')}</Link>
    </nav>
  )
}
