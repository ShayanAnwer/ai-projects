/** "Delete Northwind Traders?" with what happens to linked records, from delete-impact. */
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { toast } from 'sonner'
import { useDeleteImpact } from '../../api/hooks'
import type { DeleteImpact, RecordKind } from '../../api/types'
import { errorText } from '../shell/QueryState'
import styles from './Dialogs.module.css'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const its = (n: number, one: string, many: string) => (n === 1 ? `Its ${one}` : `Its ${n} ${many}`)

function organizationImpact({ contacts = 0, deals = 0 }: DeleteImpact): string {
  if (contacts === 0 && deals === 0) return 'It has no contacts or deals.'
  const parts = [contacts ? plural(contacts, 'contact', 'contacts') : '', deals ? plural(deals, 'deal', 'deals') : '']
  return `Its ${parts.filter(Boolean).join(' and ')} will be kept, with no organization.`
}

function contactImpact({ activities = 0, deals = 0 }: DeleteImpact): string {
  const kept = deals ? `${its(deals, 'deal', 'deals')} will be kept, with no main contact.` : ''
  const deleted = activities ? `${its(activities, 'activity', 'activities')} will be deleted.` : ''
  return [kept, deleted].filter(Boolean).join(' ') || 'It has no deals or activities.'
}

function dealImpact({ activities = 0 }: DeleteImpact): string {
  return activities ? `${its(activities, 'activity', 'activities')} will be deleted too.` : 'It has no activities.'
}

/** The sentence about linked records. */
export function impactText(kind: RecordKind, impact: DeleteImpact): string {
  if (kind === 'organizations') return organizationImpact(impact)
  if (kind === 'contacts') return contactImpact(impact)
  return dealImpact(impact)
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
        <AlertDialog.Content
          className={styles.alert}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).querySelector<HTMLButtonElement>('[data-cancel]')?.focus()
          }}
        >
          <AlertDialog.Title className={styles.title}>Delete {name}?</AlertDialog.Title>
          <AlertDialog.Description className={styles.body}>
            {impact.data
              ? impactText(kind, impact.data)
              : impact.isError
                ? errorText(impact.error)
                : 'Checking linked records…'}{' '}
            This can't be undone.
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
