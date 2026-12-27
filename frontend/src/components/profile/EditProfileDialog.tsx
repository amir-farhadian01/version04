import { useEffect, useState, type FormEvent, type RefObject } from 'react'
import api from '../../lib/api.js'
import { apiErrorCode, apiErrorMessage } from '../../lib/apiError.js'
import type { User } from '../../store/authStore.js'
import { AuthField, PasswordField } from '../auth/AuthField.js'
import { FormAlert, SubmitButton } from '../auth/SubmitButton.js'
import { ProfileDialog } from './ProfileDialog.js'

type Field = 'name' | 'email' | 'phone' | 'username'
type Problems = Partial<Record<Field | 'password', string>>
type UsernameCheck = { state: 'idle' | 'checking' | 'free' | 'taken' | 'invalid'; saved?: string; suggestion?: string }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Name, email, phone and username of the signed-in person. Only what changed is sent. */
export function EditProfileDialog({ user, displayName, onClose, onSaved, refreshUser, returnFocusRef }: {
  user: User
  displayName: string
  onClose: () => void
  onSaved: () => void
  refreshUser: () => Promise<void>
  returnFocusRef: RefObject<HTMLElement | null>
}) {
  const [saved, setSaved] = useState<Record<Field, string>>({
    name: displayName,
    email: user.email,
    phone: user.phone ?? '',
    username: user.username ?? '',
  })
  const [form, setForm] = useState(saved)
  const [errors, setErrors] = useState<Problems>({})
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [check, setCheck] = useState<UsernameCheck>({ state: 'idle' })

  const username = form.username.trim()
  const emailChanged = form.email.trim() !== saved.email
  const usernameChanged = username !== saved.username

  useEffect(() => {
    if (!username || !usernameChanged) { setCheck({ state: 'idle' }); return }
    let active = true
    setCheck({ state: 'checking' })
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<{ available: boolean; normalized?: string; error?: string; suggestion?: string }>(
          `/users/validate-username?username=${encodeURIComponent(username)}`,
        )
        if (active) setCheck({ state: data.available ? 'free' : data.error ? 'invalid' : 'taken', saved: data.normalized, suggestion: data.suggestion })
      } catch {
        // Saving asks the server again.
        if (active) setCheck({ state: 'idle' })
      }
    }, 500)
    return () => { active = false; clearTimeout(timer) }
  }, [username, usernameChanged])

  const set = (field: Field) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    const next: Record<Field, string> = { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), username }
    const problems: Problems = {}
    if (next.name.length < 2) problems.name = 'Use at least 2 characters.'
    if (!EMAIL_PATTERN.test(next.email)) problems.email = 'Enter a valid email address.'
    if (!next.username && saved.username) problems.username = 'Enter a username.'
    if (next.email !== saved.email && !password) problems.password = 'Enter your password to change the email.'
    if (Object.keys(problems).length > 0) { setErrors(problems); return }

    const changes: Record<Field, () => Promise<unknown>> = {
      name: () => api.put('/auth/me', { displayName: next.name }),
      email: () => api.put('/auth/me/email', { email: next.email, currentPassword: password }),
      phone: () => api.put('/auth/me/phone', { phone: next.phone }),
      username: () => api.patch('/users/username', { username: next.username }),
    }
    const changed = (Object.keys(changes) as Field[]).filter((field) => next[field] !== saved[field])
    if (changed.length === 0) { onClose(); return }

    setSaving(true)
    setErrors({})
    const now = { ...saved }
    for (const field of changed) {
      try {
        const answer = await changes[field]() as { data?: { newUsername?: string } } | undefined
        // The server writes a username its own way, such as `sam-lee` for `Sam Lee`.
        now[field] = answer?.data?.newUsername ?? next[field]
      } catch (err) {
        if (field === 'email' && apiErrorCode(err) === 'WRONG_PASSWORD') problems.password = 'This is not your password, so the email is not changed.'
        else problems[field] = apiErrorMessage(err, 'This could not be saved. Please try again.')
      }
    }
    if (changed.some((field) => now[field] !== saved[field])) await refreshUser()
    setSaving(false)
    if (Object.keys(problems).length === 0) { onSaved(); return }
    // What was saved stays saved; the rest stays here to be corrected.
    setSaved(now)
    setForm((current) => ({ ...current, username: problems.username ? current.username : now.username }))
    setErrors(problems)
  }

  const usernameHint = {
    idle: 'Letters, numbers and dashes.',
    checking: 'Checking…',
    free: check.saved && check.saved !== username ? `Free. It will be saved as ${check.saved}.` : 'This username is free.',
    taken: '',
    invalid: '',
  }[check.state]
  const usernameError = errors.username
    ?? (check.state === 'taken' ? `This username is taken.${check.suggestion ? ` Try ${check.suggestion}.` : ''}` : null)
    ?? (check.state === 'invalid' ? 'Use 3 to 30 letters, numbers or dashes.' : null)
  const failed = Object.values(errors).some(Boolean)

  return (
    <ProfileDialog title="Edit Profile" id="edit-profile-title" onClose={onClose} returnFocusRef={returnFocusRef}>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={saving} className="space-y-4">
          {failed && <FormAlert message="Some of your details are not saved yet. Please check the marked fields." />}
          <AuthField label="Name" autoComplete="name" maxLength={80} value={form.name} onChange={set('name')} error={errors.name} />
          <AuthField label="Email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={form.email} onChange={set('email')} error={errors.email}
            disabled={user.hasPassword === false} hint={user.hasPassword === false ? 'It comes from your Google or Apple sign-in.' : undefined} />
          {emailChanged && (
            <PasswordField label="Your password" autoComplete="current-password" value={password}
              onChange={(e) => { setPassword(e.target.value); setErrors((current) => ({ ...current, password: undefined })) }}
              error={errors.password} hint="Needed to change the email." />
          )}
          <AuthField label="Phone (optional)" type="tel" autoComplete="tel" placeholder="+1 416 555 0100" value={form.phone} onChange={set('phone')} error={errors.phone} />
          <AuthField label="Username" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={30} value={form.username} onChange={set('username')} error={usernameError}
            hint={usernameHint} />
          {usernameChanged && saved.username && (
            <p className="text-sm text-nh-text-secondary">Your old username stays reserved, so nobody else can take it.</p>
          )}
          <SubmitButton loading={saving} loadingText="Saving…">Save</SubmitButton>
        </fieldset>
      </form>
    </ProfileDialog>
  )
}
