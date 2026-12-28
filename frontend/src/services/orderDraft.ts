import api from '../lib/api.js';
import { useAuthStore } from '../store/authStore.js';
import type { Rebooking } from './rebooking.js';

export interface OrderDraft {
  categoryId?: string;
  categoryName?: string;
  serviceCatalogId?: string;
  serviceId?: string;
  serviceName?: string;
  packageId?: string;
  packageName?: string;
  businessId?: string;
  /** Whose package was chosen: this business is asked first. */
  businessName?: string;
  description?: string;
  photoUrls?: string[];
  address?: string;
  scheduledDate?: string;
  urgency?: 'normal' | 'high';
  budgetCents?: number;
  /** Server-side draft order id once the draft has been persisted via POST /orders/draft */
  orderId?: string;
  /** Set for a request that starts from an earlier order. */
  rebooking?: Rebooking;
  step: number;
  updatedAt: string;
}

const DRAFT_KEY = 'orderDraft';
const AUTOSAVE_INTERVAL_MS = 30_000;

type StoredDraft = OrderDraft & { ownerId?: string };

/** Who the open draft belongs to; stays known when the session ends while the page is open. */
let ownerId: string | undefined;

/** A draft with an owner is only given back to that person. One made before signing in has none. */
export function loadDraft(): OrderDraft | null {
  ownerId = useAuthStore.getState().user?.id;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const { ownerId: savedBy, ...draft } = JSON.parse(raw) as StoredDraft;
    if (savedBy && savedBy !== ownerId) return null;
    // Expire drafts older than 7 days
    const age = Date.now() - new Date(draft.updatedAt).getTime();
    if (age > 7 * 24 * 60 * 60 * 1000) {
      clearDraft();
      return null;
    }
    // A guest's draft belongs to the person who signs in, from the moment it is opened.
    if (!savedBy && ownerId) saveDraftLocally(draft);
    return draft;
  } catch {
    clearDraft();
    return null;
  }
}

export function saveDraftLocally(draft: OrderDraft): void {
  ownerId = useAuthStore.getState().user?.id ?? ownerId;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, ownerId }));
  } catch {
    // localStorage full or unavailable — silently skip
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

/** Draft keys that are wizard metadata, not questionnaire answers. */
const RESERVED_ANSWER_KEYS = new Set([
  'categoryId',
  'categoryName',
  'serviceCatalogId',
  'serviceId',
  'serviceName',
  'packageId',
  'packageName',
  'businessId',
  'businessName',
  'description',
  'photoUrls',
  'address',
  'scheduledDate',
  'urgency',
  'budgetCents',
  'orderId',
  'rebooking',
  'step',
  'updatedAt',
]);

/** Answers of an earlier order that the wizard cannot edit, such as a list; they are sent as they were. */
export function keptAnswers(draft: OrderDraft): Record<string, unknown> {
  return Object.fromEntries(Object.entries(draft.rebooking?.answers ?? {})
    .filter(([id, value]) => RESERVED_ANSWER_KEYS.has(id) || (typeof value === 'object' && value !== null)));
}

/**
 * DetailsStep stores questionnaire answers under their schema field ids as
 * top-level draft keys; extract them for the backend `answers` record.
 */
export function extractAnswers(draft: OrderDraft): Record<string, unknown> {
  const out: Record<string, unknown> = keptAnswers(draft);
  for (const [key, value] of Object.entries(draft)) {
    if (RESERVED_ANSWER_KEYS.has(key)) continue;
    if (value === null || value === undefined) continue;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Photo uploads are stored as bare URL strings in the draft; the backend
 * expects `{ url, fileName, mimeType, sizeBytes, fieldId? }` objects. When
 * the service schema has exactly one photo field the backend assigns its
 * fieldId; for zero or multiple photo fields the submit flow maps (or drops)
 * photos explicitly via `applyPhotoFieldMapping`.
 */
export interface OrderPhotoRow {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fieldId?: string;
}

export function extractPhotos(draft: OrderDraft): OrderPhotoRow[] {
  return (draft.photoUrls ?? [])
    .filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
    .map((url) => ({ url, fileName: '', mimeType: 'image/jpeg', sizeBytes: 0 }));
}

/**
 * Budget input (dollars, e.g. "55" or "55.5") → integer cents for
 * `Order.budget`. Mirrors the historical wizard logic: NaN, negative and
 * empty inputs yield `undefined` (no budget sent); values round to the
 * nearest cent (55.5 → 5550).
 */
export function parseBudgetDollars(input: string | number | null | undefined): number | undefined {
  const parsed = typeof input === 'number' ? input : parseFloat(input ?? '');
  if (Number.isNaN(parsed) || parsed < 0) return undefined;
  return Math.round(parsed * 100);
}

/** Returns the first `photo` field id of a questionnaire, or null when it has none. */
export function resolvePhotoFieldId(
  fields: Array<{ id?: string; type?: string }> | null | undefined,
): string | null {
  const photoField = (fields ?? []).find((f) => f && f.type === 'photo' && typeof f.id === 'string');
  return photoField ? (photoField.id as string) : null;
}

/**
 * Backend rule (lib/orderPhotosForValidate.ts): when the questionnaire has
 * exactly one photo field, fieldId may be omitted; otherwise every photo
 * needs an explicit fieldId, and photos are not accepted at all when the
 * schema declares no photo field. `null` fieldId therefore drops the photos.
 */
export function applyPhotoFieldMapping(
  photos: OrderPhotoRow[],
  photoFieldId: string | null,
): OrderPhotoRow[] {
  if (!photoFieldId) return [];
  return photos.map((p) => ({ ...p, fieldId: photoFieldId }));
}

export async function saveDraftToApi(draft: OrderDraft): Promise<string | null> {
  const token = useAuthStore.getState().token;
  if (!token) return null; // skip API save for unauthenticated users

  const serviceCatalogId = draft.serviceCatalogId ?? draft.serviceId;
  if (!serviceCatalogId) return null; // backend draft endpoints require a concrete service type

  // The server keeps the link to the earlier order; everything else is sent with the submit.
  if (draft.rebooking) {
    // A repeated send uses the same draft, so a lost answer never makes a second request.
    if (draft.orderId) return draft.orderId;
    const res = await api.post<{ data: { id: string } }>(`/orders/${draft.rebooking.originalOrderId}/reorder`, {});
    return res.data.data.id;
  }

  try {
    const fields: Record<string, unknown> = {
      description: draft.description || undefined,
      address: draft.address || undefined,
      scheduledAt: draft.scheduledDate || undefined,
      photos: extractPhotos(draft),
      answers: extractAnswers(draft),
    };
    if (draft.budgetCents && draft.budgetCents > 0) fields.budget = draft.budgetCents;

    if (draft.orderId) {
      const res = await api.put<{ id?: string }>(`/orders/draft/${draft.orderId}`, fields);
      return res.data?.id ?? draft.orderId;
    }

    const res = await api.post<{ id?: string }>('/orders/draft', {
      serviceCatalogId,
      entryPoint: draft.packageId || draft.businessId ? 'direct' : 'wizard',
      prefill: fields,
    });
    return res.data?.id ?? null;
  } catch {
    // API save failure is non-blocking for draft auto-save
    return null;
  }
}

export function startAutoSave(
  getDraft: () => OrderDraft,
  onSaved: (orderId: string | null) => void,
): () => void {
  const interval = setInterval(() => {
    const draft = getDraft();
    draft.updatedAt = new Date().toISOString();
    saveDraftLocally(draft);
    saveDraftToApi(draft).then(onSaved).catch(() => {});
  }, AUTOSAVE_INTERVAL_MS);

  return () => clearInterval(interval);
}