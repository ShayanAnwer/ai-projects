import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { useContacts, useOrganizations, useSaveDeal } from '../../api/hooks'
import type { Deal } from '../../api/types'
import { centsToDollarsInput } from '../../lib/money'
import { STAGES, type StageKey, usualProbability } from '../../lib/stages'
import { type DealForm as Values, dealSchema, toDealInput } from '../../lib/validation'
import { Combobox, type ComboOption } from './Combobox'
import { Field, FormError, FormFooter, fieldAria } from './Field'
import styles from './Forms.module.css'
import { useSubmit } from './useSubmit'

const FIELDS = ['name', 'organization_id', 'contact_id', 'stage', 'value', 'probability', 'close_date'] as const

export interface DealDefaults {
  stage?: StageKey
  organizationId?: number
  contactId?: number
}

/** Contacts at the chosen organization first, then everyone else. */
export function contactOptions(contacts: { id: number; name: string; organization_id: number | null; organization_name: string | null }[], organizationId: string): ComboOption[] {
  const orgId = organizationId === '' ? null : Number(organizationId)
  const at = contacts.filter((c) => orgId !== null && c.organization_id === orgId)
  const others = contacts.filter((c) => !(orgId !== null && c.organization_id === orgId))
  const atName = at[0]?.organization_name
  return [
    ...at.map((c) => ({ value: String(c.id), label: c.name, group: atName ? `At ${atName}` : 'At this organization' })),
    ...others.map((c) => ({ value: String(c.id), label: c.name, hint: c.organization_name ?? undefined, group: at.length ? 'Other contacts' : 'All contacts' })),
  ]
}

export function DealForm({ deal, defaults, onDone }: { deal?: Deal; defaults?: DealDefaults; onDone: () => void }) {
  const orgs = useOrganizations()
  const contacts = useContacts()
  const save = useSaveDeal()
  const startStage: StageKey = deal?.stage ?? defaults?.stage ?? 'new'
  const form = useForm<Values>({
    resolver: zodResolver(dealSchema),
    shouldFocusError: false,
    defaultValues: {
      name: deal?.name ?? '',
      organization_id: String(deal?.organization_id ?? defaults?.organizationId ?? ''),
      contact_id: String(deal?.contact_id ?? defaults?.contactId ?? ''),
      stage: startStage,
      value: deal ? centsToDollarsInput(deal.value_cents) : '',
      probability: String(deal?.probability ?? usualProbability(startStage)),
      close_date: deal?.close_date ?? '',
    },
  })
  const { formErrors, run, onInvalid } = useSubmit(form, FIELDS, { value_cents: 'value' })
  const errors = form.formState.errors
  const organizationId = form.watch('organization_id')
  const onSubmit = form.handleSubmit((values) => {
    const data = { ...toDealInput(values), ...(deal ? {} : { position: 0 }) }
    return run(() => save.mutateAsync({ id: deal?.id, data }), 'Deal saved.', onDone)
  }, onInvalid)
  const orgOptions = (orgs.data ?? []).map((o) => ({ value: String(o.id), label: o.name, hint: o.industry ?? undefined }))
  const stageField = form.register('stage', {
    // Changing the stage fills in its usual probability; typing one afterwards keeps it (concern 9).
    onChange: (e) => form.setValue('probability', String(usualProbability(e.target.value as StageKey))),
  })
  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'contents' }}>
      <div className={styles.sheetBody}>
        <div className={styles.form}>
          <FormError messages={formErrors} />
          <Field id="deal-name" label="Name" required error={errors.name?.message}>
            <input className="input" {...fieldAria('deal-name', errors.name?.message)} {...form.register('name')} autoComplete="off" />
          </Field>
          <Field id="deal-organization" label="Organization" required error={errors.organization_id?.message}>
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
          <Field id="deal-contact" label="Main contact" error={errors.contact_id?.message}>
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
            <Field id="deal-stage" label="Stage" required error={errors.stage?.message}>
              <select className="select" {...fieldAria('deal-stage', errors.stage?.message)} {...stageField}>
                {STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="deal-probability" label="Probability (%)" error={errors.probability?.message}>
              <input className="input mono" inputMode="numeric" {...fieldAria('deal-probability', errors.probability?.message)} {...form.register('probability')} autoComplete="off" />
            </Field>
          </div>
          <div className={styles.row}>
            <Field id="deal-value" label="Value" required error={errors.value?.message}>
              <div className={styles.money} data-invalid={!!errors.value}>
                <span aria-hidden="true">$</span>
                <input inputMode="decimal" {...fieldAria('deal-value', errors.value?.message)} {...form.register('value')} autoComplete="off" />
                <span aria-hidden="true">USD</span>
              </div>
            </Field>
            <Field id="deal-close" label={startStage === 'won' || startStage === 'lost' ? 'Close date' : 'Expected close date'} error={errors.close_date?.message}>
              <input className="input" type="date" {...fieldAria('deal-close', errors.close_date?.message)} {...form.register('close_date')} />
            </Field>
          </div>
        </div>
      </div>
      <FormFooter onCancel={onDone} saving={save.isPending} label={deal ? 'Save' : 'Add deal'} />
    </form>
  )
}
