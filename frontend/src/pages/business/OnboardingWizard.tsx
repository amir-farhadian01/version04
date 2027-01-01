import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../../lib/api'
import { closesAfter } from '../../lib/hours'

// ── Types ───────────────────────────────────────────────────

interface BusinessHours {
  monday:    { open: string; close: string; isOpen: boolean }
  tuesday:   { open: string; close: string; isOpen: boolean }
  wednesday: { open: string; close: string; isOpen: boolean }
  thursday:  { open: string; close: string; isOpen: boolean }
  friday:    { open: string; close: string; isOpen: boolean }
  saturday:  { open: string; close: string; isOpen: boolean }
  sunday:    { open: string; close: string; isOpen: boolean }
}

interface ServiceForm {
  title: string
  category: string
  price: string
  description: string
}

interface PackageForm {
  name: string
  price: string
  duration: string
  description: string
  serviceCatalogId: string
}

// A row of the public GET /api/service-catalog root list (ONBOARD-CATALOG-001).
// ServiceCatalog.id is the only valid value for PackageForm.serviceCatalogId —
// legacy Service.id is a different entity and must never appear here.
interface CatalogOption {
  id: string
  name: string
  category: string | null
}

interface StaffInviteForm {
  email: string
  role: string
}

const DAYS: (keyof BusinessHours)[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

const DAY_LABELS: Record<keyof BusinessHours, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
}

const STAFF_ROLES = ['employee', 'manager', 'viewer']

function defaultHours(): BusinessHours {
  return {
    monday:    { open: '09:00', close: '17:00', isOpen: true },
    tuesday:   { open: '09:00', close: '17:00', isOpen: true },
    wednesday: { open: '09:00', close: '17:00', isOpen: true },
    thursday:  { open: '09:00', close: '17:00', isOpen: true },
    friday:    { open: '09:00', close: '17:00', isOpen: true },
    saturday:  { open: '10:00', close: '15:00', isOpen: false },
    sunday:    { open: '10:00', close: '15:00', isOpen: false },
  }
}

function emptyServiceForm(): ServiceForm {
  return { title: '', category: '', price: '', description: '' }
}

function emptyPackageForm(): PackageForm {
  return { name: '', price: '', duration: '60', description: '', serviceCatalogId: '' }
}

// Stripe endpoints answer with the shared envelope { data: { ...payload } }.
// `connected` must come strictly from the authoritative status payload —
// anything else (undefined, missing, error) is treated as not connected.
function stripeConnected(res: unknown): boolean {
  const payload = (res as { data?: { data?: { connected?: unknown } } } | undefined)?.data?.data
  return payload?.connected === true
}

// ── Step Indicator ──────────────────────────────────────────

const STEP_LABELS = ['Hours', 'Service', 'Package', 'Staff', 'Payment']

function StepIndicator({ current }: { current: number }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 24, padding: '20px 0 8px' }}>
      {STEP_LABELS.map((label, i) => {
        const active = i === current
        const done = i < current
        return (
          <div key={i} style={{ textAlign: 'center' }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13,
                fontWeight: 700,
                background: done ? 'var(--success-fill)' : active ? 'var(--primary-fill)' : 'var(--bg3)',
                color: done || active ? '#fff' : 'var(--text3)',
                transition: 'background 0.3s',
              }}
            >
              {done ? '✓' : i + 1}
            </div>
            <div
              style={{
                fontSize: 10,
                marginTop: 4,
                color: active ? 'var(--primary)' : 'var(--text3)',
                fontWeight: active ? 600 : 400,
              }}
            >
              {label}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── Helper Layout ───────────────────────────────────────────

function StepCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div style={{ padding: '0 14px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{title}</div>
        {subtitle && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>{subtitle}</div>}
      </div>
      {children}
    </div>
  )
}

// ── Step 1: Business Hours ──────────────────────────────────

function BusinessHoursStep({
  hours,
  setHours,
  error,
}: {
  hours: BusinessHours
  setHours: (h: BusinessHours) => void
  error: string | null
}) {
  function toggleDay(day: keyof BusinessHours) {
    setHours({ ...hours, [day]: { ...hours[day], isOpen: !hours[day].isOpen } })
  }

  function updateTime(day: keyof BusinessHours, field: 'open' | 'close', value: string) {
    setHours({ ...hours, [day]: { ...hours[day], [field]: value } })
  }

  return (
    <div>
      {error && (
        <div role="alert" style={{ margin: '0 14px 10px', padding: 10, borderRadius: 8, background: 'rgba(255,59,48,0.15)', color: 'var(--red)', fontSize: 12 }}>{error}</div>
      )}
      {DAYS.map((day) => (
        <div
          key={day}
          style={{
            background: 'var(--card)',
            borderRadius: 12,
            padding: '12px 14px',
            margin: '0 14px 8px',
            border: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <button
            type="button"
            role="switch"
            aria-checked={hours[day].isOpen}
            aria-label={DAY_LABELS[day]}
            onClick={() => toggleDay(day)}
            style={{
              width: 40,
              height: 22,
              borderRadius: 11,
              cursor: 'pointer',
              background: hours[day].isOpen ? 'var(--success-fill)' : 'var(--bg3)',
              position: 'relative',
              transition: 'background 0.2s',
              flexShrink: 0,
              border: 'none',
              padding: 0,
            }}
          >
            <div
              style={{
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: '#fff',
                position: 'absolute',
                top: 2,
                left: hours[day].isOpen ? 20 : 2,
                transition: 'left 0.2s',
              }}
            />
          </button>
          <span style={{ fontSize: 13, fontWeight: 600, color: hours[day].isOpen ? 'var(--text)' : 'var(--text3)', width: 80 }}>
            {DAY_LABELS[day]}
          </span>
          {hours[day].isOpen && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="time"
                value={hours[day].open}
                onChange={(e) => updateTime(day, 'open', e.target.value)}
                style={{
                  background: 'var(--bg3)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  padding: '4px 8px',
                  fontSize: 12,
                  color: 'var(--text)',
                  width: 90,
                }}
              />
              <span style={{ fontSize: 12, color: 'var(--text3)' }}>to</span>
              <input
                type="time"
                value={hours[day].close}
                onChange={(e) => updateTime(day, 'close', e.target.value)}
                style={{
                  background: 'var(--bg3)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  padding: '4px 8px',
                  fontSize: 12,
                  color: 'var(--text)',
                  width: 90,
                }}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ── Step 2: First Service ───────────────────────────────────

function ServiceStep({
  form,
  setForm,
  error,
}: {
  form: ServiceForm
  setForm: (f: ServiceForm) => void
  error: string | null
}) {
  return (
    <StepCard title="Create Your First Service" subtitle="Define a service customers can book">
      {error && (
        <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,59,48,0.15)', color: 'var(--red)', fontSize: 12 }}>{error}</div>
      )}
      <input
        placeholder="Service title *"
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '12px 14px',
          fontSize: 13,
          color: 'var(--text)',
          width: '100%',
          boxSizing: 'border-box',
        }}
      />
      <input
        placeholder="Category (e.g., Plumbing, Haircut)"
        value={form.category}
        onChange={(e) => setForm({ ...form, category: e.target.value })}
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '12px 14px',
          fontSize: 13,
          color: 'var(--text)',
          width: '100%',
          boxSizing: 'border-box',
        }}
      />
      <input
        placeholder="Price (CAD in cents, e.g. 5000 for $50)"
        value={form.price}
        onChange={(e) => setForm({ ...form, price: e.target.value })}
        type="number"
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '12px 14px',
          fontSize: 13,
          color: 'var(--text)',
          width: '100%',
          boxSizing: 'border-box',
        }}
      />
      <textarea
        placeholder="Description (optional)"
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
        rows={3}
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '12px 14px',
          fontSize: 13,
          color: 'var(--text)',
          width: '100%',
          boxSizing: 'border-box',
          resize: 'vertical',
          fontFamily: 'inherit',
        }}
      />
    </StepCard>
  )
}

// ── Step 3: First Package ───────────────────────────────────

function PackageStep({
  form,
  setForm,
  catalog,
  catalogLoading,
  catalogError,
  error,
}: {
  form: PackageForm
  setForm: (f: PackageForm) => void
  catalog: CatalogOption[]
  catalogLoading: boolean
  catalogError: string | null
  error: string | null
}) {
  return (
    <StepCard title="Create Your First Package" subtitle="Packages combine services with pricing and duration">
      {error && (
        <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,59,48,0.15)', color: 'var(--red)', fontSize: 12 }}>{error}</div>
      )}
      {catalogLoading && (
        <div style={{ textAlign: 'center', color: 'var(--text3)', fontSize: 12 }}>Loading service catalog…</div>
      )}
      {catalogError && (
        <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,59,48,0.15)', color: 'var(--red)', fontSize: 12 }}>{catalogError}</div>
      )}
      {!catalogLoading && !catalogError && catalog.length === 0 && (
        <div style={{ textAlign: 'center', padding: 16, color: 'var(--text3)', fontSize: 12 }}>
          No service catalogs are available yet. Please contact support.
        </div>
      )}
      <input
        placeholder="Package name *"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '12px 14px',
          fontSize: 13,
          color: 'var(--text)',
          width: '100%',
          boxSizing: 'border-box',
        }}
      />
      <select
        value={form.serviceCatalogId}
        onChange={(e) => setForm({ ...form, serviceCatalogId: e.target.value })}
        disabled={catalogLoading || catalogError != null || catalog.length === 0}
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '12px 14px',
          fontSize: 13,
          color: 'var(--text)',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <option value="">Select a service...</option>
        {catalog.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          placeholder="Price (cents) *"
          value={form.price}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
          type="number"
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: '12px 14px',
            fontSize: 13,
            color: 'var(--text)',
            width: '50%',
            boxSizing: 'border-box',
          }}
        />
        <input
          placeholder="Duration (min) *"
          value={form.duration}
          onChange={(e) => setForm({ ...form, duration: e.target.value })}
          type="number"
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: '12px 14px',
            fontSize: 13,
            color: 'var(--text)',
            width: '50%',
            boxSizing: 'border-box',
          }}
        />
      </div>
      <textarea
        placeholder="Description (optional)"
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
        rows={2}
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          padding: '12px 14px',
          fontSize: 13,
          color: 'var(--text)',
          width: '100%',
          boxSizing: 'border-box',
          resize: 'vertical',
          fontFamily: 'inherit',
        }}
      />
    </StepCard>
  )
}

// ── Step 4: Staff Invitation ────────────────────────────────

function StaffStep({
  invites,
  addInvite,
  removeInvite,
  updateInvite,
  error,
}: {
  invites: StaffInviteForm[]
  addInvite: () => void
  removeInvite: (i: number) => void
  updateInvite: (i: number, f: StaffInviteForm) => void
  error: string | null
}) {
  return (
    <StepCard title="Invite Staff Members" subtitle="Optional — you can skip and invite later">
      {error && (
        <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,59,48,0.15)', color: 'var(--red)', fontSize: 12 }}>{error}</div>
      )}
      {invites.length === 0 && (
        <div style={{ textAlign: 'center', padding: 30, color: 'var(--text3)', fontSize: 12 }}>
          No staff invitations yet.
        </div>
      )}
      {invites.map((inv, i) => (
        <div
          key={i}
          style={{
            background: 'var(--card)',
            borderRadius: 12,
            padding: 12,
            border: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <input
            placeholder="Email"
            value={inv.email}
            onChange={(e) => updateInvite(i, { ...inv, email: e.target.value })}
            style={{
              background: 'var(--bg3)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: '8px 10px',
              fontSize: 12,
              color: 'var(--text)',
              flex: 1,
            }}
          />
          <select
            value={inv.role}
            onChange={(e) => updateInvite(i, { ...inv, role: e.target.value })}
            style={{
              background: 'var(--bg3)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: '8px 10px',
              fontSize: 12,
              color: 'var(--text)',
            }}
          >
            {STAFF_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button
            type="button"
            aria-label="Remove staff invitation"
            onClick={() => removeInvite(i)}
            style={{ cursor: 'pointer', color: 'var(--red)', fontSize: 18, flexShrink: 0, border: 'none', background: 'none', padding: 0 }}
            title="Remove"
          >
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={addInvite}
        style={{
          cursor: 'pointer',
          padding: '10px 14px',
          background: 'var(--card)',
          border: '1px dashed var(--border)',
          borderRadius: 10,
          textAlign: 'center',
          fontSize: 12,
          color: 'var(--primary)',
          fontWeight: 600,
          fontFamily: 'inherit',
          width: '100%',
        }}
      >
        + Add Staff Invitation
      </button>
    </StepCard>
  )
}

// ── Step 5: Payment Setup ───────────────────────────────────

function PaymentStep({
  stripeLinked,
  stripePending,
  statusChecking,
  statusError,
  connectError,
  onCheckStatus,
}: {
  stripeLinked: boolean
  stripePending: boolean
  statusChecking: boolean
  statusError: boolean
  connectError: string | null
  onCheckStatus: () => void
}) {
  return (
    <StepCard title="Payment Setup" subtitle="Link your Stripe account">
      {connectError && (
        <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,59,48,0.15)', color: 'var(--red)', fontSize: 12 }}>{connectError}</div>
      )}

      {!stripeLinked && stripePending && (
        <div style={{ background: 'var(--card)', borderRadius: 16, padding: 18, border: '1px solid var(--border)', textAlign: 'center' }}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>⏳</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Waiting for Stripe…</div>
          <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.5 }}>
            Finish the Stripe setup in the window that opened, then select &quot;Check connection status&quot; below to confirm your connection.
          </div>
        </div>
      )}

      {/* A failed status verification is ALWAYS surfaced — even when the
          workspace was previously linked. The connected badge then shows the
          last-confirmed state, explicitly qualified as stale; a network error
          never infers disconnection or changes the eligibility claim. */}
      {statusError && (
        <div role="alert" style={{ padding: 10, borderRadius: 8, background: 'rgba(255,159,10,0.15)', color: 'var(--text2)', fontSize: 12 }}>
          {stripeLinked
            ? <>Couldn&apos;t verify your Stripe connection status — showing your last confirmed connection. Please try again.</>
            : <>Couldn&apos;t verify your Stripe connection status. Please try again.</>}
        </div>
      )}

      {/* Refresh is available in every state: a later authoritative check may
          confirm (`true`) or clear a stale connected badge (`false`). */}
      <button
        type="button"
        onClick={onCheckStatus}
        disabled={statusChecking}
        style={{
          padding: '8px 14px',
          borderRadius: 8,
          border: '1px solid var(--border)',
          background: 'transparent',
          color: 'var(--text2)',
          fontSize: 12,
          cursor: statusChecking ? 'default' : 'pointer',
        }}
      >
        {statusChecking ? 'Checking…' : 'Check connection status'}
      </button>
      {stripeLinked ? (
        <div
          style={{
            background: 'rgba(15,201,138,0.12)',
            borderRadius: 12,
            padding: 20,
            border: '1px solid rgba(15,201,138,0.3)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 36 }}>✅</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--secondary)' }}>Stripe Connected</div>
          <div style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center' }}>
            Stripe account connection recorded. This does not confirm payment availability.
          </div>
          {statusError && (
            <div style={{ fontSize: 11, color: 'var(--text2)', textAlign: 'center' }}>
              ⚠️ Showing your last confirmed connection — a fresh check just failed.
            </div>
          )}
        </div>
      ) : (
        <div
          style={{
            background: 'var(--card)',
            borderRadius: 12,
            padding: 20,
            border: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 36 }}>💳</div>
          <div style={{ fontSize: 13, color: 'var(--text2)', textAlign: 'center', lineHeight: 1.5 }}>
            Link your Stripe account to continue payment setup.
            <br />
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>You can skip this step and set it up later.</span>
          </div>
        </div>
      )}
    </StepCard>
  )
}

// ── Main Onboarding Wizard ──────────────────────────────────

export default function OnboardingWizard() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const navigate = useNavigate()

  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [completed, setCompleted] = useState(false)

  // Step 1 state
  const [hours, setHours] = useState<BusinessHours>(defaultHours())
  const [hoursError, setHoursError] = useState<string | null>(null)
  // Saving replaces the whole week, so what is saved already is shown first.
  // Answers how many days were saved before, or null when that could not be read.
  const savedHours = useRef<Promise<number | null>>(Promise.resolve(0))
  const [hoursKnown, setHoursKnown] = useState(false)

  useEffect(() => {
    if (!workspaceId) return
    let cancelled = false
    setHoursKnown(false)
    savedHours.current = Promise.resolve(api.get(`/workspace/${workspaceId}/panel/details`))
      .then((res) => {
        const saved: { dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }[] =
          (res as { data?: { data?: { hours?: [] } } } | undefined)?.data?.data?.hours ?? []
        if (cancelled) return null
        if (saved.length) setHours(() => {
          const week = defaultHours()
          for (const { dayOfWeek, isOpen, openTime, closeTime } of saved) {
            week[DAYS[(dayOfWeek + 6) % 7]!] = { isOpen, open: openTime, close: closeTime }
          }
          return week
        })
        setHoursKnown(true)
        return saved.length
      })
      .catch(() => {
        if (!cancelled) setHoursError('Your saved hours did not load. Reload the page.')
        return null
      })
    return () => { cancelled = true }
  }, [workspaceId])

  // Step 2 state
  const [service, setService] = useState<ServiceForm>(emptyServiceForm())
  const [serviceError, setServiceError] = useState<string | null>(null)

  // Step 3 state
  const [pkg, setPkg] = useState<PackageForm>(emptyPackageForm())
  // ONBOARD-CATALOG-001: real ServiceCatalog options for the package step.
  const [catalogList, setCatalogList] = useState<CatalogOption[]>([])
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [packageError, setPackageError] = useState<string | null>(null)

  // Step 4 state
  const [invites, setInvites] = useState<StaffInviteForm[]>([])
  const [staffError, setStaffError] = useState<string | null>(null)

  // Step 5 state
  const [stripeLinked, setStripeLinked] = useState(false)
  const [stripePending, setStripePending] = useState(false)
  const [statusChecking, setStatusChecking] = useState(false)
  const [statusError, setStatusError] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  // Monotonic request ids: any response whose id is no longer current
  // (unmount / workspace change / superseded request) is discarded before
  // it can open a popup or write state.
  const statusReqRef = useRef(0)
  const connectReqRef = useRef(0)

  // Check stripe status on mount / workspace change. Authoritative payload:
  // { data: { connected } }. Only a strict `true` from the server may mark the
  // workspace connected; a false response resets any stale local "linked"
  // state; a failure surfaces a recoverable status error (unknown ≠ unconnected).
  useEffect(() => {
    if (!workspaceId) return
    // New workspace context: drop the previous workspace's connection state
    // immediately so nothing stale can leak into the new context.
    setStripeLinked(false)
    setStripePending(false)
    setStatusChecking(false)
    setStatusError(false)
    setConnectError(null)
    // A connect still in flight for the previous workspace must not leave the
    // new workspace stuck on "Connecting...".
    setConnecting(false)
    const reqId = ++statusReqRef.current
    api.get(`/workspace/${workspaceId}/finance/stripe-status`)
      .then((res) => {
        if (reqId === statusReqRef.current) setStripeLinked(stripeConnected(res))
      })
      .catch(() => {
        // Unknown ≠ unconnected: show the recoverable status error instead of
        // silently presenting the workspace as unconnected.
        if (reqId === statusReqRef.current) setStatusError(true)
      })
    return () => {
      // Lifecycle invalidation: on unmount or workspace switch, discard every
      // in-flight status read and connect flow — a late POST must not open a
      // popup or write state for the previous workspace.
      statusReqRef.current += 1
      connectReqRef.current += 1
    }
  }, [workspaceId])

  // ONBOARD-CATALOG-001: fetch the REAL service catalog for package creation
  // (step index 2). Packages must reference ServiceCatalog.id — never legacy
  // Service.id. Loading/error/empty are honest states; a broken or malformed
  // catalog blocks package creation instead of silently degrading.
  useEffect(() => {
    if (step !== 2) return
    let cancelled = false
    setCatalogLoading(true)
    setCatalogError(null)
    api
      .get('/service-catalog')
      .then((res) => {
        if (cancelled) return
        const payload = (res as { data?: { items?: unknown } } | undefined)?.data
        const items = Array.isArray(payload?.items) ? (payload!.items as unknown[]) : null
        if (items === null) {
          setCatalogList([])
          setCatalogError('Service catalog returned an unexpected response')
          return
        }
        setCatalogList(
          items
            .map((raw) => {
              const c = raw as { id?: unknown; name?: unknown; category?: unknown }
              return {
                id: typeof c.id === 'string' ? c.id : '',
                name: typeof c.name === 'string' ? c.name : '',
                category: typeof c.category === 'string' ? c.category : null,
              }
            })
            .filter((c) => c.id !== '' && c.name !== ''),
        )
        setCatalogError(null)
      })
      .catch(() => {
        if (!cancelled) setCatalogError('Could not load the service catalog')
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [step])

  // ── Step actions ──────────────────────────────────────────

  async function saveHours() {
    if (!hoursKnown) {
      setSaving(true)
      const days = await savedHours.current
      setSaving(false)
      // Hours that only now appeared are looked at before they are saved again.
      if (days !== 0) return
    }
    if (DAYS.some((day) => hours[day].isOpen && !closesAfter(hours[day].open, hours[day].close))) {
      setHoursError('Each open day needs a closing time after its opening time, or after midnight and no later than 06:00.')
      return
    }
    setSaving(true)
    setHoursError(null)
    try {
      // The hours that bookings are checked against; Sunday is day 0.
      await api.put(`/workspace/${workspaceId}/panel/hours`, {
        hours: DAYS.map((day) => ({
          dayOfWeek: (DAYS.indexOf(day) + 1) % 7,
          isOpen: hours[day].isOpen,
          // A closed day still needs times.
          openTime: hours[day].open || '09:00',
          closeTime: hours[day].close || '17:00',
        })),
      })
      setStep(1)
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data
      setHoursError(data?.message ?? data?.error ?? 'Failed to save business hours')
    } finally {
      setSaving(false)
    }
  }

  async function saveService() {
    if (!service.title.trim()) {
      setServiceError('Title is required')
      return
    }
    if (!service.price || isNaN(Number(service.price)) || Number(service.price) <= 0) {
      setServiceError('A valid price is required')
      return
    }
    setSaving(true)
    setServiceError(null)
    try {
      // First-service creation keeps its own legacy contract (POST /services).
      // ONBOARD-CATALOG-001: the created Service.id must NOT preselect the
      // package catalog — Service.id ≠ ServiceCatalog.id. A real catalog item
      // is chosen explicitly on the next step.
      await api.post('/services', {
        title: service.title.trim(),
        category: service.category.trim() || null,
        price: Number(service.price),
        description: service.description.trim() || null,
      })
      setStep(2)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to create service'
      setServiceError(msg)
    } finally {
      setSaving(false)
    }
  }

  async function savePackage() {
    if (!pkg.name.trim()) {
      setPackageError('Package name is required')
      return
    }
    if (catalogLoading) {
      setPackageError('Service catalog is still loading — try again in a moment')
      return
    }
    if (catalogError) {
      setPackageError('Service catalog could not be loaded — go back and retry')
      return
    }
    if (!pkg.serviceCatalogId) {
      setPackageError('Please select a service')
      return
    }
    // Only real catalog ids may be submitted: the select lists nothing else,
    // so a legacy Service.id (or a stale id) can never pass this guard.
    if (!catalogList.some((c) => c.id === pkg.serviceCatalogId)) {
      setPackageError('Please select a service from the catalog')
      return
    }
    if (!pkg.price || isNaN(Number(pkg.price)) || Number(pkg.price) <= 0) {
      setPackageError('A valid price is required')
      return
    }
    if (!pkg.duration || isNaN(Number(pkg.duration)) || Number(pkg.duration) <= 0) {
      setPackageError('A valid duration is required')
      return
    }
    setSaving(true)
    setPackageError(null)
    try {
      await api.post(`/workspaces/${workspaceId}/service-packages`, {
        name: pkg.name.trim(),
        serviceCatalogId: pkg.serviceCatalogId,
        // ONBOARD-CATALOG-001: explicit inherit mode — the backend requires a
        // valid bookingMode, and 'inherit_from_catalog' defers to the catalog's
        // lockedBookingMode instead of guessing one client-side.
        bookingMode: 'inherit_from_catalog',
        finalPrice: Number(pkg.price),
        durationMinutes: Number(pkg.duration),
        description: pkg.description.trim() || null,
      })
      setStep(3)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to create package'
      setPackageError(msg)
    } finally {
      setSaving(false)
    }
  }

  async function saveStaff() {
    if (invites.length === 0) {
      // Allow skip
      setStep(4)
      return
    }

    setSaving(true)
    setStaffError(null)
    try {
      for (const inv of invites) {
        if (inv.email.trim()) {
          await api.post(`/staff/${workspaceId}/invite`, {
            email: inv.email.trim(),
            role: inv.role,
          })
        }
      }
      setStep(4)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to invite staff'
      setStaffError(msg)
    } finally {
      setSaving(false)
    }
  }

  function skipStaff() {
    setStep(4)
  }

  async function connectStripe() {
    if (connecting) return // ignore duplicate activation while a connect is pending
    setConnecting(true)
    setConnectError(null)
    setStatusError(false)
    const reqId = ++connectReqRef.current
    try {
      const res = await api.post(`/workspace/${workspaceId}/finance/stripe-connect`)
      // Unmounted or workspace switched mid-flight: a late POST must not open
      // a popup or write state for the previous workspace.
      if (reqId !== connectReqRef.current) return
      // Provider envelope: { data: { stateToken, authorizeUrl } }
      const authorizeUrl: string | undefined = res.data?.data?.authorizeUrl
      if (!authorizeUrl) {
        // Recoverable: the provider did not hand us a setup link.
        setConnectError('Stripe did not return a setup link. Please try again.')
        return
      }
      const opened = window.open(authorizeUrl, '_blank')
      if (reqId !== connectReqRef.current) return
      if (!opened) {
        setConnectError('Your browser blocked the Stripe setup window. Please allow pop-ups and try again.')
        return
      }
      // Opening setup is NOT connecting. One bounded authoritative recheck runs
      // immediately; a false result leaves the workspace explicitly unconfirmed
      // ("Waiting for Stripe…") until an authoritative status check confirms.
      setStripePending(true)
      await recheckStripeStatus()
    } catch (err: unknown) {
      // A stale rejection belongs to a previous workspace/request and must not
      // surface its error on the current one.
      if (reqId !== connectReqRef.current) return
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to connect Stripe'
      setConnectError(msg)
    } finally {
      // Guarded like the catch: a stale finally must not clear a *newer*
      // request's connecting state (e.g. the new workspace's in-flight connect).
      if (reqId === connectReqRef.current) setConnecting(false)
    }
  }

  // One authoritative status check, shared by the post-setup recheck and the
  // explicit "Check connection status" action. Never infers success from a
  // failed check; a false result is applied in both directions — `true`
  // confirms, `false` actively clears any stale "connected" badge — while an
  // unconfirmed workspace stays in the pending state so the user can finish
  // Stripe setup later and refresh without re-opening Connect.
  async function recheckStripeStatus() {
    if (statusChecking) return
    setStatusChecking(true)
    setStatusError(false)
    const reqId = ++statusReqRef.current
    try {
      const status = await api.get(`/workspace/${workspaceId}/finance/stripe-status`)
      if (reqId !== statusReqRef.current) return
      const linked = stripeConnected(status)
      // The authoritative result is applied in BOTH directions: `true`
      // confirms, `false` clears any stale connected badge. The pending card
      // ("Waiting for Stripe…") is only cleared by a confirmed `true`.
      setStripeLinked(linked)
      if (linked) setStripePending(false)
    } catch {
      if (reqId === statusReqRef.current) setStatusError(true)
    } finally {
      if (reqId === statusReqRef.current) setStatusChecking(false)
    }
  }

  function skipPayment() {
    finishOnboarding()
  }

  function finishOnboarding() {
    setCompleted(true)
    setTimeout(() => {
      if (workspaceId) navigate(`/business/${workspaceId}`)
    }, 1500)
  }

  // ── Render ────────────────────────────────────────────────

  return (
    <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      {/* Header */}
      <div style={{ background: 'var(--bg)', padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button
          type="button"
          aria-label="Back to workspace"
          onClick={() => workspaceId && navigate(`/business/${workspaceId}`)}
          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', border: 'none', background: 'none', padding: 0 }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="var(--text)">
            <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
          </svg>
        </button>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Setup Wizard</div>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>
            {completed ? 'All done!' : `Step ${step + 1} of ${STEP_LABELS.length}`}
          </div>
        </div>
      </div>

      {/* Step Indicator */}
      {!completed && <StepIndicator current={step} />}

      {/* Content */}
      {/* Content: minHeight: 0 lets this flex item shrink below its content height so
          overflowY actually engages within the inset viewport above the shared nav. */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'none' }}>
        {completed ? (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <div style={{ fontSize: 64, marginBottom: 16 }}>🎉</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>Setup Complete!</div>
            <div style={{ fontSize: 13, color: 'var(--text3)' }}>Redirecting to your workspace...</div>
          </div>
        ) : (
          <>
            {step === 0 && (
              <>
                <BusinessHoursStep hours={hours} setHours={setHours} error={hoursError} />
                <div style={{ padding: '14px 14px 104px', display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={saveHours}
                    disabled={saving}
                    style={{
                      flex: 1,
                      background: saving ? 'var(--bg3)' : 'var(--primary-fill)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 14,
                      fontWeight: 700,
                      color: saving ? 'var(--text2)' : '#fff',
                      cursor: saving ? 'not-allowed' : 'pointer',
                      opacity: saving ? 0.6 : 1,
                      border: 'none',
                      fontFamily: 'inherit',
                    }}
                  >
                    {saving ? 'Saving...' : 'Next: Create Service →'}
                  </button>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <ServiceStep form={service} setForm={setService} error={serviceError} />
                <div style={{ padding: '14px 14px 104px', display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setStep(0)}
                    style={{
                      flex: 1,
                      background: 'var(--card)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 14,
                      fontWeight: 600,
                      color: 'var(--text2)',
                      cursor: 'pointer',
                      border: '1px solid var(--border)',
                      fontFamily: 'inherit',
                    }}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={saveService}
                    disabled={saving}
                    style={{
                      flex: 2,
                      background: saving ? 'var(--bg3)' : 'var(--primary-fill)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 14,
                      fontWeight: 700,
                      color: saving ? 'var(--text2)' : '#fff',
                      cursor: saving ? 'not-allowed' : 'pointer',
                      opacity: saving ? 0.6 : 1,
                      border: 'none',
                      fontFamily: 'inherit',
                    }}
                  >
                    {saving ? 'Saving...' : 'Next: Create Package →'}
                  </button>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <PackageStep
                  form={pkg}
                  setForm={setPkg}
                  catalog={catalogList}
                  catalogLoading={catalogLoading}
                  catalogError={catalogError}
                  error={packageError}
                />
                <div style={{ padding: '14px 14px 104px', display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    style={{
                      flex: 1,
                      background: 'var(--card)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 14,
                      fontWeight: 600,
                      color: 'var(--text2)',
                      cursor: 'pointer',
                      border: '1px solid var(--border)',
                      fontFamily: 'inherit',
                    }}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={savePackage}
                    disabled={saving}
                    style={{
                      flex: 2,
                      background: saving ? 'var(--bg3)' : 'var(--primary-fill)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 14,
                      fontWeight: 700,
                      color: saving ? 'var(--text2)' : '#fff',
                      cursor: saving ? 'not-allowed' : 'pointer',
                      opacity: saving ? 0.6 : 1,
                      border: 'none',
                      fontFamily: 'inherit',
                    }}
                  >
                    {saving ? 'Saving...' : 'Next: Invite Staff →'}
                  </button>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <StaffStep
                  invites={invites}
                  addInvite={() => setInvites([...invites, { email: '', role: 'employee' }])}
                  removeInvite={(i) => setInvites(invites.filter((_, idx) => idx !== i))}
                  updateInvite={(i, f) => setInvites(invites.map((inv, idx) => idx === i ? f : inv))}
                  error={staffError}
                />
                <div style={{ padding: '14px 14px 104px', display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    style={{
                      flex: 1,
                      background: 'var(--card)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 14,
                      fontWeight: 600,
                      color: 'var(--text2)',
                      cursor: 'pointer',
                      border: '1px solid var(--border)',
                      fontFamily: 'inherit',
                    }}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={skipStaff}
                    style={{
                      width: 100,
                      background: 'var(--card)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'var(--text3)',
                      cursor: 'pointer',
                      border: '1px solid var(--border)',
                      fontFamily: 'inherit',
                    }}
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    onClick={saveStaff}
                    disabled={saving}
                    style={{
                      flex: 1,
                      background: saving ? 'var(--bg3)' : 'var(--primary-fill)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 14,
                      fontWeight: 700,
                      color: saving ? 'var(--text2)' : '#fff',
                      cursor: saving ? 'not-allowed' : 'pointer',
                      opacity: saving ? 0.6 : 1,
                      border: 'none',
                      fontFamily: 'inherit',
                    }}
                  >
                    {saving ? 'Saving...' : 'Next: Payment →'}
                  </button>
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <PaymentStep
                  stripeLinked={stripeLinked}
                  stripePending={stripePending}
                  statusChecking={statusChecking}
                  statusError={statusError}
                  connectError={connectError}
                  onCheckStatus={recheckStripeStatus}
                />
                <div style={{ padding: '14px 14px 104px', display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    style={{
                      flex: 1,
                      background: 'var(--card)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 14,
                      fontWeight: 600,
                      color: 'var(--text2)',
                      cursor: 'pointer',
                      border: '1px solid var(--border)',
                      fontFamily: 'inherit',
                    }}
                  >
                    ← Back
                  </button>
                  {!stripeLinked && (
                    <button
                      type="button"
                      onClick={connectStripe}
                      disabled={connecting}
                      style={{
                        flex: 1,
                        background: connecting ? 'var(--bg3)' : 'var(--primary-fill)',
                        borderRadius: 12,
                        padding: '14px 0',
                        textAlign: 'center',
                        fontSize: 14,
                        fontWeight: 700,
                        color: connecting ? 'var(--text2)' : '#fff',
                        cursor: connecting ? 'not-allowed' : 'pointer',
                        opacity: connecting ? 0.6 : 1,
                        border: 'none',
                        fontFamily: 'inherit',
                      }}
                    >
                      {connecting ? 'Connecting...' : 'Connect Stripe'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={skipPayment}
                    style={{
                      width: 100,
                      background: 'var(--card)',
                      borderRadius: 12,
                      padding: '14px 0',
                      textAlign: 'center',
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'var(--secondary)',
                      cursor: 'pointer',
                      border: '1px solid var(--secondary)',
                      fontFamily: 'inherit',
                    }}
                  >
                    Finish
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>

    </div>
  )
}