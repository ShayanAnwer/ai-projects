import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useContacts, useOrganizations, useSaveDeal } from '../../api/hooks'
import type { Deal } from '../../api/types'
import { centsToDollarsInput } from '../../lib/money'
import { STAGES, type StageKey, usualProbability } from '../../lib/stages'
import { type DealForm as Values, dealSchema, toDealInput } from '../../lib/validation'
import { Combobox, type ComboOption } from './Combobox'
import { Field, FormError, FormFooter, errorMessages, fieldAria } from './Field'
import styles from './Forms.module.css'
import { useSubmit } from './useSubmit'

// In on-screen order: the first bad field gets the focus.
const FIELDS = ['name', 'organization_id', 'contact_id', 'stage', 'probability', 'value', 'close_date'] as const

export interface DealDefaults {
  stage?: StageKey
  organizationId?: number
  contactId?: number
}

/** Contacts at the chosen organization first, then everyone else. */
export function contactOptions(
  contacts: { id: number; name: string; organization_id: number | null; organization_name: string | null }[],
  organizationId: string,
): ComboOption[] {
  const orgId = organizationId === '' ? null : Number(organizationId)
  const at = contacts.filter((c) => orgId !== null && c.organization_id === orgId)
  const others = contacts.filter((c) => !(orgId !== null && c.organization_id === orgId))
  const atName = at[0]?.organization_name
  return [
    ...at.map((c) => ({ value: String(c.id), label: c.name, group: atName ? `At ${atName}` : 'At this organization' })),
    ...others.map((c) => ({
      value: String(c.id),
      label: c.name,
      hint: c.organization_name ?? undefined,
      group: at.length ? 'Other contacts' : 'All contacts',
    })),
  ]
}

function dealDefaults(deal?: Deal, defaults: DealDefaults = {}): Values {
  if (!deal) {
    const stage = defaults.stage ?? 'new'
    return {
      name: '',
      organization_id: String(defaults.organizationId ?? ''),
      contact_id: String(defaults.contactId ?? ''),
      stage,
      value: '',
      probability: String(usualProbability(stage)),
      close_date: '',
    }
  }
  return {
    name: deal.name,
    organization_id: String(deal.organization_id ?? defaults.organizationId ?? ''),
    contact_id: String(deal.contact_id ?? defaults.contactId ?? ''),
    stage: deal.stage,
    value: centsToDollarsInput(deal.value_cents),
    probability: String(deal.probability),
    close_date: deal.close_date ?? '',
  }
}

export function DealForm({ deal, defaults, onDone }: { deal?: Deal; defaults?: DealDefaults; onDone: () => void }) {
  const orgs = useOrganizations()
  const contacts = useContacts()
  const save = useSaveDeal()
  const initial = dealDefaults(deal, defaults)
  const startStage = initial.stage
  const form = useForm<Values>({
    resolver: zodResolver(dealSchema),
    shouldFocusError: false,
    defaultValues: initial,
  })
  const { formErrors, run, onInvalid } = useSubmit(form, FIELDS, { value_cents: 'value' })
  const errors = errorMessages(form.formState.errors)
  const organizationId = useWatch({ control: form.control, name: 'organization_id' })
  const onSubmit = form.handleSubmit((values) => {
    const data = { ...toDealInput(values), ...(deal ? {} : { position: 0 }) }
    return run(() => save.mutateAsync({ id: deal?.id, data }), 'Deal saved.', onDone)
  }, onInvalid)
  const orgOptions = (orgs.data ?? []).map((o) => ({
    value: String(o.id),
    label: o.name,
    hint: o.industry ?? undefined,
  }))
  const stageField = form.register('stage', {
    // Changing the stage fills in its usual probability; typing one afterwards keeps it (concern 9).
    onChange: (e) => form.setValue('probability', String(usualProbability(e.target.value as StageKey))),
  })
  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'contents' }}>
      <div className={styles.sheetBody}>
        <div className={styles.form}>
          <FormError messages={formErrors} />
          <Field id="deal-name" label="Name" required error={errors.name}>
            <input
              className="input"
              {...fieldAria('deal-name', errors.name)}
              {...form.register('name')}
              autoComplete="off"
            />
          </Field>
          <Field id="deal-organization" label="Organization" required error={errors.organization_id}>
            <Controller
              control={form.control}
              name="organization_id"
              render={({ field }) => (
                <Combobox
                  ref={field.ref}
                  id="deal-organization"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  options={orgOptions}
                  placeholder="Choose an organization"
                  searchPlaceholder="Search organizations"
                  invalid={!!errors.organization_id}
                  describedBy={errors.organization_id ? 'deal-organization-error' : undefined}
                />
              )}
            />
          </Field>
          <Field id="deal-contact" label="Main contact" error={errors.contact_id}>
            <Controller
              control={form.control}
              name="contact_id"
              render={({ field }) => (
                <Combobox
                  ref={field.ref}
                  id="deal-contact"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  options={contactOptions(contacts.data ?? [], organizationId)}
                  placeholder="No main contact"
                  searchPlaceholder="Search contacts"
                  noneLabel="No main contact"
                  invalid={!!errors.contact_id}
                />
              )}
            />
          </Field>
          <div className={styles.row}>
            <Field id="deal-stage" label="Stage" required error={errors.stage}>
              <select className="select" {...fieldAria('deal-stage', errors.stage)} {...stageField}>
                {STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="deal-probability" label="Probability (%)" error={errors.probability}>
              <input
                className="input mono"
                inputMode="numeric"
                {...fieldAria('deal-probability', errors.probability)}
                {...form.register('probability')}
                autoComplete="off"
              />
            </Field>
          </div>
          <div className={styles.row}>
            <Field id="deal-value" label="Value" required error={errors.value}>
              <div className={styles.money} data-invalid={!!errors.value}>
                <span aria-hidden="true">$</span>
                <input
                  inputMode="decimal"
                  {...fieldAria('deal-value', errors.value)}
                  {...form.register('value')}
                  autoComplete="off"
                />
                <span aria-hidden="true">USD</span>
              </div>
            </Field>
            <Field
              id="deal-close"
              label={startStage === 'won' || startStage === 'lost' ? 'Close date' : 'Expected close date'}
              error={errors.close_date}
            >
              <input
                className="input"
                type="date"
                {...fieldAria('deal-close', errors.close_date)}
                {...form.register('close_date')}
              />
            </Field>
          </div>
        </div>
      </div>
      <FormFooter onCancel={onDone} saving={save.isPending} label={deal ? 'Save' : 'Add deal'} />
    </form>
  )
}
