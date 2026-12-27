import api from '../lib/api.js'
import { getBusinessKycStatus } from './businessKyc.js'

export type ReviewStatus = 'none' | 'draft' | 'pending' | 'approved' | 'rejected' | 'resubmit_requested'

export interface MyBusiness {
  id: string
  name: string
  verified: boolean
  review: ReviewStatus
  reviewNote: string | null
  hasPackage: boolean
}

/** The business this person owns. Somebody who only works in one has none here. */
export async function getMyBusiness(): Promise<MyBusiness | null> {
  const [{ data: workspaces }, { companies }] = await Promise.all([
    api.get<Array<{ id: string; name: string; isOwner: boolean }>>('/workspaces/me'),
    getBusinessKycStatus(),
  ])
  const own = workspaces.find((workspace) => workspace.isOwner)
  if (!own) return null
  const packages = await api.get<unknown[]>(`/workspaces/${own.id}/service-packages`).catch(() => null)
  const status = companies.find((company) => company.companyId === own.id)
  return {
    id: own.id,
    name: own.name,
    verified: status?.kycStatus === 'verified',
    review: (status?.submission?.status as ReviewStatus | undefined) ?? 'none',
    reviewNote: status?.submission?.reviewNote ?? null,
    hasPackage: Array.isArray(packages?.data) && packages.data.length > 0,
  }
}

export interface Place { lat: number; lng: number; label: string }

export async function findPlace(query: string): Promise<Place> {
  const { data } = await api.get<Place>('/places/find', { params: { q: query } })
  return data
}

/** The place of this device. Rejects when the person or the browser refuses. */
export function currentPlace(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unavailable'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, label: 'Your current place' }),
      reject,
      { timeout: 10_000 },
    )
  })
}

export async function createBusiness(input: {
  name: string
  type: 'solo' | 'business'
  phone: string | null
  about: string | null
  location: { lat: number; lng: number }
}): Promise<void> {
  await api.post('/companies', input)
}
