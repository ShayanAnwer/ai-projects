/**
 * Form schemas (Zod) mirroring the backend rules, and mapping a server 422 onto form fields.
 * Form values are what the inputs hold (strings); `to…Input` turns them into API bodies.
 */
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { z } from 'zod'
import { ApiError } from '../api/client'
import type { ActivityInput, ContactInput, DealInput, OrganizationInput } from '../api/types'
import { dollarsToCents } from './money'
import type { StageKey, StatusKey } from './stages'

export const NAME_MAX = 200
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const HOST = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i

const name = z
  .string()
  .trim()
  .min(1, 'Enter a name.')
  .max(NAME_MAX, `Keep the name to ${NAME_MAX} characters or fewer.`)
const optional = z.string().trim()

export function websiteOk(value: string): boolean {
  if (!value) return true
  const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`
  try {
    const parsed = new URL(url)
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') && HOST.test(parsed.hostname) && !/\s/.test(value)
    )
  } catch {
    return false
  }
}

export const organizationSchema = z.object({
  name,
  website: optional.refine(websiteOk, 'Enter a valid website, like example.com.'),
  industry: optional.max(100, 'Keep the industry to 100 characters or fewer.'),
  notes: optional,
})
export type OrganizationForm = z.infer<typeof organizationSchema>

export const contactSchema = z.object({
  name,
  email: optional.refine((v) => !v || EMAIL.test(v), 'Enter a valid email address, like name@example.com.'),
  phone: optional.max(50, 'Keep the phone number to 50 characters or fewer.'),
  job_title: optional.max(200, 'Keep the job title to 200 characters or fewer.'),
  organization_id: z.string(),
  status: z.enum(['lead', 'qualified', 'customer'], 'Choose lead, qualified or customer.'),
})
export type ContactForm = z.infer<typeof contactSchema>

export const dealSchema = z.object({
  name,
  organization_id: z.string().min(1, 'Choose an organization.'),
  contact_id: z.string(),
  stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'], 'Choose a stage.'),
  value: z
    .string()
    .trim()
    .min(1, 'Enter a value.')
    .refine((v) => v === '' || dollarsToCents(v) !== null, 'Enter a value in dollars, like 12500.'),
  probability: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) <= 100), 'Enter a probability from 0 to 100.'),
  close_date: z.string(),
})
export type DealForm = z.infer<typeof dealSchema>

export const activitySchema = z.object({
  type: z.enum(['note', 'call', 'email'], 'Choose note, call or email.'),
  target: z.string().min(1, 'Choose a contact or deal.'),
  description: z.string().trim().min(1, 'Enter a description.'),
  occurred_at: z.string().min(1, 'Enter a date and time.'),
  follow_up_date: z.string(),
  done: z.boolean(),
})
export type ActivityForm = z.infer<typeof activitySchema>

const orNull = (v: string) => (v.trim() === '' ? null : v.trim())
const idOrNull = (v: string) => (v === '' ? null : Number(v))

export function toOrganizationInput(f: OrganizationForm): OrganizationInput {
  return { name: f.name.trim(), website: orNull(f.website), industry: orNull(f.industry), notes: orNull(f.notes) }
}

export function toContactInput(f: ContactForm): ContactInput {
  return {
    name: f.name.trim(),
    email: orNull(f.email),
    phone: orNull(f.phone),
    job_title: orNull(f.job_title),
    organization_id: idOrNull(f.organization_id),
    status: f.status as StatusKey,
  }
}

export function toDealInput(f: DealForm): DealInput {
  return {
    name: f.name.trim(),
    organization_id: idOrNull(f.organization_id),
    contact_id: idOrNull(f.contact_id),
    stage: f.stage as StageKey,
    value_cents: dollarsToCents(f.value) ?? 0,
    probability: f.probability.trim() === '' ? null : Number(f.probability),
    close_date: orNull(f.close_date),
  }
}

/** "contact:3" / "deal:5" → the API's contact_id or deal_id. */
export function parseTarget(target: string): { contact_id: number | null; deal_id: number | null } {
  const [kind, id] = target.split(':')
  return { contact_id: kind === 'contact' ? Number(id) : null, deal_id: kind === 'deal' ? Number(id) : null }
}

export function toActivityInput(f: ActivityForm): ActivityInput {
  return {
    type: f.type,
    ...parseTarget(f.target),
    description: f.description.trim(),
    occurred_at: f.occurred_at.length === 16 ? `${f.occurred_at}:00` : f.occurred_at,
    follow_up_date: orNull(f.follow_up_date),
    done: f.done,
  }
}

/** Server field names that a form shows under a different name. */
const FIELD_ALIASES: Record<string, string> = {
  value_cents: 'value',
  contact_id: 'contact_id',
  for: 'target',
}

/**
 * Put a server 422's messages under the matching fields. Returns the messages that
 * have no field in the form (to show at the top of the form), and the first field set.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
  aliases: Record<string, string> = {},
): { unplaced: string[]; first: string | null; placed: string[] } {
  if (!(error instanceof ApiError)) return { unplaced: ['Something went wrong. Try again.'], first: null, placed: [] }
  if (error.problems.length === 0) return { unplaced: [error.message], first: null, placed: [] }
  const unplaced: string[] = []
  const placed: string[] = []
  let first: string | null = null
  for (const p of error.problems) {
    const field = aliases[p.field] ?? FIELD_ALIASES[p.field] ?? p.field
    if (fields.includes(field)) {
      setError(field as Path<T>, { type: 'server', message: p.message })
      placed.push(field)
      first ??= field
    } else {
      unplaced.push(p.message)
    }
  }
  return { unplaced, first, placed }
}
