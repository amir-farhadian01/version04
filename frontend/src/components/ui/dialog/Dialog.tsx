import { type CSSProperties, type KeyboardEventHandler, type MouseEventHandler, type ReactNode, type RefObject, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
const OVERLAY_ID = 'neighborly-dialog-overlay-root'

function isVisibleFocusable(element: HTMLElement, dialog: HTMLElement) {
  if (
    element.hidden ||
    element.getAttribute('aria-hidden') === 'true' ||
    element.hasAttribute('disabled') ||
    element.tabIndex < 0 ||
    (element instanceof HTMLInputElement && element.type === 'hidden')
  ) return false

  for (let current: HTMLElement | null = element; current; current = current.parentElement) {
    const style = window.getComputedStyle(current)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    if (current === dialog) break
  }
  return true
}

function getOverlayRoot() {
  let root = document.getElementById(OVERLAY_ID)
  if (!root) {
    root = document.createElement('div')
    root.id = OVERLAY_ID
    document.body.appendChild(root)
  }
  return root
}

export interface DialogProps {
  children: ReactNode
  className: string
  title: string
  description?: string
  onClose: () => void
  closeOnBackdrop?: boolean
  initialFocusRef?: RefObject<HTMLElement | null>
  returnFocusRef?: RefObject<HTMLElement | null>
  labelledBy?: string
  describedBy?: string
  overlayClassName?: string
  backdropClassName?: string
  dialogStyle?: CSSProperties
  onDialogClick?: MouseEventHandler<HTMLDivElement>
  onDialogKeyDown?: KeyboardEventHandler<HTMLDivElement>
}

/** A dependency-free modal foundation for the phone-first React client. */
export function Dialog({
  children,
  className,
  title,
  description,
  onClose,
  closeOnBackdrop = true,
  initialFocusRef,
  returnFocusRef,
  labelledBy,
  describedBy,
  overlayClassName = 'z-[1000]',
  backdropClassName = 'bg-black/50 backdrop-blur-sm',
  dialogStyle,
  onDialogClick,
  onDialogKeyDown,
}: DialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const overlayRoot = getOverlayRoot()
    const siblings = Array.from(document.body.children).filter((element) => element !== overlayRoot) as HTMLElement[]
    const previousOverflow = document.body.style.overflow
    const previousInert = siblings.map((element) => element.hasAttribute('inert'))

    document.body.style.overflow = 'hidden'
    siblings.forEach((element) => {
      element.inert = true
      element.setAttribute('inert', '')
    })
    const focusTimer = window.setTimeout(() => {
      if (initialFocusRef?.current) initialFocusRef.current.focus()
      else dialogRef.current?.focus()
    }, 0)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter((element) => isVisibleFocusable(element, dialogRef.current!))
      if (focusable.length === 0) {
        event.preventDefault()
        dialogRef.current.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      siblings.forEach((element, index) => {
        element.inert = previousInert[index]
        if (previousInert[index]) element.setAttribute('inert', '')
        else element.removeAttribute('inert')
      })
      ;(returnFocusRef?.current ?? previousFocus)?.focus()
    }
  }, [initialFocusRef, onClose, returnFocusRef])

  return createPortal(
    <div className={`fixed inset-0 flex items-end justify-center ${overlayClassName}`} data-dialog-overlay>
      <button
        type="button"
        aria-label={`Close ${title}`}
        className={`absolute inset-0 border-0 p-0 ${backdropClassName}`}
        onClick={closeOnBackdrop ? onClose : undefined}
        tabIndex={-1}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy ?? titleId}
        aria-describedby={describedBy ?? (description ? descriptionId : undefined)}
        tabIndex={-1}
        // The backdrop is positioned, so the panel must be too, or it lies under it and gets no clicks.
        className={`relative ${className}`}
        style={dialogStyle}
        onClick={onDialogClick}
        onKeyDown={onDialogKeyDown}
      >
        {labelledBy ? null : <span id={titleId} className="sr-only">{title}</span>}
        {description && !describedBy ? <span id={descriptionId} className="sr-only">{description}</span> : null}
        {children}
      </div>
    </div>,
    getOverlayRoot(),
  )
}
