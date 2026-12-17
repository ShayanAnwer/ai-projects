import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, Phone, StickyNote } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useContacts, useDeals, useSaveActivity } from '../../api/hooks'
import type { Activity } from '../../api/types'
import { toLocalInput } from '../../lib/dates'
import { type ActivityForm as Values, activitySchema, toActivityInput } from '../../lib/validation'
import { Combobox } from './Combobox'
import { Field, FormError, FormFooter, errorMessages, fieldAria } from './Field'
import styles from './Forms.module.css'
import { useSubmit } from './useSubmit'

const FIELDS = ['type', 'target', 'description', 'occurred_at', 'follow_up_date', 'done'] as const
const TYPES = [
  { key: 'note', label: 'Note', icon: StickyNote },
  { key: 'call', label: 'Call', icon: Phone },
  { key: 'email', label: 'Email', icon: Mail },
] as const

export interface ActivityTarget {
  /** "contact:3" or "deal:5" */
  target: string
  label: string
}

function targetOf(activity: Activity) {
  return activity.contact_id ? `contact:${activity.contact_id}` : `deal:${activity.deal_id}`
}

/** What the "For" field shows when it can't be changed: editing, or logging from a record page. */
function lockedLabel(activity?: Activity, fixed?: ActivityTarget) {
  if (!activity) return fixed?.label
  return activity.contact_id ? activity.contact_name : activity.deal_name
}

function activityDefaults(activity?: Activity, fixed?: ActivityTarget): Values {
  if (!activity) {
    return {
      type: 'note',
      target: fixed?.target ?? '',
      description: '',
      occurred_at: toLocalInput(new Date()),
      follow_up_date: '',
      done: false,
    }
  }
  return {
    type: activity.type === 'stage_change' ? 'note' : activity.type,
    target: targetOf(activity),
    description: activity.description,
    occurred_at: activity.occurred_at.slice(0, 16),
    follow_up_date: activity.follow_up_date ?? '',
    done: activity.done,
  }
}

export function ActivityForm({
  activity,
  fixed,
  onDone,
}: {
  activity?: Activity
  fixed?: ActivityTarget
  onDone: () => void
}) {
  const save = useSaveActivity()
  const contacts = useContacts()
  const deals = useDeals()
  const form = useForm<Values>({
    resolver: zodResolver(activitySchema),
    shouldFocusError: false,
    defaultValues: activityDefaults(activity, fixed),
  })
  const { formErrors, run, onInvalid } = useSubmit(form, FIELDS, {
    contact_id: 'target',
    deal_id: 'target',
    for: 'target',
  })
  const errors = errorMessages(form.formState.errors)
  const followUp = useWatch({ control: form.control, name: 'follow_up_date' })
  const onSubmit = form.handleSubmit(
    (values) =>
      run(() => save.mutateAsync({ id: activity?.id, data: toActivityInput(values) }), 'Activity saved.', onDone),
    onInvalid,
  )
  const options = [
    ...(contacts.data ?? []).map((c) => ({
      value: `contact:${c.id}`,
      label: c.name,
      hint: c.organization_name ?? undefined,
      group: 'Contacts',
    })),
    ...(deals.data ?? []).map((d) => ({
      value: `deal:${d.id}`,
      label: d.name,
      hint: d.organization_name ?? undefined,
      group: 'Deals',
    })),
  ]
  const locked = Boolean(activity || fixed)
  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'contents' }}>
      <div className={styles.sheetBody}>
        <div className={styles.form}>
          <FormError messages={formErrors} />
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className={styles.fieldLabel} style={{ marginBottom: 6 }}>
              Type <span className={styles.required}>(Required)</span>
            </legend>
            <div className={styles.radios}>
              {TYPES.map(({ key, label, icon: Icon }) => (
                <label key={key}>
                  <input type="radio" value={key} {...form.register('type')} />
                  <Icon aria-hidden="true" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <Field id="activity-target" label="For" required error={errors.target}>
            {locked ? (
              <div className={styles.fixed} id="activity-target">
                {lockedLabel(activity, fixed)}
              </div>
            ) : (
              <Controller
                control={form.control}
                name="target"
                render={({ field }) => (
                  <Combobox
                    ref={field.ref}
                    id="activity-target"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    options={options}
                    placeholder="Choose a contact or deal"
                    searchPlaceholder="Search contacts and deals"
                    invalid={!!errors.target}
                    describedBy={errors.target ? 'activity-target-error' : undefined}
                  />
                )}
              />
            )}
          </Field>
          <Field id="activity-description" label="Description" required error={errors.description}>
            <textarea
              className="textarea"
              {...fieldAria('activity-description', errors.description)}
              {...form.register('description')}
            />
          </Field>
          <div className={styles.row}>
            <Field id="activity-when" label="When" required error={errors.occurred_at}>
              <input
                className="input"
                type="datetime-local"
                {...fieldAria('activity-when', errors.occurred_at)}
                {...form.register('occurred_at')}
              />
            </Field>
            <Field id="activity-follow-up" label="Follow-up date" error={errors.follow_up_date}>
              <input
                className="input"
                type="date"
                {...fieldAria('activity-follow-up', errors.follow_up_date)}
                {...form.register('follow_up_date')}
              />
            </Field>
          </div>
          {followUp && activity ? (
            <label className={styles.check}>
              <input type="checkbox" {...form.register('done')} />
              Follow-up done
            </label>
          ) : null}
        </div>
      </div>
      <FormFooter onCancel={onDone} saving={save.isPending} label={activity ? 'Save' : 'Log activity'} />
    </form>
  )
}
