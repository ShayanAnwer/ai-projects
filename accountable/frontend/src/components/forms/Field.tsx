import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import styles from './Forms.module.css'

/** A labelled field with its error under it. Required fields say "Required" in the label. */
export function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string
  label: string
  required?: boolean
  error?: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.fieldLabel}>
        {label}
        {required ? <span className={styles.required}> (Required)</span> : null}
      </label>
      {children}
      {hint && !error ? (
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={`${id}-error`} className={styles.error}>
          <CircleAlert aria-hidden="true" />
          {error}
        </span>
      ) : null}
    </div>
  )
}

/** aria props for an input inside a Field. */
export function fieldAria(id: string, error?: string) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
  } as const
}

export function FormError({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null
  return (
    <div className={styles.formError} role="alert">
      {messages.join(' ')}
    </div>
  )
}

export function FormFooter({ onCancel, saving, label = 'Save' }: { onCancel: () => void; saving: boolean; label?: string }) {
  return (
    <div className={styles.footer}>
      <button type="button" className="btn secondary" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="btn" disabled={saving}>
        {saving ? 'Saving…' : label}
      </button>
    </div>
  )
}
