import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useRef, useState } from 'react'
import { Dialog } from './Dialog'

function Fixture({ closeOnBackdrop = true }: { closeOnBackdrop?: boolean }) {
  const [open, setOpen] = useState(false)
  const initialFocusRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <main data-testid="page-content">
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>Open dialog</button>
      {open && (
        <Dialog title="Example dialog" onClose={() => setOpen(false)} closeOnBackdrop={closeOnBackdrop} initialFocusRef={initialFocusRef} returnFocusRef={triggerRef} className="relative bg-nh-surface">
          <h2>Example dialog</h2>
          <button ref={initialFocusRef} type="button">First control</button>
          <button type="button">Last control</button>
        </Dialog>
      )}
    </main>
  )
}

describe('Dialog', () => {
  it('traps Tab and Shift+Tab inside the dialog', async () => {
    render(<Fixture />)
    const trigger = screen.getByRole('button', { name: 'Open dialog' })
    fireEvent.click(trigger)
    const first = await screen.findByRole('button', { name: 'First control' })
    const last = screen.getByRole('button', { name: 'Last control' })
    await waitFor(() => expect(first).toHaveFocus())
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(first).toHaveFocus()
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
    expect(last).toHaveFocus()
  })

  it('closes with Escape and restores trigger focus', async () => {
    render(<Fixture />)
    const trigger = screen.getByRole('button', { name: 'Open dialog' })
    trigger.focus()
    fireEvent.click(trigger)
    const first = await screen.findByRole('button', { name: 'First control' })
    fireEvent.keyDown(first, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()
  })

  it('uses an explicit trigger ref when the browser did not focus the trigger', async () => {
    render(<Fixture />)
    const trigger = screen.getByRole('button', { name: 'Open dialog' })
    fireEvent.click(trigger)
    const first = await screen.findByRole('button', { name: 'First control' })
    fireEvent.keyDown(first, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()
  })

  it('locks scroll and makes page content inert while open', async () => {
    render(<Fixture />)
    fireEvent.click(screen.getByRole('button', { name: 'Open dialog' }))
    await screen.findByRole('dialog', { name: 'Example dialog' })
    expect(document.body.style.overflow).toBe('hidden')
    expect(screen.getByTestId('page-content').parentElement).toHaveAttribute('inert')
    fireEvent.keyDown(screen.getByRole('button', { name: 'First control' }), { key: 'Escape' })
    await waitFor(() => expect(document.body.style.overflow).toBe(''))
    expect(screen.getByTestId('page-content').parentElement).not.toHaveAttribute('inert')
  })
})
