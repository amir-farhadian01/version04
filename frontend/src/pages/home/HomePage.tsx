import { useState } from 'react'
import PublishedHomeBanner from '../../components/home/PublishedHomeBanner.js'
import { Link } from 'react-router-dom'
import { useHomeNews } from '../../services/homeContentApi.js'
import { useAuthStore } from '../../store/authStore'
import NeighbourhoodBanner from '../../components/home/NeighbourhoodBanner'
import UtilityIconsRow from '../../components/home/UtilityIconsRow'
import SearchBox from '../../components/home/SearchBox'
import ServiceList from '../../components/home/ServiceList'
import NewsFeed from '../../components/home/NewsFeed'
import MyPostsTab from './MyPostsTab'
import { PublicInfoLinks } from '../../components/ui/PublicInfoLinks.js'

type SubTab = 'home' | 'myposts'

const SUB_TABS: { key: SubTab; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'myposts', label: 'My posts' },
]

function greeting(hour: number): string {
  if (hour < 5 || hour >= 17) return 'Good evening'
  return hour < 12 ? 'Good morning' : 'Good afternoon'
}

export default function HomePage() {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('home')
  const { user, token } = useAuthStore()
  const news = useHomeNews({ pageSize: 10 })

  const displayName = user?.displayName || `${user?.firstName || ''} ${user?.lastName || ''}`.trim()

  return (
    <div className="flex-1 flex flex-col">
      {/* Greeting */}
      <div className="bg-nh-bg/90 backdrop-blur-lg border-b border-nh-border">
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-xl font-bold text-nh-text font-heading">
              {greeting(new Date().getHours())}{displayName && `, ${displayName.split(' ')[0]}`}
            </h1>
            <p className="text-sm text-nh-text-secondary mt-0.5">What do you need today?</p>
          </div>
        </div>

        {/* Posts belong to an account */}
        {token && <div className="flex gap-0 px-4 pb-0">
          {SUB_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveSubTab(tab.key)}
              className={`relative px-4 py-2.5 text-sm font-semibold transition-all ${
                activeSubTab === tab.key
                  ? 'text-nh-primary'
                  : 'text-nh-text-muted hover:text-nh-text-secondary'
              }`}
            >
              {tab.label}
              {activeSubTab === tab.key && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-nh-primary rounded-full" />
              )}
            </button>
          ))}
        </div>}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        {(activeSubTab === 'home' || !token) && (
          <div className="px-4 pt-3 pb-4 space-y-4">
            <SearchBox />
            {token && (
              <Link to="/app/orders" className="flex items-center justify-between rounded-2xl border border-nh-border bg-nh-surface px-4 py-3.5 text-sm font-semibold text-nh-text no-underline">
                My orders
                <span aria-hidden="true" className="text-nh-text-muted">›</span>
              </Link>
            )}
            <ServiceList />
            <PublishedHomeBanner />

            {/* Neighbourhood Banner */}
            <NeighbourhoodBanner neighbourhoodName="Your Neighbourhood" />

            {/* Utility Icons Row */}
            <UtilityIconsRow />

            {/* Hidden until there is at least one article */}
            {(news.data?.data.length ?? 0) > 0 && (
              <div>
                <h2 className="mb-3 text-base font-bold text-nh-text font-heading">Local news and events</h2>
                <NewsFeed />
              </div>
            )}
            <PublicInfoLinks />
          </div>
        )}

        {token && activeSubTab === 'myposts' && <MyPostsTab />}
      </div>
    </div>
  )
}
