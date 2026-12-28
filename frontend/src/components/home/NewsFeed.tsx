import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../i18n'
import { useHomeNews } from '../../services/homeContentApi.js'

/** News the team wrote. Absent until there is at least one article. */
export default function NewsFeed() {
  const { t, day } = useLanguage()
  const articles = useHomeNews({ pageSize: 10 }).data?.data ?? []
  if (articles.length === 0) return null
  return (
    <section aria-labelledby="local-news">
      <h2 id="local-news" className="text-2xl font-extrabold text-nh-text">{t('today.news')}</h2>
      <ul className="m-0 list-none p-0">
        {articles.map((article) => (
          <li key={article.id} className="border-b border-nh-border">
            <Link to={`/home/news/${article.id}`} className="flex min-h-[64px] items-center gap-3 py-3 text-nh-text no-underline hover:text-nh-primary">
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold leading-snug"><bdi>{article.title}</bdi></span>
                {article.summary && <span className="line-clamp-2 text-base text-nh-text-secondary"><bdi>{article.summary}</bdi></span>}
                {article.publishedAt && <span className="block text-sm text-nh-text-muted">{day(new Date(article.publishedAt))}</span>}
              </span>
              <ChevronRight size={22} aria-hidden="true" className="shrink-0 text-nh-text-muted rtl:rotate-180" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
