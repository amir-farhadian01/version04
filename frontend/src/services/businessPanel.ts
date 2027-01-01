import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../lib/api'

/** `own`: added by hand. `app`: booked in the app; the app keeps those details. */
export type From = 'own' | 'app'
export interface CustomerFields { name: string; phone: string | null; email: string | null; address: string | null; note: string | null }
export interface PanelCustomer extends CustomerFields { id: string; from: From }
export interface Appointment { id: string; from: From; startAt: string; endAt: string | null; job: string; customer: string; phone: string | null; address: string | null; canRemove: boolean }
export interface PanelHome { name: string; next: Appointment | null; unpaid: { count: number; cents: number }; requests: number }
export interface PanelPrice { id: string; name: string; description: string | null; minutes: number | null; service: string; price: number; active: boolean; fee: number; share: number }
export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE' | 'CANCELLED'
/** Money of an invoice is in cents. */
export interface InvoiceLine { description: string; quantity: number; unitPrice: number }
export interface Invoice {
  id: string
  status: InvoiceStatus
  customer: { displayName: string | null; email: string; phone?: string | null; address?: string | null } | null
  workspaceCustomer: { name: string; email: string | null; phone: string | null; address: string | null } | null
  workspace?: { name: string; address: string | null; phone: string | null }
  lineItems: InvoiceLine[]
  subtotal: number
  tax: number
  total: number
  notes: string | null
  createdAt: string
}

const key = (business: string, ...rest: unknown[]) => ['business-panel', business, ...rest]
const panel = (business: string) => `/workspace/${business}/panel`

export function usePanel<T>(business: string, path: string, params: Record<string, string> = {}) {
  return useQuery({
    queryKey: key(business, path, params),
    queryFn: async () => (await api.get<{ data: T }>(`${panel(business)}${path}`, { params })).data.data,
  })
}

export function useInvoices(business: string, page: number) {
  return useQuery({
    queryKey: key(business, 'invoices', page),
    queryFn: async () => (await api.get<{ data: Invoice[]; total: number; pageSize: number }>(`/workspace/${business}/invoices`, { params: { page, pageSize: 20 } })).data,
  })
}

export function useInvoice(business: string, id: string) {
  return useQuery({
    queryKey: key(business, 'invoice', id),
    queryFn: async () => (await api.get<{ data: Invoice }>(`/workspace/${business}/invoices/${id}`)).data.data,
  })
}

interface Change { method: 'post' | 'put' | 'delete'; url: string; body?: object }

/** Every change of the panel. Afterwards the panel reads everything again, because its pages show each other's data. */
export function usePanelChange<T = unknown>(business: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ method, url, body }: Change) => (method === 'delete' ? await api.delete<T>(url) : await api[method]<T>(url, body)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: key(business) }),
  })
}

export const panelUrl = {
  customers: (business: string, id?: string) => `${panel(business)}/customers${id ? `/${id}` : ''}`,
  appointments: (business: string, id?: string) => `${panel(business)}/appointments${id ? `/${id}` : ''}`,
  invoices: (business: string, path = '') => `/workspace/${business}/invoices${path}`,
  packages: (business: string, id?: string) => `/workspaces/${business}/service-packages${id ? `/${id}` : ''}`,
  stopPackage: (business: string, id: string) => `/workspaces/${business}/service-packages/${id}/archive`,
}

export interface DayHours { dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }
export interface BusinessDetails { name: string; about: string | null; phone: string | null; address: string | null; hours: DayHours[] }

export function useBusinessDetails(business: string) {
  return useQuery({ queryKey: key(business, 'details'), queryFn: async () => (await api.get<{ data: BusinessDetails }>(`${panel(business)}/details`)).data.data })
}

export function useSaveDetails(business: string) {
  const client = useQueryClient()
  return useMutation({
    // Only the owner may change the words about the business; an admin saves the hours.
    mutationFn: async ({ owner, hours, ...words }: Omit<BusinessDetails, 'hours'> & { owner: boolean; hours: DayHours[] }) => {
      if (owner) await api.put(`/companies/${business}`, words)
      await api.put(`${panel(business)}/hours`, { hours })
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key(business) }),
  })
}
