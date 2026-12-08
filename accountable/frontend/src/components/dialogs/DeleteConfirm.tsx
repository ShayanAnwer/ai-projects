/** "Delete Northwind Traders?" with what happens to linked records, from delete-impact. */
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { toast } from 'sonner'
import { useDeleteImpact } from '../../api/hooks'
import type { DeleteImpact, RecordKind } from '../../api/types'
import { errorText } from '../shell/QueryState'
import styles from './Dialogs.module.css'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** The sentence about linked records. */
export function impactText(kind: RecordKind, impact: DeleteImpact): string {
  if (kind === 'organizations') {
    const c = impact.contacts ?? 0
    const d = impact.deals ?? 0
    if (c === 0 && d === 0) return 'It has no contacts or deals.'
    const parts = [c ? plural(c, 'contact', 'contacts') : '', d ? plural(d, 'deal', 'deals') : ''].filter(Boolean)
    return `Its ${parts.join(' and ')} will be kept, with no organization.`
  }
  if (kind === 'contacts') {
    const a = impact.activities ?? 0
    const d = impact.deals ?? 0
    const deals = d ? `${d === 1 ? 'Its deal' : `Its ${d} deals`} will be kept, with no main contact.` : ''
    const acts = a ? `${a === 1 ? 'Its activity' : `Its ${a} activities`} will be deleted.` : ''
    return [deals, acts].filter(Boolean).join(' ') || 'It has no deals or activities.'
  }
  const a = impact.activities ?? 0
  return a ? `${a === 1 ? 'Its activity' : `Its ${a} activities`} will be deleted too.` : 'It has no activities.'
}

interface Props {
  kind: RecordKind
  id: number | null
  name: string
  onClose: () => void
  onConfirm: () => Promise<unknown>
}

export function DeleteConfirm({ kind, id, name, onClose, onConfirm }: Props) {
  const impact = useDeleteImpact(kind, id)
  const open = id !== null
  async function confirm(event: React.MouseEvent) {
    event.preventDefault()
    try {
      await onConfirm()
      toast.success(`${name} deleted.`)
      onClose()
    } catch (error) {
      toast.error(errorText(error))
    }
  }
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={styles.overlay} />
        <AlertDialog.Content className={styles.alert} onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).querySelector<HTMLButtonElement>('[data-cancel]')?.focus()
        }}>
          <AlertDialog.Title className={styles.title}>Delete {name}?</AlertDialog.Title>
          <AlertDialog.Description className={styles.body}>
            {impact.data ? impactText(kind, impact.data) : impact.isError ? errorText(impact.error) : 'Checking linked records…'} This can't be
            undone.
          </AlertDialog.Description>
          <div className={styles.buttons}>
            <AlertDialog.Cancel className="btn secondary" data-cancel>
              Cancel
            </AlertDialog.Cancel>
            <AlertDialog.Action className="btn danger" onClick={confirm} disabled={!impact.data}>
              Delete
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
