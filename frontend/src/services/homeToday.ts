import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import type { WordKey } from '../i18n'
import api from '../lib/api'

export interface Section<T> {
  data: T
  source: { name: string; url: string }
  updatedAt: string
}
type SkyName<K> = K extends `sky.${infer Name}` ? Exclude<Name, 'chance' | 'mixedNight'> : never
export type Sky = SkyName<WordKey>
export interface ForecastPart { date: string; night: boolean; sky: Sky | null; chance: boolean; tempC: number | null }
export interface Weather {
  tempC: number
  sky: Sky | null
  station: string
  forecast: ForecastPart[]
  warnings: { en: string; fr: string; url: string | null }[]
}
export interface Gas { centsPerLitre: number; weekOf: string }
export type EventKind = 'family' | 'food' | 'shows' | 'arts' | 'sports' | 'other'
export interface CityEvent { id: string; title: string; kind: EventKind; start: string; allDay: boolean; place: string; distanceKm: number; free: boolean; url: string | null }
export interface Place { id: string; name: string; address: string; distanceKm: number; lat: number; lng: number }
export type PlaceKind = 'food' | 'coffee' | 'groceries'
export interface Position { lat: number; lng: number }

/** A section is null when its source has nothing true to show. */
export interface HomeToday {
  area: { name: string }
  weather: Section<Weather> | null
  gas: Section<Gas> | null
  events: Section<CityEvent[]> | null
  canAsk: boolean
}

export function useHomeToday() {
  return useQuery({
    queryKey: ['home', 'today'],
    queryFn: async () => (await api.get<{ data: HomeToday }>('/home/today')).data.data,
    staleTime: 5 * 60 * 1000,
  })
}

export function usePlaces(position: Position | null) {
  return useQuery({
    queryKey: ['home', 'places', position],
    queryFn: async () => (await api.post<{ data: Section<Record<PlaceKind, Place[]>> & { fromPerson: boolean } }>('/home/places', position ?? {})).data.data,
    staleTime: Infinity,
  })
}

/** A post of the app itself: a few events that an admin chose. */
export interface ExplorePick { id: string; type: 'freeWeekend' | 'freeWeek' | 'closest'; events: CityEvent[]; source: Section<unknown>['source']; updatedAt: string }
export interface ExploreData {
  fromPerson: boolean
  events: Section<CityEvent[]> | null
  picks: ExplorePick[]
  news: { id: string; title: string; summary: string | null; publishedAt: string }[]
}

export function useExplore(position: Position | null) {
  return useQuery({
    queryKey: ['explore', position],
    queryFn: async () => (await api.post<{ data: ExploreData }>('/home/explore', position ?? {})).data.data,
    staleTime: 5 * 60 * 1000,
    placeholderData: (before) => before,
  })
}

/** About 100 metres: enough to sort places, and not the front door of the person. */
const rough = (value: number) => Math.round(value * 1000) / 1000

/** The place of the person, asked for only when they press the button. */
export function useMyPosition() {
  const [position, setPosition] = useState<Position | null>(null)
  const [failed, setFailed] = useState(false)
  const locate = () => {
    setFailed(false)
    if (!navigator.geolocation) return setFailed(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setPosition({ lat: rough(coords.latitude), lng: rough(coords.longitude) }),
      () => setFailed(true),
      { timeout: 10_000, maximumAge: 300_000 },
    )
  }
  return { position, failed, locate }
}

export function useAskHome() {
  return useMutation({
    mutationFn: async (question: string) => (await api.post<{ data: { answer: string } }>('/home/ask', { question })).data.data.answer,
  })
}
