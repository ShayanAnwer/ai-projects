/** A form in a right-hand side panel (Radix Dialog), so the page stays in view. */
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import styles from './Forms.module.css'

export function Sheet({
  open,
  title,
  onClose,
  returnFocus,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  returnFocus?: HTMLElement | null
  children: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.sheet}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            const first = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(
              'form input:not([type=hidden]):not([type=radio]), form select, form textarea, form [role=combobox]',
            )
            if (first) {
              e.preventDefault()
              first.focus()
            }
          }}
          onCloseAutoFocus={(e) => {
            if (returnFocus && returnFocus.isConnected) {
              e.preventDefault()
              returnFocus.focus()
            }
          }}
        >
          <div className={styles.sheetHead}>
            <Dialog.Title asChild>
              <h2>{title}</h2>
            </Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
