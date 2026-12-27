import { useState, type FormEvent, type RefObject } from 'react'
import { apiErrorCode, apiErrorMessage } from '../../lib/apiError.js'
import { PasswordField } from '../auth/AuthField.js'
import { FormAlert, SubmitButton } from '../auth/SubmitButton.js'
import { ProfileDialog } from './ProfileDialog.js'

const MIN_PASSWORD = 8

export function ChangePasswordDialog({ changePassword, onClose, onSaved, returnFocusRef }: {
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  onClose: () => void
  onSaved: () => void
  returnFocusRef: RefObject<HTMLElement | null>
}) {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [currentError, setCurrentError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const short = password.length > 0 && password.length < MIN_PASSWORD
  const mismatch = confirm.length > 0 && confirm !== password
  const ready = current && password.length >= MIN_PASSWORD && confirm === password

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving || !ready) return
    setSaving(true)
    setError('')
    setCurrentError('')
    try {
      await changePassword(current, password)
      onSaved()
    } catch (err) {
      if (apiErrorCode(err) === 'WRONG_PASSWORD') setCurrentError('This is not your current password.')
      else setError(apiErrorMessage(err, 'Your password was not changed. Please try again.'))
      setSaving(false)
    }
  }

  return (
    <ProfileDialog title="Change password" id="change-password-title" onClose={onClose} returnFocusRef={returnFocusRef}>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={saving} className="space-y-4">
          <p className="text-base text-nh-text-secondary">You stay signed in here and are signed out on your other devices.</p>
          {error && <FormAlert message={error} />}
          <PasswordField label="Current password" autoComplete="current-password" value={current}
            onChange={(e) => { setCurrent(e.target.value); setCurrentError('') }} error={currentError} />
          <PasswordField label="New password" autoComplete="new-password" showStrength value={password}
            onChange={(e) => setPassword(e.target.value)} placeholder={`At least ${MIN_PASSWORD} characters`}
            error={short ? `Use at least ${MIN_PASSWORD} characters.` : null} />
          <PasswordField label="Confirm new password" autoComplete="new-password" value={confirm}
            onChange={(e) => setConfirm(e.target.value)} error={mismatch ? 'Passwords don’t match.' : null} />
          <SubmitButton loading={saving} disabled={!ready} loadingText="Saving…">Change password</SubmitButton>
        </fieldset>
      </form>
    </ProfileDialog>
  )
}
