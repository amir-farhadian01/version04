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

function HiddenControlsFixture() {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <main>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>Open hidden-controls dialog</button>
      {open && (
        <Dialog title="Hidden controls" onClose={() => setOpen(false)} returnFocusRef={triggerRef} className="relative bg-nh-surface">
          <button type="button">First visible</button>
          <button type="button" hidden>Hidden attribute</button>
          <button type="button" aria-hidden="true">Aria hidden</button>
          <button type="button" disabled>Disabled</button>
          <input type="hidden" value="hidden value" readOnly />
          <button type="button" tabIndex={-1}>Negative tab index</button>
          <button type="button">Last visible</button>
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

  it('excludes explicitly hidden controls from the Tab cycle', async () => {
    render(<HiddenControlsFixture />)
    fireEvent.click(screen.getByRole('button', { name: 'Open hidden-controls dialog' }))
    const first = await screen.findByRole('button', { name: 'First visible' })
    const last = screen.getByRole('button', { name: 'Last visible' })
    first.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(first).toHaveFocus()
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
    expect(last).toHaveFocus()
  })

  it('puts the panel above its backdrop, so that a tap on it does not close it', () => {
    render(<Dialog title="Plain" onClose={() => {}} className="bg-nh-surface">Body</Dialog>)
    expect(screen.getByRole('dialog', { name: 'Plain' })).toHaveClass('relative')
  })
})
