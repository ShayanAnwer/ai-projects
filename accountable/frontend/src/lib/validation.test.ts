import { ApiError } from '../api/client'
import {
  activitySchema,
  applyServerErrors,
  contactSchema,
  dealSchema,
  organizationSchema,
  toActivityInput,
  toDealInput,
  websiteOk,
} from './validation'

function errors(
  schema: {
    safeParse: (v: unknown) => { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }
  },
  value: unknown,
) {
  const r = schema.safeParse(value)
  return Object.fromEntries((r.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]))
}

const deal = {
  name: 'Renewal',
  organization_id: '1',
  contact_id: '',
  stage: 'new',
  value: '12500',
  probability: '',
  close_date: '',
}

describe('form rules match the backend', () => {
  it('organization: name required and trimmed, website checked', () => {
    expect(errors(organizationSchema, { name: '  ', website: '', industry: '', notes: '' })).toEqual({
      name: 'Enter a name.',
    })
    expect(errors(organizationSchema, { name: 'x'.repeat(201), website: '', industry: '', notes: '' })).toEqual({
      name: 'Keep the name to 200 characters or fewer.',
    })
    expect(errors(organizationSchema, { name: 'Acme', website: 'not a site', industry: '', notes: '' })).toEqual({
      website: 'Enter a valid website, like example.com.',
    })
    expect(websiteOk('example.com')).toBe(true)
    expect(websiteOk('http://example.com/about')).toBe(true)
    expect(websiteOk('example')).toBe(false)
    expect(websiteOk('ftp://example.com')).toBe(false)
  })

  it('contact: name required, email checked when given', () => {
    const base = { name: 'Ada', email: '', phone: '', job_title: '', organization_id: '', status: 'lead' }
    expect(errors(contactSchema, base)).toEqual({})
    expect(errors(contactSchema, { ...base, name: '' })).toEqual({ name: 'Enter a name.' })
    expect(errors(contactSchema, { ...base, email: 'ada@' })).toEqual({
      email: 'Enter a valid email address, like name@example.com.',
    })
  })

  it('deal: name, organization, stage and value required', () => {
    expect(errors(dealSchema, deal)).toEqual({})
    expect(errors(dealSchema, { ...deal, name: '', organization_id: '', value: '' })).toEqual({
      name: 'Enter a name.',
      organization_id: 'Choose an organization.',
      value: 'Enter a value.',
    })
    expect(errors(dealSchema, { ...deal, value: '-3' })).toEqual({ value: 'Enter a value in dollars, like 12500.' })
    expect(errors(dealSchema, { ...deal, probability: '101' })).toEqual({
      probability: 'Enter a probability from 0 to 100.',
    })
    expect(toDealInput({ ...deal, value: '12,500.50', probability: '60', contact_id: '4' } as never)).toMatchObject({
      value_cents: 1_250_050,
      probability: 60,
      organization_id: 1,
      contact_id: 4,
      close_date: null,
    })
    expect(toDealInput(deal as never).probability).toBeNull()
  })

  it('activity: type, description, date and what it is for', () => {
    const a = {
      type: 'call',
      target: 'deal:5',
      description: 'Called',
      occurred_at: '2026-12-10T14:30',
      follow_up_date: '',
      done: false,
    }
    expect(errors(activitySchema, a)).toEqual({})
    expect(errors(activitySchema, { ...a, description: ' ', target: '', occurred_at: '' })).toEqual({
      description: 'Enter a description.',
      target: 'Choose a contact or deal.',
      occurred_at: 'Enter a date and time.',
    })
    expect(toActivityInput(a as never)).toMatchObject({
      deal_id: 5,
      contact_id: null,
      occurred_at: '2026-12-10T14:30:00',
      follow_up_date: null,
    })
  })

  it('maps a server 422 onto the right fields', () => {
    const set: Record<string, string> = {}
    const setError = (field: string, e: { message?: string }) => {
      set[field] = e.message ?? ''
    }
    const error = new ApiError(422, 'x', [
      { field: 'value_cents', message: 'Enter a value of $0 or more.' },
      { field: 'organization_id', message: 'Choose an organization.' },
      { field: 'mystery', message: 'Something else.' },
    ])
    const result = applyServerErrors(error, setError as never, Object.keys(deal))
    expect(set).toEqual({ value: 'Enter a value of $0 or more.', organization_id: 'Choose an organization.' })
    expect(result).toEqual({ unplaced: ['Something else.'], first: 'value', placed: ['value', 'organization_id'] })
  })

  it('maps "for" onto the activity target and passes on other errors', () => {
    const set: Record<string, string> = {}
    applyServerErrors(
      new ApiError(422, 'x', [{ field: 'for', message: 'Choose one contact or one deal.' }]),
      ((f: string, e: { message: string }) => (set[f] = e.message)) as never,
      ['target'],
    )
    expect(set).toEqual({ target: 'Choose one contact or one deal.' })
    expect(applyServerErrors(new ApiError(0, 'Server down'), (() => {}) as never, []).unplaced).toEqual(['Server down'])
  })
})

describe('mapping edge cases', () => {
  it('sends 0 cents for a value the schema would have caught', () => {
    const f = {
      name: 'X',
      organization_id: '1',
      contact_id: '',
      stage: 'new',
      value: 'lots',
      probability: '',
      close_date: '',
    } as const
    expect(toDealInput(f)).toMatchObject({ value_cents: 0, probability: null, contact_id: null, close_date: null })
  })

  it('keeps a time that already has seconds', () => {
    const f = {
      type: 'note',
      target: 'deal:2',
      description: 'x',
      occurred_at: '2026-12-10T14:30:15',
      follow_up_date: '',
      done: false,
    } as const
    expect(toActivityInput(f)).toMatchObject({ occurred_at: '2026-12-10T14:30:15', deal_id: 2, contact_id: null })
  })

  it('shows a plain message for an error that is not from the API', () => {
    const setError = vi.fn()
    expect(applyServerErrors(new Error('boom'), setError, ['name'])).toEqual({
      unplaced: ['Something went wrong. Try again.'],
      first: null,
      placed: [],
    })
    expect(setError).not.toHaveBeenCalled()
  })
})
