import { useState, useCallback, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { NavIcons } from '../../components/ui/phone/BottomNav'
import { useAuthStore } from '../../store/authStore'
import api from '../../lib/api'
import { Dialog } from '../../components/ui/dialog/Dialog'

/* ─── Types ─────────────────────────────────────────────────────────────── */
interface Address {
  id: string
  label: string
  street: string
  city: string
  province: string
  postalCode: string
  country?: string
  isDefault: boolean
}

interface Car {
  id: string
  label: string
  make: string
  model: string
  year?: number
  color?: string
  plate?: string
  isDefault: boolean
}

type FormErrors = Record<string, string>

function FormErrorSummary({ errors }: { errors: FormErrors }) {
  const entries = Object.entries(errors)
  if (entries.length === 0) return null
  return (
    <div tabIndex={-1} role="alert" aria-labelledby="profile-form-error-summary" className="mb-3 rounded-lg bg-nh-danger/10 px-3 py-2 text-xs text-nh-danger">
      <p id="profile-form-error-summary" className="font-semibold">Please correct the highlighted fields.</p>
      <ul className="mt-1 list-disc pl-4">{entries.map(([field, message]) => <li key={field}>{message}</li>)}</ul>
    </div>
  )
}

/* ─── Inline SVG Icons ──────────────────────────────────────────────────── */
const icons = {
  calendar: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-secondary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  heart: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-secondary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
    </svg>
  ),
  wallet: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-secondary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12V7H5a2 2 0 010-4h14v4" /><path d="M3 5v14a2 2 0 002 2h16v-5" /><path d="M18 12a2 2 0 000 4h4v-4z" />
    </svg>
  ),
  location: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-secondary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" />
    </svg>
  ),
  car: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-secondary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 17h14M5 17a2 2 0 01-2-2V9l3-5h12l3 5v6a2 2 0 01-2 2M5 17a2 2 0 002 2h10a2 2 0 002-2" /><circle cx="7" cy="15" r="1" /><circle cx="17" cy="15" r="1" />
    </svg>
  ),
  bell: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-secondary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 01-3.46 0" />
    </svg>
  ),
  help: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-secondary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  trash: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-secondary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
    </svg>
  ),
  settings: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-secondary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  ),
  edit: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-primary" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  camera: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
      <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" /><circle cx="12" cy="13" r="4" />
    </svg>
  ),
  share: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
  ),
  chevron: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-text-muted" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  ),
  chevronDown: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  ),
  logout: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
  qr: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><line x1="14" y1="14" x2="14" y2="14.01" /><line x1="18" y1="14" x2="18" y2="14.01" /><line x1="21" y1="14" x2="21" y2="14.01" /><line x1="14" y1="18" x2="14" y2="18.01" /><line x1="18" y1="18" x2="18" y2="18.01" /><line x1="21" y1="18" x2="21" y2="18.01" />
    </svg>
  ),
  copy: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
    </svg>
  ),
}

/* ─── Snackbar helper ──────────────────────────────────────────────────── */
function showSnack(msg: string) {
  const el = document.createElement('div')
  el.className = 'fixed bottom-[120px] left-1/2 -translate-x-1/2 bg-nh-surface text-nh-text px-5 py-3 rounded-[10px] text-[13px] z-[9999] border border-nh-border shadow-lg'
  el.textContent = msg
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 2500)
}

function MenuItem({ icon, title, onClick, to, pending }: { icon: React.ReactNode; title: string; onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void; to?: string; pending?: boolean }) {
  const rowClass = `w-full flex items-center gap-[14px] px-4 py-[14px] text-left bg-transparent border-0 hover:bg-white/[0.02] active:scale-[0.98] transition-all duration-150 ${pending ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`
  const rowContent = (
    <>
      {icon}
      <span className="flex-1 font-medium text-sm text-nh-text">{title}</span>
      {pending && <span className="px-[7px] py-[2px] bg-nh-border/50 text-nh-text-muted text-[10px] font-semibold rounded-[10px]">Coming soon</span>}
      {!pending && icons.chevron}
    </>
  )
  if (to) return <Link to={to} className={`${rowClass} no-underline`}>{rowContent}</Link>
  return <button type="button" aria-disabled={pending || undefined} onClick={pending ? () => showSnack(`${title} is not available yet — it is planned for a future release.`) : onClick} className={rowClass}>{rowContent}</button>
}

/* ═══════════════════════════════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════════════════════════════ */
export default function Profile() {
  const { user, refreshUser, logout } = useAuthStore()
  const navigate = useNavigate()

  // Edit profile modal
  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editErrors, setEditErrors] = useState<FormErrors>({})

  // Address management
  const [showAddresses, setShowAddresses] = useState(false)
  const [addresses, setAddresses] = useState<Address[]>([])
  const [addrLoading, setAddrLoading] = useState(false)
  const [addrModal, setAddrModal] = useState<{ existing?: Address } | null>(null)
  const [addrLabel, setAddrLabel] = useState('')
  const [addrStreet, setAddrStreet] = useState('')
  const [addrCity, setAddrCity] = useState('')
  const [addrProvince, setAddrProvince] = useState('')
  const [addrPostal, setAddrPostal] = useState('')
  const [addrCountry, setAddrCountry] = useState('CA')
  const [addressErrors, setAddressErrors] = useState<FormErrors>({})

  // Car management
  const [showCars, setShowCars] = useState(false)
  const [cars, setCars] = useState<Car[]>([])
  const [carsLoading, setCarsLoading] = useState(false)
  const [carModal, setCarModal] = useState<{ existing?: Car } | null>(null)
  const [carLabel, setCarLabel] = useState('')
  const [carMake, setCarMake] = useState('')
  const [carModel, setCarModel] = useState('')
  const [carYear, setCarYear] = useState('')
  const [carColor, setCarColor] = useState('')
  const [carPlate, setCarPlate] = useState('')
  const [carErrors, setCarErrors] = useState<FormErrors>({})

  // Delete confirmation
  const [confirmDelete, setConfirmDelete] = useState<{ type: 'address' | 'car'; id: string; label: string } | null>(null)

  // Clear cache
  const [showClearCache, setShowClearCache] = useState(false)

  // Personal Info accordion
  const [personalInfoOpen, setPersonalInfoOpen] = useState(false)

  // Share dialog
  const [showShare, setShowShare] = useState(false)
  const [copied, setCopied] = useState(false)

  const editTriggerRef = useRef<HTMLElement | null>(null)
  const shareTriggerRef = useRef<HTMLElement | null>(null)
  const addressTriggerRef = useRef<HTMLElement | null>(null)
  const carTriggerRef = useRef<HTMLElement | null>(null)
  const clearCacheTriggerRef = useRef<HTMLElement | null>(null)
  const deleteTriggerRef = useRef<HTMLElement | null>(null)

  const closeEdit = useCallback(() => setEditOpen(false), [])
  const closeShare = useCallback(() => setShowShare(false), [])
  const closeAddress = useCallback(() => setAddrModal(null), [])
  const closeCar = useCallback(() => setCarModal(null), [])
  const closeClearCache = useCallback(() => setShowClearCache(false), [])

  // Username editing
  const [editUsername, setEditUsername] = useState('')
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null)
  const [usernameChecking, setUsernameChecking] = useState(false)
  const [usernameSuggestion, setUsernameSuggestion] = useState<string | null>(null)

  // Debounced username check
  const checkUsername = useCallback(async (val: string) => {
    if (val.length < 3) { setUsernameAvailable(null); setUsernameSuggestion(null); return }
    setUsernameChecking(true)
    try {
      const res = await api.get(`/users/validate-username?username=${encodeURIComponent(val)}`)
      setUsernameAvailable(res.data?.available ?? false)
      setUsernameSuggestion(res.data?.suggestion ?? null)
    } catch {
      setUsernameAvailable(null)
    }
    setUsernameChecking(false)
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { if (editUsername) checkUsername(editUsername) }, 500)
    return () => clearTimeout(timer)
  }, [editUsername, checkUsername])

  const userData = user
  const displayName = userData?.displayName || `${userData?.firstName ?? ''} ${userData?.lastName ?? ''}`.trim() || 'User'
  const email = userData?.email ?? ''
  const avatarUrl = userData?.avatarUrl ?? ''
  const userId = userData?.id ?? ''
  const username = userData?.username ?? userId
  const initial = displayName.charAt(0).toUpperCase()
  const hasBizRole = user?.roles?.some((role: string) =>
    ['provider', 'owner', 'platform_admin', 'developer', 'support', 'finance'].includes(role.toLowerCase())
  ) ?? false

  const profileDeepLink = `neighborly://user/${username}`
  const shareText = `Add me on Neighborly! My profile: ${profileDeepLink}`
  const supportsWebShare = typeof navigator !== 'undefined' && !!navigator.share

  /* ─── Data Loading ───────────────────────────────────────────────────── */
  const loadAddresses = async () => {
    setAddrLoading(true)
    try { const res = await api.get('/user-addresses'); setAddresses(res.data?.items ?? []) } catch { /* ignore */ }
    setAddrLoading(false)
  }
  const loadCars = async () => {
    setCarsLoading(true)
    try { const res = await api.get('/user-cars'); setCars(res.data?.items ?? []) } catch { /* ignore */ }
    setCarsLoading(false)
  }

  /* ─── Avatar Upload ──────────────────────────────────────────────────── */
  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const form = new FormData()
    form.append('file', file)
    try {
      const upload = await api.post('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      const url = upload.data?.url ?? ''
      if (url) {
        await api.put('/auth/me', { avatarUrl: url })
        await refreshUser()
        showSnack('Avatar updated')
      }
    } catch { showSnack('Failed to upload avatar') }
  }

  /* ─── Edit Profile ───────────────────────────────────────────────────── */
  const openEditProfile = (trigger?: HTMLElement) => {
    if (trigger) editTriggerRef.current = trigger
    setEditName(displayName)
    setEditEmail(email)
    setEditUsername(username as string || '')
    setUsernameAvailable(null)
    setUsernameSuggestion(null)
    setEditErrors({})
    setEditOpen(true)
  }
  const saveEditProfile = async () => {
    const name = editName.trim()
    const mail = editEmail.trim()
    const errors: FormErrors = {}
    if (name && name.length < 2) errors.name = 'Display name must contain at least 2 characters.'
    if (mail && !mail.includes('@')) errors.email = 'Enter a valid email address.'
    if (Object.keys(errors).length > 0) { setEditErrors(errors); return }
    setEditErrors({})
    if (name.length >= 2) {
      try {
        await api.put('/auth/me', { displayName: name })
        await refreshUser()
        showSnack('Display name updated')
      } catch { showSnack('Failed to update display name') }
    }
    if (mail.includes('@')) {
      try {
        await api.put('/auth/me/email', { email: mail })
        await refreshUser()
        showSnack('Email updated')
      } catch { showSnack('Failed to update email') }
    }
    // Username update
    if (editUsername && editUsername !== (username as string)) {
      try {
        await api.patch('/users/username', { username: editUsername })
        await refreshUser()
        showSnack('Username updated')
      } catch { showSnack('Failed to update username') }
    }
    setEditOpen(false)
  }

  /* ─── Clear Cache ────────────────────────────────────────────────────── */
  const handleClearCache = () => {
    const keysToKeep = ['neighborly-auth', 'neighborly-dark-mode']
    const allKeys = Object.keys(localStorage)
    for (const key of allKeys) {
      if (!keysToKeep.includes(key) && !key.startsWith('neighborly-admin')) {
        localStorage.removeItem(key)
      }
    }
    sessionStorage.clear()
    setShowClearCache(false)
    showSnack('Cache cleared successfully')
  }

  /* ─── Address CRUD ───────────────────────────────────────────────────── */
  const openAddrModal = (existing?: Address, trigger?: HTMLElement) => {
    if (trigger) addressTriggerRef.current = trigger
    setAddrLabel(existing?.label || '')
    setAddrStreet(existing?.street || '')
    setAddrCity(existing?.city || '')
    setAddrProvince(existing?.province || '')
    setAddrPostal(existing?.postalCode || '')
    setAddrCountry(existing?.country || 'CA')
    setAddressErrors({})
    setAddrModal({ existing })
  }
  const saveAddress = async () => {
    const errors: FormErrors = {}
    if (!addrLabel) errors.label = 'Label is required.'
    if (!addrStreet) errors.street = 'Street address is required.'
    if (!addrCity) errors.city = 'City is required.'
    if (!addrProvince) errors.province = 'Province or state is required.'
    if (!addrPostal) errors.postal = 'Postal code is required.'
    if (Object.keys(errors).length > 0) { setAddressErrors(errors); return }
    setAddressErrors({})
    const body = { label: addrLabel, street: addrStreet, city: addrCity, province: addrProvince, postalCode: addrPostal, country: addrCountry }
    try {
      if (addrModal?.existing) {
        await api.put(`/user-addresses/${addrModal.existing.id}`, body)
        showSnack('Address updated')
      } else {
        await api.post('/user-addresses', body)
        showSnack('Address added')
      }
      loadAddresses()
    } catch { showSnack('Failed to save address') }
    setAddrModal(null)
  }
  const deleteAddress = async (id: string) => {
    try { await api.delete(`/user-addresses/${id}`); showSnack('Address deleted'); loadAddresses() } catch { showSnack('Failed to delete address') }
    setConfirmDelete(null)
  }
  const setDefaultAddress = async (id: string) => {
    try { await api.put(`/user-addresses/${id}/default`); showSnack('Default address updated'); loadAddresses() } catch { showSnack('Failed to set default') }
  }

  /* ─── Car CRUD ───────────────────────────────────────────────────────── */
  const openCarModal = (existing?: Car, trigger?: HTMLElement) => {
    if (trigger) carTriggerRef.current = trigger
    setCarLabel(existing?.label || '')
    setCarMake(existing?.make || '')
    setCarModel(existing?.model || '')
    setCarYear(existing?.year?.toString() || '')
    setCarColor(existing?.color || '')
    setCarPlate(existing?.plate || '')
    setCarErrors({})
    setCarModal({ existing })
  }
  const saveCar = async () => {
    const errors: FormErrors = {}
    if (!carLabel) errors.label = 'Label is required.'
    if (!carMake) errors.make = 'Make is required.'
    if (!carModel) errors.model = 'Model is required.'
    if (Object.keys(errors).length > 0) { setCarErrors(errors); return }
    setCarErrors({})
    const body: Record<string, unknown> = { label: carLabel, make: carMake, model: carModel }
    if (carYear) body.year = parseInt(carYear)
    if (carColor) body.color = carColor
    if (carPlate) body.plate = carPlate
    try {
      if (carModal?.existing) {
        await api.put(`/user-cars/${carModal.existing.id}`, body)
        showSnack('Car updated')
      } else {
        await api.post('/user-cars', body)
        showSnack('Car added')
      }
      loadCars()
    } catch { showSnack('Failed to save car') }
    setCarModal(null)
  }
  const deleteCar = async (id: string) => {
    try { await api.delete(`/user-cars/${id}`); showSnack('Car deleted'); loadCars() } catch { showSnack('Failed to delete car') }
    setConfirmDelete(null)
  }
  const setDefaultCar = async (id: string) => {
    try { await api.put(`/user-cars/${id}/default`); showSnack('Default car updated'); loadCars() } catch { showSnack('Failed to set default') }
  }

  /* ─── Navigate to sub-screen ─────────────────────────────────────────── */
  const openAddresses = () => { setShowAddresses(true); loadAddresses() }
  const openCars = () => { setShowCars(true); loadCars() }

  /* ─── Share handlers ─────────────────────────────────────────────────── */
  const handleCopyProfileId = async () => {
    try {
      await navigator.clipboard.writeText(profileDeepLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { showSnack('Failed to copy') }
  }

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title: 'Neighborly Profile', text: shareText, url: profileDeepLink })
    } catch { /* user cancelled or unsupported */ }
  }


  const Divider = () => <div className="h-px bg-nh-border/50 ml-[50px] mr-4" />

  /* ─── Section Header Component ────────────────────────────────────────── */
  const SectionHeader = ({ title }: { title: string }) => (
    <div className="mx-[18px] mt-5 mb-2 first:mt-0">
      <h4 className="text-[13px] font-semibold text-[#888] tracking-[0.8px] uppercase mb-2">{title}</h4>
      <div className="border-b border-nh-border/40" />
    </div>
  )

  const addressFields = (
    <>
      <FormErrorSummary errors={addressErrors} />
      <label htmlFor="address-label" className="sr-only">Label</label><input id="address-label" value={addrLabel} onChange={e => setAddrLabel(e.target.value)} placeholder="Label (e.g. Home, Work)" aria-invalid={Boolean(addressErrors.label)} aria-describedby={addressErrors.label ? 'address-label-error' : undefined} className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />{addressErrors.label && <p id="address-label-error" className="text-xs text-nh-danger mb-2">{addressErrors.label}</p>}
      <label htmlFor="address-street" className="sr-only">Street Address</label><input id="address-street" value={addrStreet} onChange={e => setAddrStreet(e.target.value)} placeholder="Street Address" aria-invalid={Boolean(addressErrors.street)} aria-describedby={addressErrors.street ? 'address-street-error' : undefined} className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />{addressErrors.street && <p id="address-street-error" className="text-xs text-nh-danger mb-2">{addressErrors.street}</p>}
      <label htmlFor="address-city" className="sr-only">City</label><input id="address-city" value={addrCity} onChange={e => setAddrCity(e.target.value)} placeholder="City" aria-invalid={Boolean(addressErrors.city)} aria-describedby={addressErrors.city ? 'address-city-error' : undefined} className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />{addressErrors.city && <p id="address-city-error" className="text-xs text-nh-danger mb-2">{addressErrors.city}</p>}
      <label htmlFor="address-province" className="sr-only">Province or State</label><input id="address-province" value={addrProvince} onChange={e => setAddrProvince(e.target.value)} placeholder="Province / State" aria-invalid={Boolean(addressErrors.province)} aria-describedby={addressErrors.province ? 'address-province-error' : undefined} className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />{addressErrors.province && <p id="address-province-error" className="text-xs text-nh-danger mb-2">{addressErrors.province}</p>}
      <label htmlFor="address-postal" className="sr-only">Postal Code</label><input id="address-postal" value={addrPostal} onChange={e => setAddrPostal(e.target.value)} placeholder="Postal Code" aria-invalid={Boolean(addressErrors.postal)} aria-describedby={addressErrors.postal ? 'address-postal-error' : undefined} className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />{addressErrors.postal && <p id="address-postal-error" className="text-xs text-nh-danger mb-2">{addressErrors.postal}</p>}
      <label htmlFor="address-country" className="sr-only">Country</label><input id="address-country" value={addrCountry} onChange={e => setAddrCountry(e.target.value)} placeholder="Country (default: CA)" className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none" />
    </>
  )

  const carFields = (
    <>
      <FormErrorSummary errors={carErrors} />
      <label htmlFor="car-label" className="sr-only">Label</label><input id="car-label" value={carLabel} onChange={e => setCarLabel(e.target.value)} placeholder="Label (e.g. My Civic)" aria-invalid={Boolean(carErrors.label)} aria-describedby={carErrors.label ? 'car-label-error' : undefined} className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />{carErrors.label && <p id="car-label-error" className="text-xs text-nh-danger mb-2">{carErrors.label}</p>}
      <label htmlFor="car-make" className="sr-only">Make</label><input id="car-make" value={carMake} onChange={e => setCarMake(e.target.value)} placeholder="Make (e.g. Honda)" aria-invalid={Boolean(carErrors.make)} aria-describedby={carErrors.make ? 'car-make-error' : undefined} className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />{carErrors.make && <p id="car-make-error" className="text-xs text-nh-danger mb-2">{carErrors.make}</p>}
      <label htmlFor="car-model" className="sr-only">Model</label><input id="car-model" value={carModel} onChange={e => setCarModel(e.target.value)} placeholder="Model (e.g. Civic)" aria-invalid={Boolean(carErrors.model)} aria-describedby={carErrors.model ? 'car-model-error' : undefined} className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />{carErrors.model && <p id="car-model-error" className="text-xs text-nh-danger mb-2">{carErrors.model}</p>}
      <label htmlFor="car-year" className="sr-only">Year</label><input id="car-year" value={carYear} onChange={e => setCarYear(e.target.value)} placeholder="Year (e.g. 2020)" className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />
      <label htmlFor="car-color" className="sr-only">Color</label><input id="car-color" value={carColor} onChange={e => setCarColor(e.target.value)} placeholder="Color (optional)" className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none mb-2" />
      <label htmlFor="car-plate" className="sr-only">License Plate</label><input id="car-plate" value={carPlate} onChange={e => setCarPlate(e.target.value)} placeholder="License Plate (optional)" className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none" />
    </>
  )

  /* ─── Render: Sub-screens ────────────────────────────────────────────── */
  if (showAddresses) {
    return (
      <div className="flex flex-col h-full bg-nh-bg text-nh-text font-sans">
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-nh-border bg-nh-bg">
          <button onClick={() => setShowAddresses(false)} className="text-nh-text-secondary bg-transparent border-0 p-0 cursor-pointer">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <h2 className="font-display font-semibold text-base">My Addresses</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {addrLoading ? (
            <div role="status" aria-live="polite" aria-label="Loading addresses" className="flex justify-center p-10"><div aria-hidden="true" className="w-6 h-6 border-2 border-nh-primary/30 border-t-nh-primary rounded-full animate-spin" /></div>
          ) : addresses.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-nh-text-muted mb-4"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="mx-auto text-nh-text-muted" strokeWidth="1"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg></div>
              <p className="text-nh-text-secondary text-[15px] mb-4">No addresses yet</p>
              <button onClick={event => openAddrModal(undefined, event.currentTarget)} className="px-6 py-3 bg-nh-primary text-white border-0 rounded-[10px] font-semibold text-sm cursor-pointer">Add Address</button>
            </div>
          ) : (
            addresses.map(addr => (
              <AddressCard key={addr.id} addr={addr} onEdit={openAddrModal} onDelete={(id, trigger) => { deleteTriggerRef.current = trigger; setConfirmDelete({ type: 'address', id, label: addr.label || 'this address' }) }} onSetDefault={setDefaultAddress} />
            ))
          )}
        </div>
        {addresses.length > 0 && (
          <div className="fixed bottom-6 right-6">
            <button onClick={event => openAddrModal(undefined, event.currentTarget)} className="w-14 h-14 bg-nh-primary text-white border-0 rounded-full flex items-center justify-center shadow-lg cursor-pointer">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </button>
          </div>
        )}
        {addrModal && (
          <Dialog title={addrModal.existing ? 'Edit Address' : 'Add Address'} labelledBy="address-subscreen-modal-title" onClose={closeAddress} returnFocusRef={addressTriggerRef} overlayClassName="z-[1000] items-center" backdropClassName="bg-black/50" className="bg-nh-surface rounded-2xl w-full max-w-sm mx-4 p-6">
              <h3 id="address-subscreen-modal-title" className="text-nh-text font-display font-semibold text-lg mb-4">{addrModal.existing ? 'Edit Address' : 'Add Address'}</h3>
              {addressFields}
              <div className="flex justify-end gap-3 mt-5">
                <button onClick={closeAddress} className="px-4 py-2 rounded-lg text-nh-text-muted text-sm">Cancel</button>
                <button onClick={saveAddress} className="px-5 py-2 rounded-lg bg-nh-primary text-white text-sm font-semibold">{addrModal.existing ? 'Update' : 'Add'}</button>
              </div>
          </Dialog>
        )}
        {confirmDelete && <ConfirmDeleteModal onConfirm={() => confirmDelete.type === 'address' ? deleteAddress(confirmDelete.id) : deleteCar(confirmDelete.id)} onCancel={() => setConfirmDelete(null)} label={confirmDelete.label} returnFocusRef={deleteTriggerRef} />}
      </div>
    )
  }

  if (showCars) {
    return (
      <div className="flex flex-col h-full bg-nh-bg text-nh-text font-sans">
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-nh-border bg-nh-bg">
          <button onClick={() => setShowCars(false)} className="text-nh-text-secondary bg-transparent border-0 p-0 cursor-pointer">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <h2 className="font-display font-semibold text-base">My Cars</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {carsLoading ? (
            <div role="status" aria-live="polite" aria-label="Loading cars" className="flex justify-center p-10"><div aria-hidden="true" className="w-6 h-6 border-2 border-nh-primary/30 border-t-nh-primary rounded-full animate-spin" /></div>
          ) : cars.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-nh-text-muted mb-4"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="mx-auto text-nh-text-muted" strokeWidth="1"><path d="M5 17h14M5 17a2 2 0 01-2-2V9l3-5h12l3 5v6a2 2 0 01-2 2M5 17a2 2 0 002 2h10a2 2 0 002-2"/><circle cx="7" cy="15" r="1"/><circle cx="17" cy="15" r="1"/></svg></div>
              <p className="text-nh-text-secondary text-[15px] mb-4">No cars yet</p>
              <button onClick={event => openCarModal(undefined, event.currentTarget)} className="px-6 py-3 bg-nh-primary text-white border-0 rounded-[10px] font-semibold text-sm cursor-pointer">Add Car</button>
            </div>
          ) : (
            cars.map(car => (
              <CarCard key={car.id} car={car} onEdit={openCarModal} onDelete={(id, trigger) => { deleteTriggerRef.current = trigger; setConfirmDelete({ type: 'car', id, label: `${car.make} ${car.model}` || 'this car' }) }} onSetDefault={setDefaultCar} />
            ))
          )}
        </div>
        {cars.length > 0 && (
          <div className="fixed bottom-6 right-6">
            <button onClick={event => openCarModal(undefined, event.currentTarget)} className="w-14 h-14 bg-nh-primary text-white border-0 rounded-full flex items-center justify-center shadow-lg cursor-pointer">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </button>
          </div>
        )}
        {carModal && (
          <Dialog title={carModal.existing ? 'Edit Car' : 'Add Car'} labelledBy="car-subscreen-modal-title" onClose={closeCar} returnFocusRef={carTriggerRef} overlayClassName="z-[1000] items-center" backdropClassName="bg-black/50" className="bg-nh-surface rounded-2xl w-full max-w-sm mx-4 p-6">
              <h3 id="car-subscreen-modal-title" className="text-nh-text font-display font-semibold text-lg mb-4">{carModal.existing ? 'Edit Car' : 'Add Car'}</h3>
              {carFields}
              <div className="flex justify-end gap-3 mt-5">
                <button onClick={closeCar} className="px-4 py-2 rounded-lg text-nh-text-muted text-sm">Cancel</button>
                <button onClick={saveCar} className="px-5 py-2 rounded-lg bg-nh-primary text-white text-sm font-semibold">{carModal.existing ? 'Update' : 'Add'}</button>
              </div>
          </Dialog>
        )}
        {confirmDelete && <ConfirmDeleteModal onConfirm={() => confirmDelete.type === 'address' ? deleteAddress(confirmDelete.id) : deleteCar(confirmDelete.id)} onCancel={() => setConfirmDelete(null)} label={confirmDelete.label} returnFocusRef={deleteTriggerRef} />}
      </div>
    )
  }

  /* ─── Main Profile Screen ────────────────────────────────────────────── */
  return (
    <div className="relative h-full flex flex-col bg-nh-bg text-nh-text font-sans">

      {/* Body */}
      <div className="flex-1 overflow-y-auto pb-28 pt-8">
        {/* ═══ Profile Avatar Section (centered, with glow) ═══ */}
        <div className="flex flex-col items-center px-5 pb-6">
          <div className="relative inline-block mb-4">
            <label className="relative cursor-pointer group block">
              <div
                className="w-24 h-24 rounded-full bg-nh-primary-dim border-2 border-nh-primary overflow-hidden"
                style={{ boxShadow: '0 0 20px rgba(79,142,247,0.3)', animation: 'pulse-glow 2s ease-in-out infinite' }}
              >
                {avatarUrl ? <img src={avatarUrl} className="w-full h-full object-cover" alt="" /> :
                  <span className="flex items-center justify-center w-full h-full text-[32px] font-bold font-display text-nh-primary">{initial}</span>}
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-7 h-7 bg-nh-primary rounded-full flex items-center justify-center border-2 border-nh-bg">
                {icons.camera}
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadAvatar} />
            </label>
          </div>
           <h3 className="font-display font-bold text-xl text-nh-text text-center">{displayName}</h3>
           <p className="text-[13px] text-nh-text-muted mt-1 text-center">{email}</p>
           <div className="flex items-center justify-center gap-3 mt-3">
             <button onClick={event => openEditProfile(event.currentTarget)} className="px-4 py-2 rounded-[12px] bg-nh-primary text-white text-sm font-medium border-0 cursor-pointer flex items-center gap-1.5 hover:bg-nh-primary/90 active:scale-[0.95] transition-all duration-150">
               {icons.edit} Edit
             </button>
             <button
               onClick={event => { shareTriggerRef.current = event.currentTarget; setShowShare(true) }}
               className="px-4 py-2 rounded-[12px] bg-nh-primary text-white text-sm font-medium border-0 cursor-pointer flex items-center gap-1.5 hover:bg-nh-primary/90 active:scale-[0.95] transition-all duration-150"
             >
               {icons.share} Share
             </button>
           </div>
        </div>

        {/* ═══ Section 1: MY SERVICES ═══ */}
        <SectionHeader title="My Services" />
        <div className="mx-[18px] bg-[#1A1A1A] rounded-[20px] border-[0.5px] border-[#2A2A2A] overflow-hidden animate-fade-in" style={{ animationDelay: '0ms' }}>
          <MenuItem icon={icons.calendar} title="My Appointments" pending />
          <Divider />
          <MenuItem icon={icons.heart} title="Saved Businesses" pending />
          <Divider />
          <MenuItem icon={icons.wallet} title="Payments & Wallet" pending />
        </div>

        {/* ═══ Section 2: PERSONAL INFO (Accordion) ═══ */}
        <SectionHeader title="Personal Info" />
        <div className="mx-[18px] bg-[#1A1A1A] rounded-[20px] border-[0.5px] border-[#2A2A2A] overflow-hidden animate-fade-in" style={{ animationDelay: '100ms' }}>
          {/* Accordion Header */}
          <div
            onClick={() => setPersonalInfoOpen(!personalInfoOpen)}
            className="flex items-center gap-[14px] px-4 py-[14px] cursor-pointer hover:bg-white/[0.02] active:scale-[0.98] transition-all duration-150"
          >
            <div className="w-[44px] h-[44px] rounded-[12px] bg-nh-purple/15 flex items-center justify-center shrink-0">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-nh-purple" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 00-3-3.87" /><path d="M16 3.13a4 4 0 010 7.75" />
              </svg>
            </div>
            <span className="flex-1 font-medium text-sm text-nh-text">My Addresses & Cars</span>
            <span className={`transition-transform duration-300 ${personalInfoOpen ? 'rotate-180' : ''}`}>
              {icons.chevronDown}
            </span>
          </div>
          {/* Accordion Content */}
          <div
            className={`overflow-hidden transition-all duration-300 ease-in-out ${personalInfoOpen ? 'max-h-[200px] opacity-100' : 'max-h-0 opacity-0'}`}
          >
            <Divider />
            <div className={`transition-opacity duration-200 ${personalInfoOpen ? 'opacity-100' : 'opacity-0'}`} style={{ transitionDelay: personalInfoOpen ? '100ms' : '0ms' }}>
              <MenuItem icon={icons.location} title="My Addresses" onClick={openAddresses} />
            </div>
            <Divider />
            <div className={`transition-opacity duration-200 ${personalInfoOpen ? 'opacity-100' : 'opacity-0'}`} style={{ transitionDelay: personalInfoOpen ? '150ms' : '0ms' }}>
              <MenuItem icon={icons.car} title="My Cars" onClick={openCars} />
            </div>
          </div>
        </div>

        {/* ═══ Section 3: SETTINGS & SUPPORT ═══ */}
        <SectionHeader title="Settings & Support" />
        <div className="mx-[18px] bg-[#1A1A1A] rounded-[20px] border-[0.5px] border-[#2A2A2A] overflow-hidden animate-fade-in" style={{ animationDelay: '200ms' }}>
          <MenuItem icon={icons.bell} title="Notifications" to="/app/activity" />
          <Divider />
          <MenuItem icon={icons.help} title="Help & Support" to="/contact" />
          <Divider />
          <MenuItem icon={icons.trash} title="Clear Cache" onClick={event => { clearCacheTriggerRef.current = event.currentTarget; setShowClearCache(true) }} />
        </div>

        {/* ═══ Bottom Section ═══ */}
        <div className="mt-4 mx-[18px] mb-4 animate-fade-in" style={{ animationDelay: '300ms' }}>
          <div className="bg-[#1A1A1A] rounded-[20px] border-[0.5px] border-[#2A2A2A] overflow-hidden">
            <MenuItem icon={icons.settings} title="Settings" pending />
          </div>
          <button
            onClick={() => { logout(); navigate('/auth/login', { replace: true }) }}
            className="w-full mt-3 py-[14px] bg-nh-danger/5 border border-nh-danger rounded-[12px] text-nh-danger font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-nh-danger/10 transition-colors"
          >
            {icons.logout} Logout
          </button>
        </div>
        <div className="h-12" />
      </div>

      {/* Bottom Nav */}
      <div className="fixed bottom-6 left-0 right-0 flex justify-center pointer-events-none z-50">
        <div className="bg-nh-surface/95 backdrop-blur-xl border border-nh-border rounded-2xl px-2 py-2 flex items-center gap-1 shadow-lg shadow-black/20 pointer-events-auto">
          {[
            { id: 'home', label: 'Home', icon: NavIcons.home },
            { id: 'social', label: 'Social', icon: NavIcons.social },
            { id: 'activity', label: 'Activity', icon: NavIcons.activity },
            ...(hasBizRole ? [{ id: 'biz', label: 'Business', isBiz: true, icon: NavIcons.business }] : []),
          ].map(item => (
            <button key={item.id}
              onClick={() => {
                const routes: Record<string, string> = { home: '/app/home', social: '/app/social', activity: '/app/activity', biz: '/app/dashboard' }
                window.location.href = routes[item.id]
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-nh-text-muted hover:text-nh-text transition-colors"
            >
              <span className="w-[22px] h-[22px] flex items-center justify-center">{item.icon}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Edit Profile Modal ── */}
      {editOpen && (
        <Dialog title="Edit Profile" labelledBy="edit-profile-title" onClose={closeEdit} returnFocusRef={editTriggerRef} overlayClassName="z-[1000] items-center" backdropClassName="bg-black/50" className="bg-nh-surface rounded-2xl w-full max-w-sm mx-4 p-6">
            <h3 id="edit-profile-title" className="text-nh-text font-display font-semibold text-lg mb-4">Edit Profile</h3>
            <FormErrorSummary errors={editErrors} />
            <div className="flex flex-col gap-3">
              <label htmlFor="profile-display-name" className="sr-only">Display Name</label>
              <input id="profile-display-name" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Display Name" aria-invalid={Boolean(editErrors.name)} aria-describedby={editErrors.name ? 'profile-display-name-error' : undefined}
                className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none" />
              {editErrors.name && <p id="profile-display-name-error" className="text-xs text-nh-danger">{editErrors.name}</p>}
              <label htmlFor="profile-email" className="sr-only">Email</label>
              <input id="profile-email" value={editEmail} onChange={e => setEditEmail(e.target.value)} placeholder="Email" type="email" aria-invalid={Boolean(editErrors.email)} aria-describedby={editErrors.email ? 'profile-email-error' : undefined}
                className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none" />
              {editErrors.email && <p id="profile-email-error" className="text-xs text-nh-danger">{editErrors.email}</p>}
              <div>
                <label htmlFor="profile-username" className="text-xs text-nh-text-muted mb-1 block">Username</label>
                <input
                  id="profile-username"
                  value={editUsername}
                  onChange={e => setEditUsername(e.target.value)}
                  placeholder="your-username"
                  maxLength={30}
                  className="w-full bg-nh-bg border border-nh-border rounded-[10px] px-4 py-2.5 text-nh-text text-sm outline-none"
                />
                <div className="flex items-center gap-1 mt-1">
                  {usernameChecking && <span className="text-xs text-nh-text-muted">Checking...</span>}
                  {!usernameChecking && usernameAvailable === true && <span className="text-xs text-nh-success">✓ Available</span>}
                  {!usernameChecking && usernameAvailable === false && <span className="text-xs text-nh-danger">✗ Taken</span>}
                  {!usernameChecking && usernameSuggestion && usernameAvailable === false && (
                    <span className="text-xs text-nh-warning">Try: <span className="font-mono">{usernameSuggestion}</span></span>
                  )}
                  {editUsername && editUsername !== (username as string) && (
                    <span className="text-xs text-nh-text-muted ml-auto">Old username will be permanently reserved</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-5">
              <button onClick={closeEdit} className="px-4 py-2 rounded-lg text-nh-text-muted text-sm">Cancel</button>
              <button onClick={saveEditProfile} className="px-5 py-2 rounded-lg bg-nh-primary text-white text-sm font-semibold">Save</button>
            </div>
        </Dialog>
      )}

      {/* ── Share Profile Dialog ── */}
      {showShare && (
        <Dialog title="Share Profile" labelledBy="share-profile-title" onClose={closeShare} returnFocusRef={shareTriggerRef} overlayClassName="z-[1000] items-center" backdropClassName="bg-black/50" className="bg-nh-surface rounded-2xl w-full max-w-sm mx-4 p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 id="share-profile-title" className="text-nh-text font-display font-semibold text-lg">Share Profile</h3>
              <button onClick={closeShare} aria-label="Close share profile" className="text-nh-text-muted bg-transparent border-0 p-1 cursor-pointer">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>

            {/* A — QR Code */}
            <div className="bg-white rounded-2xl p-5 mb-4 flex flex-col items-center">
              <QRCodeSVG value={profileDeepLink} size={200} bgColor="#ffffff" fgColor="#000000" level="M" includeMargin={false} />
              <p className="text-gray-700 text-xs text-center break-all mt-3">{profileDeepLink}</p>
            </div>

            {/* B — Copy Profile ID */}
            <button
              onClick={handleCopyProfileId}
              className="w-full flex items-center gap-3 px-4 py-3 bg-nh-bg border border-nh-border rounded-xl mb-2 cursor-pointer hover:bg-nh-surface-elevated transition-colors"
            >
              {icons.copy}
              <span className="text-nh-text text-sm font-medium">{copied ? 'Copied!' : 'Copy Profile ID'}</span>
              {copied && <span className="ml-auto text-nh-success text-xs">✓</span>}
            </button>

            {/* C — Native Share (only if supported) */}
            {supportsWebShare && (
              <button
                onClick={handleNativeShare}
                className="w-full flex items-center gap-3 px-4 py-3 bg-nh-bg border border-nh-border rounded-xl cursor-pointer hover:bg-nh-surface-elevated transition-colors"
              >
                {icons.share}
                <span className="text-nh-text text-sm font-medium">Share via...</span>
              </button>
            )}
        </Dialog>
      )}

      {/* ── Address Form Modal ── */}
      {addrModal && (
        <Dialog title={addrModal.existing ? 'Edit Address' : 'Add Address'} labelledBy="address-modal-title" onClose={closeAddress} returnFocusRef={addressTriggerRef} overlayClassName="z-[1000] items-center" backdropClassName="bg-black/50" className="bg-nh-surface rounded-2xl w-full max-w-sm mx-4 p-6">
            <h3 id="address-modal-title" className="text-nh-text font-display font-semibold text-lg mb-4">{addrModal.existing ? 'Edit Address' : 'Add Address'}</h3>
            {addressFields}
            <div className="flex justify-end gap-3 mt-5">
              <button onClick={closeAddress} className="px-4 py-2 rounded-lg text-nh-text-muted text-sm">Cancel</button>
              <button onClick={saveAddress} className="px-5 py-2 rounded-lg bg-nh-primary text-white text-sm font-semibold">{addrModal.existing ? 'Update' : 'Add'}</button>
            </div>
        </Dialog>
      )}

      {/* ── Car Form Modal ── */}
      {carModal && (
        <Dialog title={carModal.existing ? 'Edit Car' : 'Add Car'} labelledBy="car-modal-title" onClose={closeCar} returnFocusRef={carTriggerRef} overlayClassName="z-[1000] items-center" backdropClassName="bg-black/50" className="bg-nh-surface rounded-2xl w-full max-w-sm mx-4 p-6">
            <h3 id="car-modal-title" className="text-nh-text font-display font-semibold text-lg mb-4">{carModal.existing ? 'Edit Car' : 'Add Car'}</h3>
            {carFields}
            <div className="flex justify-end gap-3 mt-5">
              <button onClick={closeCar} className="px-4 py-2 rounded-lg text-nh-text-muted text-sm">Cancel</button>
              <button onClick={saveCar} className="px-5 py-2 rounded-lg bg-nh-primary text-white text-sm font-semibold">{carModal.existing ? 'Update' : 'Add'}</button>
            </div>
        </Dialog>
      )}

      {/* ── Clear Cache Dialog ── */}
      {showClearCache && (
        <Dialog title="Clear Cache" labelledBy="clear-cache-title" onClose={closeClearCache} returnFocusRef={clearCacheTriggerRef} overlayClassName="z-[1000] items-center" backdropClassName="bg-black/50" className="bg-nh-surface rounded-2xl w-full max-w-sm mx-4 p-6">
            <h3 id="clear-cache-title" className="text-nh-text font-display font-semibold text-lg mb-4">Clear Cache</h3>
            <p className="text-nh-text-secondary text-sm mb-4">Are you sure you want to clear the app cache?</p>
            <div className="flex justify-end gap-3">
              <button onClick={closeClearCache} className="px-4 py-2 rounded-lg text-nh-text-muted text-sm">Cancel</button>
              <button onClick={handleClearCache} className="px-5 py-2 rounded-lg bg-nh-danger text-white text-sm font-semibold">Clear</button>
            </div>
        </Dialog>
      )}

      {/* ── Confirm Delete Dialog ── */}
        {confirmDelete && <ConfirmDeleteModal onConfirm={() => confirmDelete.type === 'address' ? deleteAddress(confirmDelete.id) : deleteCar(confirmDelete.id)} onCancel={() => setConfirmDelete(null)} label={confirmDelete.label} returnFocusRef={deleteTriggerRef} />}

      {/* ── CSS Keyframes injected via style tag ── */}
      <style>{`
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 10px rgba(79,142,247,0.2); }
          50% { box-shadow: 0 0 30px rgba(79,142,247,0.45); }
        }
        @keyframes fade-in-up {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          opacity: 0;
          animation: fade-in-up 0.4s ease-out forwards;
        }
      `}</style>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════════════════════════════ */

function AddressCard({ addr, onEdit, onDelete, onSetDefault }: { addr: Address; onEdit: (a: Address, trigger: HTMLElement) => void; onDelete: (id: string, trigger: HTMLElement) => void; onSetDefault: (id: string) => void }) {
  const isDefault = addr.isDefault
  return (
    <div className="mb-[10px] p-4 bg-nh-surface rounded-[14px] border" style={{ borderColor: isDefault ? 'var(--nh-primary)' : 'var(--nh-border)', borderWidth: isDefault ? '1.5px' : '1px' }}>
      <div className="flex items-start gap-2 mb-1.5">
        <div className="text-nh-text-secondary mt-0.5">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>
          </svg>
        </div>
        <span className="font-display font-semibold text-[15px] text-nh-text flex-1">{addr.label || 'Address'}</span>
        {isDefault && <span className="px-2 py-[3px] bg-nh-primary/15 text-nh-primary text-[10px] font-semibold rounded-md">Default</span>}
      </div>
      <p className="text-[13px] text-nh-text-muted mb-2.5">{addr.street}, {addr.city}, {addr.province} {addr.postalCode}</p>
      <div className="flex justify-end gap-1">
        {!isDefault && <button onClick={() => onSetDefault(addr.id)} className="text-xs text-nh-primary px-2 py-1 border-0 bg-transparent cursor-pointer">Set as Default</button>}
        <button onClick={event => onEdit(addr, event.currentTarget)} className="text-xs text-nh-text-secondary px-2 py-1 border-0 bg-transparent cursor-pointer">Edit</button>
        <button onClick={event => onDelete(addr.id, event.currentTarget)} className="text-xs text-nh-danger px-2 py-1 border-0 bg-transparent cursor-pointer">Delete</button>
      </div>
    </div>
  )
}

function CarCard({ car, onEdit, onDelete, onSetDefault }: { car: Car; onEdit: (c: Car, trigger: HTMLElement) => void; onDelete: (id: string, trigger: HTMLElement) => void; onSetDefault: (id: string) => void }) {
  const isDefault = car.isDefault
  return (
    <div className="mb-[10px] p-4 bg-nh-surface rounded-[14px] border" style={{ borderColor: isDefault ? 'var(--nh-primary)' : 'var(--nh-border)', borderWidth: isDefault ? '1.5px' : '1px' }}>
      <div className="flex items-start gap-2 mb-1">
        <div className="text-nh-text-secondary mt-0.5">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M5 17h14M5 17a2 2 0 01-2-2V9l3-5h12l3 5v6a2 2 0 01-2 2M5 17a2 2 0 002 2h10a2 2 0 002-2"/><circle cx="7" cy="15" r="1"/><circle cx="17" cy="15" r="1"/>
          </svg>
        </div>
        <span className="font-display font-semibold text-[15px] text-nh-text flex-1">{car.make} {car.model}</span>
        {isDefault && <span className="px-2 py-[3px] bg-nh-primary/15 text-nh-primary text-[10px] font-semibold rounded-md">Default</span>}
      </div>
      {car.label && <p className="text-xs text-nh-text-secondary mb-1">{car.label}</p>}
      <p className="text-xs text-nh-text-muted mb-2.5">
        {[car.year, car.color, car.plate].filter(Boolean).join(' · ')}
      </p>
      <div className="flex justify-end gap-1">
        {!isDefault && <button onClick={() => onSetDefault(car.id)} className="text-xs text-nh-primary px-2 py-1 border-0 bg-transparent cursor-pointer">Set as Default</button>}
        <button onClick={event => onEdit(car, event.currentTarget)} className="text-xs text-nh-text-secondary px-2 py-1 border-0 bg-transparent cursor-pointer">Edit</button>
        <button onClick={event => onDelete(car.id, event.currentTarget)} className="text-xs text-nh-danger px-2 py-1 border-0 bg-transparent cursor-pointer">Delete</button>
      </div>
    </div>
  )
}

function ConfirmDeleteModal({ onConfirm, onCancel, label, returnFocusRef }: { onConfirm: () => void; onCancel: () => void; label: string; returnFocusRef: React.RefObject<HTMLElement | null> }) {
  return (
    <Dialog title="Confirm Delete" labelledBy="confirm-delete-title" onClose={onCancel} closeOnBackdrop={false} returnFocusRef={returnFocusRef} overlayClassName="z-[1000] items-center" backdropClassName="bg-black/50" className="bg-nh-surface rounded-2xl w-full max-w-sm mx-4 p-6">
        <h3 id="confirm-delete-title" className="text-nh-text font-display font-semibold text-lg mb-4">Confirm Delete</h3>
        <p className="text-nh-text-secondary text-sm mb-4">Are you sure you want to delete <strong className="text-nh-text">{label}</strong>?</p>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg text-nh-text-muted text-sm">Cancel</button>
          <button onClick={onConfirm} className="px-5 py-2 rounded-lg bg-nh-danger text-white text-sm font-semibold">Delete</button>
        </div>
    </Dialog>
  )
}
