import { useState, type FormEvent, type RefObject } from 'react'
import api from '../../lib/api.js'
import { apiErrorMessage } from '../../lib/apiError.js'
import { FormAlert, SubmitButton } from '../auth/SubmitButton.js'
import { ProfileDialog } from './ProfileDialog.js'

export function SignOutOthersDialog({ onClose, onDone, returnFocusRef }: {
  onClose: () => void
  onDone: () => void
  returnFocusRef: RefObject<HTMLElement | null>
}) {
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending) return
    setSending(true)
    setError('')
    try {
      await api.post('/auth/logout-others')
      onDone()
    } catch (err) {
      setError(apiErrorMessage(err, 'Your other devices were not signed out. Please try again.'))
      setSending(false)
    }
  }

  return (
    <ProfileDialog title="Sign out other devices" id="sign-out-others-title" onClose={onClose} returnFocusRef={returnFocusRef}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-base text-nh-text-secondary">You stay signed in here. Every other phone and computer is signed out within 15 minutes.</p>
        {error && <FormAlert message={error} />}
        <SubmitButton loading={sending} loadingText="Signing out…">Sign out other devices</SubmitButton>
      </form>
    </ProfileDialog>
  )
}
