import type { ReactNode, RefObject } from 'react'
import { X } from 'lucide-react'
import { Dialog } from '../ui/dialog/Dialog.js'

/** The frame of the account dialogs: title, close button, and a body that scrolls on small screens. */
export function ProfileDialog({ title, id, onClose, returnFocusRef, children }: {
  title: string
  id: string
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  children: ReactNode
}) {
  return (
    <Dialog
      title={title}
      labelledBy={id}
      onClose={onClose}
      closeOnBackdrop={false}
      returnFocusRef={returnFocusRef}
      overlayClassName="z-[1000] items-center"
      backdropClassName="bg-black/50"
      className="mx-4 max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-nh-card bg-nh-surface p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 id={id} className="text-xl font-extrabold text-nh-text">{title}</h3>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid h-12 w-12 place-items-center rounded-full text-nh-text-secondary hover:bg-nh-surface-elevated">
          <X size={22} aria-hidden="true" />
        </button>
      </div>
      {children}
    </Dialog>
  )
}
