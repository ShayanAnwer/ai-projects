import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { useOrganizations, useSaveContact } from '../../api/hooks'
import type { Contact } from '../../api/types'
import { STATUSES, type StatusKey } from '../../lib/stages'
import { type ContactForm as Values, contactSchema, toContactInput } from '../../lib/validation'
import { Combobox } from './Combobox'
import { Field, FormError, FormFooter, errorMessages, fieldAria } from './Field'
import styles from './Forms.module.css'
import { useSubmit } from './useSubmit'

const FIELDS = ['name', 'email', 'phone', 'job_title', 'organization_id', 'status'] as const

export interface ContactDefaults {
  organizationId?: number
  status?: StatusKey
}

function contactDefaults(contact?: Contact, defaults: ContactDefaults = {}): Values {
  if (!contact) {
    const organizationId = String(defaults.organizationId ?? '')
    return {
      name: '',
      email: '',
      phone: '',
      job_title: '',
      organization_id: organizationId,
      status: defaults.status ?? 'lead',
    }
  }
  return {
    name: contact.name,
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    job_title: contact.job_title ?? '',
    organization_id: String(contact.organization_id ?? defaults.organizationId ?? ''),
    status: contact.status,
  }
}

export function ContactForm({
  contact,
  defaults,
  onDone,
}: {
  contact?: Contact
  defaults?: ContactDefaults
  onDone: () => void
}) {
  const orgs = useOrganizations()
  const save = useSaveContact()
  const form = useForm<Values>({
    resolver: zodResolver(contactSchema),
    shouldFocusError: false,
    defaultValues: contactDefaults(contact, defaults),
  })
  const { formErrors, run, onInvalid } = useSubmit(form, FIELDS)
  const errors = errorMessages(form.formState.errors)
  const onSubmit = form.handleSubmit(
    (values) =>
      run(() => save.mutateAsync({ id: contact?.id, data: toContactInput(values) }), 'Contact saved.', onDone),
    onInvalid,
  )
  const orgOptions = (orgs.data ?? []).map((o) => ({
    value: String(o.id),
    label: o.name,
    hint: o.industry ?? undefined,
  }))
  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'contents' }}>
      <div className={styles.sheetBody}>
        <div className={styles.form}>
          <FormError messages={formErrors} />
          <Field id="contact-name" label="Name" required error={errors.name}>
            <input
              className="input"
              {...fieldAria('contact-name', errors.name)}
              {...form.register('name')}
              autoComplete="off"
            />
          </Field>
          <Field id="contact-status" label="Status" required error={errors.status}>
            <select className="select" {...fieldAria('contact-status', errors.status)} {...form.register('status')}>
              {STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="contact-organization" label="Organization" error={errors.organization_id}>
            <Controller
              control={form.control}
              name="organization_id"
              render={({ field }) => (
                <Combobox
                  ref={field.ref}
                  id="contact-organization"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  options={orgOptions}
                  placeholder="No organization"
                  searchPlaceholder="Search organizations"
                  noneLabel="No organization"
                  invalid={!!errors.organization_id}
                  describedBy={errors.organization_id ? 'contact-organization-error' : undefined}
                />
              )}
            />
          </Field>
          <Field id="contact-job" label="Job title" error={errors.job_title}>
            <input
              className="input"
              {...fieldAria('contact-job', errors.job_title)}
              {...form.register('job_title')}
              autoComplete="off"
            />
          </Field>
          <div className={styles.row}>
            <Field id="contact-email" label="Email" error={errors.email}>
              <input
                className="input"
                type="email"
                {...fieldAria('contact-email', errors.email)}
                {...form.register('email')}
                autoComplete="off"
              />
            </Field>
            <Field id="contact-phone" label="Phone" error={errors.phone}>
              <input
                className="input"
                type="tel"
                {...fieldAria('contact-phone', errors.phone)}
                {...form.register('phone')}
                autoComplete="off"
              />
            </Field>
          </div>
        </div>
      </div>
      <FormFooter onCancel={onDone} saving={save.isPending} label={contact ? 'Save' : 'Add contact'} />
    </form>
  )
}
