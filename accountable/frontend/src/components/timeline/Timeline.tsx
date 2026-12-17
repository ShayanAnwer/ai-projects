/** A record's activity, newest first. */
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ArrowRightLeft, Clock, Ellipsis, Mail, Pencil, Phone, StickyNote, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useDeleteActivity, useMeta, useSetActivityDone } from '../../api/hooks'
import type { Activity, RecordKind } from '../../api/types'
import { daysBehind, formatDate, formatWhen, lateText, todayISO } from '../../lib/dates'
import { ConfirmDialog } from '../dialogs/ConfirmDialog'
import { useForms } from '../forms/FormsContext'
import { errorText } from '../shell/QueryState'
import styles from './Timeline.module.css'

export const TYPE_ICONS = { note: StickyNote, call: Phone, email: Mail, stage_change: ArrowRightLeft } as const

/** Where an entry was logged, when it isn't the record being shown. */
export function loggedOn(
  a: Activity,
  kind: RecordKind,
  id: number,
): { text: string; to: string; label: string } | null {
  if (a.deal_id && !(kind === 'deals' && a.deal_id === id))
    return { text: 'on deal', to: `/deals/${a.deal_id}`, label: a.deal_name ?? '' }
  if (a.contact_id && !(kind === 'contacts' && a.contact_id === id))
    return { text: 'with', to: `/contacts/${a.contact_id}`, label: a.contact_name ?? '' }
  return null
}

export function Timeline({ entries, kind, id }: { entries: Activity[]; kind: RecordKind; id: number }) {
  if (entries.length === 0) return <p className="muted">Nothing logged yet.</p>
  return (
    <ol className={styles.list} aria-label="Timeline">
      {entries.map((a) => (
        <Entry key={a.id} activity={a} kind={kind} id={id} />
      ))}
    </ol>
  )
}

function Entry({ activity: a, kind, id }: { activity: Activity; kind: RecordKind; id: number }) {
  const Icon = TYPE_ICONS[a.type]
  const where = loggedOn(a, kind, id)
  const meta = useMeta()
  const today = meta.data?.today ?? todayISO()
  const setDone = useSetActivityDone()
  const remove = useDeleteActivity()
  const forms = useForms()
  const menuButton = useRef<HTMLButtonElement>(null)
  const [confirming, setConfirming] = useState(false)
  const overdue = a.follow_up_date !== null && !a.done && a.follow_up_date < today
  return (
    <li className={styles.item}>
      <span className={`${styles.chip} ${a.type === 'stage_change' ? styles.stage : ''}`} aria-hidden="true">
        <Icon />
      </span>
      <div>
        <div className={styles.text}>
          <span className="visually-hidden">
            {a.type === 'stage_change' ? 'Stage change' : a.type[0].toUpperCase() + a.type.slice(1)}:{' '}
          </span>
          {a.description}
        </div>
        <div className={styles.meta}>
          <time dateTime={a.occurred_at}>{formatWhen(a.occurred_at)}</time>
          {where ? (
            <span>
              · {where.text} <Link to={where.to}>{where.label}</Link>
            </span>
          ) : null}
        </div>
        {a.follow_up_date ? (
          <label className={styles.followUp}>
            <input
              type="checkbox"
              checked={a.done}
              onChange={(e) => {
                // Read now: React resets the controlled checkbox before the save finishes.
                const done = e.target.checked
                setDone.mutate(
                  { id: a.id, done },
                  {
                    onSuccess: () => toast.success(done ? 'Marked done.' : 'Marked not done.'),
                    onError: (err) => toast.error(errorText(err)),
                  },
                )
              }}
            />
            <span className={a.done ? styles.doneText : overdue ? styles.overdue : undefined}>
              {overdue ? <Clock size={12} aria-hidden="true" style={{ marginRight: 4, verticalAlign: -1 }} /> : null}
              Follow up {formatDate(a.follow_up_date)}
              {overdue ? ` · ${lateText(daysBehind(a.follow_up_date, today))}` : ''}
              {a.done ? ' · done' : ''}
            </span>
          </label>
        ) : null}
      </div>
      {a.type !== 'stage_change' ? (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button ref={menuButton} type="button" className="icon-btn" aria-label={`Actions for “${a.description}”`}>
              <Ellipsis />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className={styles.menu} align="end">
              <DropdownMenu.Item
                className={styles.menuItem}
                onSelect={() => forms.openActivity(a, undefined, menuButton.current)}
              >
                <Pencil aria-hidden="true" />
                Edit
              </DropdownMenu.Item>
              <DropdownMenu.Item className={`${styles.menuItem} ${styles.danger}`} onSelect={() => setConfirming(true)}>
                <Trash2 aria-hidden="true" />
                Delete
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ) : (
        <span />
      )}
      <ConfirmDialog
        open={confirming}
        title="Delete this activity?"
        body="It will be removed from every timeline. This can't be undone."
        confirmLabel="Delete"
        onCancel={() => setConfirming(false)}
        // mutateAsync, not mutate with callbacks: the refetch after a delete removes
        // this row, and mutate's own callbacks are skipped once it has unmounted,
        // so the toast went missing now and then.
        onConfirm={() =>
          remove
            .mutateAsync(a.id)
            .then(
              () => toast.success('Activity deleted.'),
              (err) => toast.error(errorText(err)),
            )
            .finally(() => setConfirming(false))
        }
      />
    </li>
  )
}
