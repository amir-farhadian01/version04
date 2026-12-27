import { useState, useEffect, useRef, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'

interface CategoryChip {
  id: string
  name: string
}

interface FeedFiltersProps {
  followingOnly: boolean
  onFollowingChange: (v: boolean) => void
  city: string
  onCityChange: (v: string) => void
  sort: 'recent' | 'popular'
  onSortChange: (v: 'recent' | 'popular') => void
  categoryId: string | undefined
  onCategoryChange: (id: string | undefined) => void
  isAuthenticated: boolean
}

const chip = (active: boolean) =>
  `flex-shrink-0 rounded-full border px-3.5 py-2 text-sm font-medium cursor-pointer transition-colors ${
    active ? 'border-nh-primary bg-nh-primary text-white' : 'border-nh-border bg-nh-surface text-nh-text-secondary'
  }`

/**
 * FeedFilters — Horizontal filter bar for the Explorer feed.
 * City, order of the posts, Following, and interest chips.
 */
export default function FeedFilters({
  followingOnly,
  onFollowingChange,
  city,
  onCityChange,
  sort,
  onSortChange,
  categoryId,
  onCategoryChange,
  isAuthenticated,
}: FeedFiltersProps) {
  const [cityInput, setCityInput] = useState(city)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Sync external city value back to input
  useEffect(() => {
    setCityInput(city)
  }, [city])

  const handleCityChange = useCallback(
    (value: string) => {
      setCityInput(value)
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        onCityChange(value.trim())
      }, 400)
    },
    [onCityChange],
  )

  // Fetch top-level categories for interest chips
  const { data: categories } = useQuery<CategoryChip[]>({
    queryKey: ['categories', 'root'],
    queryFn: async () => {
      const { data } = await api.get<CategoryChip[]>('/categories', {
        params: { parentId: 'null' },
      })
      return data
    },
    staleTime: 5 * 60 * 1000,
  })

  const visibleCategories = (categories ?? []).slice(0, 12)
  // Search can lead here with a category that has no chip of its own.
  const otherCategory = categoryId && !visibleCategories.some((cat) => cat.id === categoryId)

  return (
    <div className="px-[14px] pt-2.5 pb-1.5 space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0 h-10 bg-nh-surface rounded-full px-3 flex items-center gap-1.5 border border-nh-border">
          <svg width="12" height="12" viewBox="0 0 24 24" className="fill-nh-text-muted flex-shrink-0">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
          </svg>
          <input
            type="text"
            value={cityInput}
            onChange={(e) => handleCityChange(e.target.value)}
            aria-label="City"
            placeholder="Any city"
            className="flex-1 min-w-0 bg-transparent text-base text-nh-text placeholder:text-nh-text-muted outline-none border-none p-0"
          />
          {cityInput && (
            <button
              type="button"
              aria-label="Clear city"
              onClick={() => {
                setCityInput('')
                onCityChange('')
              }}
              className="border-0 bg-transparent px-2 py-2 text-sm leading-none text-nh-text-muted cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <select
          aria-label="Order of posts"
          value={sort}
          onChange={(e) => onSortChange(e.target.value as 'recent' | 'popular')}
          className="h-10 rounded-full border border-nh-border bg-nh-surface px-3 text-sm text-nh-text"
        >
          <option value="recent">Newest</option>
          <option value="popular">Popular</option>
        </select>
      </div>

      {(isAuthenticated || visibleCategories.length > 0 || otherCategory) && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-[14px] px-[14px]">
          {isAuthenticated && (
            <button type="button" aria-pressed={followingOnly} onClick={() => onFollowingChange(!followingOnly)} className={chip(followingOnly)}>
              Following
            </button>
          )}
          {otherCategory && (
            <button type="button" aria-label="Clear chosen category" onClick={() => onCategoryChange(undefined)} className={chip(true)}>
              {categories?.find((cat) => cat.id === categoryId)?.name ?? 'Chosen category'} ✕
            </button>
          )}
          {visibleCategories.map((cat) => {
            const active = categoryId === cat.id
            return (
              <button type="button" key={cat.id} aria-pressed={active} onClick={() => onCategoryChange(active ? undefined : cat.id)} className={chip(active)}>
                {cat.name}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}