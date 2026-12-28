import { useState, useEffect, useCallback, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowLeft, BadgeCheck, Camera, Clock, MapPin, Share2, ShieldCheck, Star, type LucideIcon } from 'lucide-react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useLanguage, type WordKey } from '../../i18n'
import api from '../../lib/api'

interface StaffMember {
  id: string
  displayName: string | null
  firstName: string | null
  lastName: string | null
  avatarUrl: string | null
  isPrimary?: boolean
}

interface PackageItem {
  id: string
  name: string
  description: string | null
  price: number
  currency: string
  durationMinutes: number | null
  breakTimeMinutes: number | null
  bookingMode: string
  photoRequired: boolean
  assignedStaff: StaffMember[]
}

interface BusinessData {
  company: {
    id: string
    name: string
    slug: string | null
    slogan: string | null
    about: string | null
    logoUrl: string | null
    coverImageUrl: string | null
    address: string | null
    phone: string | null
    website: string | null
    type: string
    kycStatus: string
    location: unknown
  }
  trust: {
    licenseNumber: string | null
    licenseVerified: boolean
    hasLiabilityInsurance: boolean
    insuranceVerified: boolean
    experienceYears: number | null
    avgRating: number
    totalScore: number
    kycVerified: boolean
  }
  portfolio: {
    history: string | null
    mission: string | null
    galleryUrls: string[]
    businessHours: Record<string, { open: string; close: string }> | null
    tags: string[]
  }
  stats: {
    totalServices: number
    totalStaff: number
    totalReviews: number
    totalOrders: number
  }
}

interface ReviewItem {
  id: string
  rating: number
  reviewText: string | null
  createdAt: string
  customer: {
    id: string
    displayName: string | null
    firstName: string | null
    lastName: string | null
    avatarUrl: string | null
  }
  serviceName: string | null
}

const TABS = ['page.services', 'page.about', 'page.reviews', 'page.photos'] as const satisfies readonly WordKey[]

const nameOf = (person: Pick<StaffMember, 'displayName' | 'firstName' | 'lastName'>) =>
  person.displayName?.trim() || `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim()

function Fact({ Icon, children, good }: { Icon: LucideIcon; children: ReactNode; good?: boolean }) {
  return (
    <li className={`flex items-center gap-2 text-lg ${good ? 'font-bold text-nh-success' : 'text-nh-text'}`}>
      <Icon size={22} aria-hidden="true" className="shrink-0" /><bdi className="min-w-0 break-words">{children}</bdi>
    </li>
  )
}

function About({ title, text }: { title: string; text: string | null }) {
  if (!text) return null
  return (
    <section>
      <h2 className="mb-1 text-xl font-bold text-nh-text">{title}</h2>
      <p dir="auto" className="m-0 whitespace-pre-wrap break-words text-lg text-nh-text">{text}</p>
    </section>
  )
}

const Nothing = ({ children }: { children: ReactNode }) => <p className="m-0 py-4 text-lg text-nh-text-secondary">{children}</p>

/** The page of one business that everybody can open: what it offers, with prices, and what customers say. */
export default function BusinessPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t, money, number, comma, dir, fullDate } = useLanguage()
  const [data, setData] = useState<BusinessData | null>(null)
  const [packages, setPackages] = useState<PackageItem[]>([])
  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [activeTab, setActiveTab] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<WordKey | null>(null)
  const [shareStatus, setShareStatus] = useState<WordKey | null>(null)

  const loadBusiness = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [profileRes, servicesRes, reviewsRes] = await Promise.all([
        api.get(`/business-page/${id}`),
        api.get(`/business-page/${id}/services`),
        api.get(`/business-page/${id}/reviews`),
      ])
      setData(profileRes.data)
      setPackages(servicesRes.data.items ?? [])
      setReviews(reviewsRes.data.items ?? [])
    } catch (err) {
      setError((err as { response?: { status?: number } } | null)?.response?.status === 404 ? 'page.notFound' : 'page.failed')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void loadBusiness()
  }, [loadBusiness])

  const handleShare = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: data?.company.name, url })
        setShareStatus(null)
      } else {
        await navigator.clipboard.writeText(url)
        setShareStatus('page.copied')
      }
    } catch (err) {
      // Closing the list of apps is not a failure.
      setShareStatus((err as Error | null)?.name === 'AbortError' ? null : 'page.notShared')
    }
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const backward = forward === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight'
    const keyToIndex: Record<string, number> = {
      [backward]: (index - 1 + TABS.length) % TABS.length,
      [forward]: (index + 1) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }
    const nextIndex = keyToIndex[event.key]
    if (nextIndex === undefined) return

    event.preventDefault()
    setActiveTab(nextIndex)
    document.getElementById(`business-tab-${nextIndex}`)?.focus()
  }

  if (loading) return <p role="status" className="px-5 py-8 text-lg text-nh-text-secondary">{t('biz.loading')}</p>

  if (error || !data) {
    return (
      <div role="alert" className="px-5 py-8 text-lg text-nh-text">
        <p className="mb-4">{t(error ?? 'page.failed')}</p>
        {error === 'page.notFound'
          ? <Link to="/explorer" className="inline-flex min-h-12 items-center rounded-xl bg-nh-primary px-5 font-bold text-white no-underline">{t('nav.explore')}</Link>
          : <button type="button" onClick={() => void loadBusiness()} className="min-h-12 cursor-pointer rounded-xl border-0 bg-nh-primary px-5 text-lg font-bold text-white">{t('biz.retry')}</button>}
      </div>
    )
  }

  const { company, trust, portfolio, stats } = data
  const staffNames = (staff: StaffMember[]) => {
    const names = staff.slice(0, 3).map((person) => person.firstName?.trim() || person.displayName?.trim().split(/\s+/)[0]).filter(Boolean).join(comma)
    return staff.length > 3 ? t('page.andMore', { names, n: number(staff.length - 3) }) : names
  }

  return (
    <div className="pb-8">
      <div className="flex items-center justify-between px-3 py-1">
        <button type="button" aria-label={t('biz.back')} onClick={() => navigate(-1)} className="grid h-12 w-12 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-nh-text hover:bg-nh-surface-elevated">
          <ArrowLeft size={26} aria-hidden="true" className="rtl:rotate-180" />
        </button>
        <button type="button" aria-label={t('page.share')} onClick={() => void handleShare()} className="grid h-12 w-12 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-nh-text hover:bg-nh-surface-elevated">
          <Share2 size={24} aria-hidden="true" />
        </button>
      </div>
      <p role="status" className={shareStatus ? 'mx-5 my-2 text-base text-nh-text' : 'sr-only'}>{shareStatus && t(shareStatus)}</p>

      {company.coverImageUrl && <img src={company.coverImageUrl} alt="" className="mb-4 h-44 w-full object-cover" />}

      <header className="px-5">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-nh-primary text-4xl font-extrabold text-white">
            {company.logoUrl ? <img src={company.logoUrl} alt="" className="h-full w-full object-cover" /> : [...company.name][0]?.toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="m-0 break-words text-3xl font-extrabold leading-tight text-nh-text"><bdi>{company.name}</bdi></h1>
            {company.slogan && <p className="m-0 mt-1 text-lg text-nh-text-secondary"><bdi>{company.slogan}</bdi></p>}
          </div>
        </div>
        <ul className="m-0 mt-4 list-none space-y-2 p-0">
          {stats.totalReviews > 0 && trust.avgRating > 0 && <Fact Icon={Star}>{t('page.rating', { n: number(trust.avgRating, 1), count: number(stats.totalReviews) })}</Fact>}
          {trust.kycVerified && <Fact Icon={BadgeCheck} good>{t('page.verified')}</Fact>}
          {trust.licenseVerified && <Fact Icon={BadgeCheck} good>{trust.licenseNumber ? t('page.licence', { number: trust.licenseNumber }) : t('page.licensed')}</Fact>}
          {/* Only what was checked, not what a business says about itself. */}
          {trust.hasLiabilityInsurance && trust.insuranceVerified && <Fact Icon={ShieldCheck} good>{t('page.insured')}</Fact>}
          {!!trust.experienceYears && trust.experienceYears > 0 && <Fact Icon={Clock}>{t('page.years', { n: number(trust.experienceYears) })}</Fact>}
          {company.address && <Fact Icon={MapPin}>{company.address}</Fact>}
        </ul>
      </header>

      <div role="tablist" aria-label={t('page.title')} className="mt-5 flex border-0 border-b border-solid border-nh-border px-2">
        {TABS.map((tab, i) => (
          <button
            type="button"
            role="tab"
            key={tab}
            id={`business-tab-${i}`}
            aria-controls="business-profile-panel"
            aria-selected={activeTab === i}
            tabIndex={activeTab === i ? 0 : -1}
            onClick={() => setActiveTab(i)}
            onKeyDown={(event) => handleTabKeyDown(event, i)}
            className={`min-h-12 min-w-0 flex-auto cursor-pointer border-0 border-b-[3px] border-solid bg-transparent px-1 text-base font-bold ${activeTab === i ? 'border-nh-primary text-nh-primary' : 'border-transparent text-nh-text-secondary'}`}
          >
            {t(tab)}
          </button>
        ))}
      </div>

      <div id="business-profile-panel" role="tabpanel" aria-labelledby={`business-tab-${activeTab}`} className="px-5 pt-5">
        {activeTab === 0 && (packages.length === 0 ? <Nothing>{t('page.noServices')}</Nothing> : (
          <ul className="m-0 list-none space-y-4 p-0">
            {packages.map((pkg) => (
              <li key={pkg.id} className="rounded-2xl border border-solid border-nh-border p-4 text-lg text-nh-text">
                <h2 className="m-0 break-words text-xl font-bold"><bdi>{pkg.name}</bdi></h2>
                {pkg.description && <p className="m-0 mt-1 whitespace-pre-wrap break-words text-nh-text-secondary"><bdi>{pkg.description}</bdi></p>}
                <p className="m-0 mt-2 text-3xl font-extrabold text-nh-primary"><bdi>{money(pkg.price, pkg.currency)}</bdi></p>
                {pkg.durationMinutes && <p className="m-0 mt-1 flex items-center gap-2 text-base"><Clock size={18} aria-hidden="true" className="shrink-0" />{t('biz.minutes', { n: number(pkg.durationMinutes) })}</p>}
                {pkg.assignedStaff.length > 0 && <p className="m-0 mt-1 text-base"><bdi>{staffNames(pkg.assignedStaff)}</bdi></p>}
                {pkg.photoRequired && <p className="m-0 mt-1 flex items-center gap-2 text-base"><Camera size={18} aria-hidden="true" className="shrink-0" />{t('page.photoNeeded')}</p>}
                <Link to={`/order/new?packageId=${pkg.id}&businessId=${id}`} aria-label={t('page.bookOf', { name: pkg.name })} className="mt-4 flex min-h-14 items-center justify-center rounded-xl bg-nh-primary px-5 text-lg font-bold text-white no-underline">{t('page.book')}</Link>
              </li>
            ))}
          </ul>
        ))}

        {activeTab === 1 && (
          <div className="space-y-5">
            <About title={t('page.about')} text={company.about} />
            <About title={t('page.story')} text={portfolio.history} />
            <About title={t('page.mission')} text={portfolio.mission} />
            {portfolio.tags.length > 0 && (
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {portfolio.tags.map((tag) => <li key={tag} className="rounded-xl bg-nh-surface-elevated px-3 py-1.5 text-base text-nh-text"><bdi>{tag}</bdi></li>)}
              </ul>
            )}
            {!portfolio.history && !portfolio.mission && !company.about && portfolio.tags.length === 0 && <Nothing>{t('page.noAbout')}</Nothing>}
          </div>
        )}

        {activeTab === 2 && (reviews.length === 0 ? <Nothing>{t('page.noReviews')}</Nothing> : (
          <ul className="m-0 list-none space-y-4 p-0">
            {reviews.map((review) => (
              <li key={review.id} className="rounded-2xl border border-solid border-nh-border p-4 text-lg text-nh-text">
                <h2 className="m-0 text-lg font-bold"><bdi>{nameOf(review.customer) || t('order.whoCustomer')}</bdi></h2>
                <p className="m-0 mt-1 flex flex-wrap items-center gap-x-3 text-base text-nh-text-secondary">
                  <span role="img" aria-label={t('page.stars', { n: number(review.rating) })} className="flex text-nh-primary">
                    {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={20} aria-hidden="true" fill={n <= review.rating ? 'currentColor' : 'none'} />)}
                  </span>
                  {fullDate(new Date(review.createdAt))}
                </p>
                {review.serviceName && <p className="m-0 mt-1 text-base text-nh-text-secondary"><bdi>{review.serviceName}</bdi></p>}
                {review.reviewText && <p dir="auto" className="m-0 mt-2 whitespace-pre-wrap break-words">{review.reviewText}</p>}
              </li>
            ))}
          </ul>
        ))}

        {activeTab === 3 && (portfolio.galleryUrls.length === 0 ? <Nothing>{t('page.noPhotos')}</Nothing> : (
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
            {portfolio.galleryUrls.map((url, i) => (
              <li key={url} className="aspect-square overflow-hidden rounded-2xl bg-nh-surface-elevated">
                <img src={url} alt={t('page.photo', { n: number(i + 1) })} className="h-full w-full object-cover" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  )
}
