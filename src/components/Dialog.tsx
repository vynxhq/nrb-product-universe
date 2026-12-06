import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Icon } from './Icons'

/** A native dialog: focus is trapped and Escape closes it without extra code. */
export function Dialog({ open, onClose, title, children, className = '' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    else if (!open && el.open) el.close()
  }, [open])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onCloseEvent = () => onClose()
    el.addEventListener('close', onCloseEvent)
    return () => el.removeEventListener('close', onCloseEvent)
  }, [onClose])

  return (
    <dialog ref={ref} className={`dialog ${className}`} aria-labelledby={titleId} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {/* The contents exist only while the dialog is open: a closed dialog must not cost anything,
          whether that is a filter panel built twice or a QR code worked out for nobody. */}
      {open && (
        <>
          <div className="dialog-head">
            <h2 id={titleId} className="small" style={{ fontSize: '1rem' }}>
              {title}
            </h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <Icon name="close" />
            </button>
          </div>
          <div className="dialog-body">{children}</div>
        </>
      )}
    </dialog>
  )
}
