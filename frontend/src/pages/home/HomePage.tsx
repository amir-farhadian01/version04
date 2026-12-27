import PublishedHomeBanner from '../../components/home/PublishedHomeBanner.js'
import { useHomeNews } from '../../services/homeContentApi.js'
import { useAuthStore } from '../../store/authStore'
import NeighbourhoodBanner from '../../components/home/NeighbourhoodBanner'
import UtilityIconsRow from '../../components/home/UtilityIconsRow'
import SearchBox from '../../components/home/SearchBox'
import NextBooking from '../../components/home/NextBooking'
import ServiceList from '../../components/home/ServiceList'
import NewsFeed from '../../components/home/NewsFeed'
import { PublicInfoLinks } from '../../components/ui/PublicInfoLinks.js'

export default function HomePage() {
  const token = useAuthStore((state) => state.token)
  const news = useHomeNews({ pageSize: 10 })

  return (
    <div>
      <div className="bg-nh-primary px-5 pb-8 pt-3 text-white">
        <h1 className="mb-6 text-[42px] font-extrabold leading-[1.05]">What do you need done?</h1>
        <SearchBox />
      </div>
      {token && <NextBooking />}
      <div className="space-y-8 px-5 pb-6 pt-2">
        <ServiceList />
        <PublishedHomeBanner />
        <NeighbourhoodBanner neighbourhoodName="Your Neighbourhood" />
        <section>
          <h2 className="mb-3 text-xl font-bold text-nh-text">Useful links</h2>
          <UtilityIconsRow />
        </section>
        {/* Hidden until there is at least one article */}
        {(news.data?.data.length ?? 0) > 0 && (
          <section>
            <h2 className="mb-3 text-xl font-bold text-nh-text">Local news and events</h2>
            <NewsFeed />
          </section>
        )}
        <PublicInfoLinks />
      </div>
    </div>
  )
}
