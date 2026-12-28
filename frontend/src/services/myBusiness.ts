import api from '../lib/api.js'
import { getBusinessKycStatus } from './businessKyc.js'

export type ReviewStatus = 'none' | 'draft' | 'pending' | 'approved' | 'rejected' | 'resubmit_requested'

export interface MyBusiness {
  id: string
  name: string
  /** False for somebody who works in a business of somebody else. */
  isOwner: boolean
  verified: boolean
  review: ReviewStatus
  reviewNote: string | null
  hasPackage: boolean
}

type Package = { bookingMode: string; serviceCatalog?: { lockedBookingMode: string | null } | null }
/** Only these are given to a request of a customer (lib/matching). */
const canBeFound = ({ bookingMode, serviceCatalog }: Package) =>
  ['direct_booking', 'quote_first'].includes(serviceCatalog?.lockedBookingMode?.trim() || bookingMode)

/** The business this person owns, or else the one they work in. */
export async function getMyBusiness(): Promise<MyBusiness | null> {
  const [{ data: workspaces }, { companies }] = await Promise.all([
    api.get<Array<{ id: string; name: string; isOwner: boolean; role: string }>>('/workspaces/me'),
    getBusinessKycStatus(),
  ])
  const own = workspaces.find((workspace) => workspace.isOwner) ?? workspaces.find((workspace) => workspace.role !== 'client')
  if (!own) return null
  const packages = await api.get<Package[]>(`/workspaces/${own.id}/service-packages`).catch(() => null)
  const status = companies.find((company) => company.companyId === own.id)
  return {
    id: own.id,
    name: own.name,
    isOwner: own.isOwner,
    verified: status?.kycStatus === 'verified',
    review: (status?.submission?.status as ReviewStatus | undefined) ?? 'none',
    reviewNote: status?.submission?.reviewNote ?? null,
    hasPackage: Array.isArray(packages?.data) && packages.data.some(canBeFound),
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
