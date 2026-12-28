import { useLanguage } from '../../i18n'
import { useHomeToday } from '../../services/homeToday'
import { useAuthStore } from '../../store/authStore'
import AskBox from '../../components/home/AskBox'
import JobTiles from '../../components/home/JobTiles'
import NearMe from '../../components/home/NearMe'
import NewsFeed from '../../components/home/NewsFeed'
import NextBooking from '../../components/home/NextBooking'
import PublishedHomeBanner from '../../components/home/PublishedHomeBanner.js'
import TodaySection from '../../components/home/TodaySection'
import { PublicInfoLinks } from '../../components/ui/PublicInfoLinks.js'

export default function HomePage() {
  const { t, number, dir, language } = useLanguage()
  const token = useAuthStore((state) => state.token)
  const { data: today, isLoading, isError, refetch } = useHomeToday()
  const weather = today?.weather?.data

  return (
    <div dir={dir} lang={language}>
      <div className="flex items-end justify-between gap-4 bg-nh-primary px-5 pb-7 pt-3 text-white">
        <div className="min-w-0">
          <h1 className="text-4xl font-extrabold leading-tight">{t('today.title')}</h1>
          {today && <p className="mt-1 text-lg"><bdi lang="en">{today.area.name}</bdi></p>}
        </div>
        {weather && (
          <p className="shrink-0 text-end">
            <span className="block text-sm font-bold">{t('today.now')}</span>
            <bdi className="block text-5xl font-extrabold leading-none">{number(weather.tempC)}°</bdi>
            {weather.sky && <span className="mt-1 block text-base font-bold">{t(`sky.${weather.sky}`)}</span>}
          </p>
        )}
      </div>
      {token && <NextBooking />}
      <div className="space-y-9 px-5 pb-6 pt-5">
        {isLoading && <div role="status" aria-label={t('today.loading')} className="h-40 animate-pulse rounded-2xl bg-nh-surface-elevated" />}
        {isError && !today && (
          <p className="text-base text-nh-text-secondary">
            {t('today.failed')}{' '}
            <button type="button" onClick={() => void refetch()} className="border-0 bg-transparent p-1 font-bold text-nh-primary cursor-pointer">{t('today.tryAgain')}</button>
          </p>
        )}
        {today && <TodaySection today={today} />}
        <NearMe />
        <JobTiles />
        {today?.canAsk && <AskBox />}
        <PublishedHomeBanner />
        <NewsFeed />
        <PublicInfoLinks />
      </div>
    </div>
  )
}
