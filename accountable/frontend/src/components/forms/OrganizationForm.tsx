import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useMeta, useSaveOrganization } from '../../api/hooks'
import type { Organization } from '../../api/types'
import { type OrganizationForm as Values, organizationSchema, toOrganizationInput } from '../../lib/validation'
import { Field, FormError, FormFooter, errorMessages, fieldAria } from './Field'
import styles from './Forms.module.css'
import { useSubmit } from './useSubmit'

const FIELDS = ['name', 'website', 'industry', 'notes'] as const

function organizationDefaults(organization?: Organization): Values {
  return {
    name: organization?.name ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    notes: organization?.notes ?? '',
  }
}

export function OrganizationForm({ organization, onDone }: { organization?: Organization; onDone: () => void }) {
  const meta = useMeta()
  const save = useSaveOrganization()
  const form = useForm<Values>({
    resolver: zodResolver(organizationSchema),
    shouldFocusError: false,
    defaultValues: organizationDefaults(organization),
  })
  const { formErrors, run, onInvalid } = useSubmit(form, FIELDS)
  const errors = errorMessages(form.formState.errors)
  const onSubmit = form.handleSubmit(
    (values) =>
      run(
        () => save.mutateAsync({ id: organization?.id, data: toOrganizationInput(values) }),
        'Organization saved.',
        onDone,
      ),
    onInvalid,
  )
  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'contents' }}>
      <div className={styles.sheetBody}>
        <div className={styles.form}>
          <FormError messages={formErrors} />
          <Field id="org-name" label="Name" required error={errors.name}>
            <input
              className="input"
              {...fieldAria('org-name', errors.name)}
              {...form.register('name')}
              autoComplete="off"
            />
          </Field>
          <Field id="org-website" label="Website" error={errors.website} hint="For example northwind.com">
            <input
              className="input"
              {...fieldAria('org-website', errors.website)}
              {...form.register('website')}
              inputMode="url"
              autoComplete="off"
            />
          </Field>
          <Field id="org-industry" label="Industry" error={errors.industry}>
            <input
              className="input"
              list="industries"
              {...fieldAria('org-industry', errors.industry)}
              {...form.register('industry')}
              autoComplete="off"
            />
            <datalist id="industries">
              {(meta.data?.industries ?? []).map((i) => (
                <option key={i} value={i} />
              ))}
            </datalist>
          </Field>
          <Field id="org-notes" label="Notes" error={errors.notes}>
            <textarea className="textarea" {...fieldAria('org-notes', errors.notes)} {...form.register('notes')} />
          </Field>
        </div>
      </div>
      <FormFooter onCancel={onDone} saving={save.isPending} label={organization ? 'Save' : 'Add organization'} />
    </form>
  )
}
