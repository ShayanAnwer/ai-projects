import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toaster } from 'sonner'
import { useTimeline } from '../../api/hooks'
import type { Activity } from '../../api/types'
import { mockFetch, renderWithProviders } from '../../test/utils'
import { Timeline, loggedOn } from './Timeline'

const TODAY = '2026-12-10'

function activity(over: Partial<Activity> = {}): Activity {
  return {
    id: 1,
    type: 'note',
    description: 'Sent the proposal',
    occurred_at: '2026-12-01T09:10:00',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    contact_id: null,
    contact_name: null,
    deal_id: null,
    deal_name: null,
    deal_contact_id: null,
    deal_contact_name: null,
    created_at: '2026-12-01T09:10:00',
    updated_at: '2026-12-01T09:10:00',
    ...over,
  }
}

function showTimeline(entries: Activity[], kind: 'deals' | 'contacts' | 'organizations' = 'deals', id = 5) {
  return renderWithProviders(
    <>
      <Timeline entries={entries} kind={kind} id={id} />
      <Toaster />
    </>,
  )
}

/** As on a record page: the timeline comes from the server and is refetched after a change. */
function LiveTimeline() {
  const query = useTimeline('deals', 5)
  return query.data ? <Timeline entries={query.data} kind="deals" id={5} /> : null
}

/** A server holding one follow-up whose done flag the PATCH changes. */
function serveFollowUp(done: boolean) {
  let current = activity({ follow_up_date: '2026-12-20', done })
  const routes = {
    '/meta': { today: TODAY },
    get '/deals/5/timeline'() {
      return [current]
    },
  }
  const calls = mockFetch(routes)
  const fetchMock = globalThis.fetch
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === 'PATCH') current = { ...current, done: JSON.parse(String(init.body)).done }
    return fetchMock(input, init)
  }) as typeof fetch
  renderWithProviders(
    <>
      <LiveTimeline />
      <Toaster />
    </>,
  )
  return calls
}

async function openActions(description: string) {
  const trigger = screen.getByRole('button', { name: `Actions for “${description}”` })
  trigger.focus()
  await userEvent.keyboard('{Enter}')
  return trigger
}

beforeEach(() => {
  mockFetch({ '/meta': { today: TODAY } })
})

describe('loggedOn', () => {
  const both = activity({ deal_id: 5, deal_name: 'Renewal', contact_id: 7, contact_name: 'Ada' })

  it('names the deal when shown elsewhere than that deal', () => {
    expect(loggedOn(both, 'contacts', 7)).toEqual({ text: 'on deal', to: '/deals/5', label: 'Renewal' })
    expect(loggedOn(both, 'deals', 6)).toEqual({ text: 'on deal', to: '/deals/5', label: 'Renewal' })
  })

  it('names the contact on the deal itself, and nothing when on its own record', () => {
    expect(loggedOn(both, 'deals', 5)).toEqual({ text: 'with', to: '/contacts/7', label: 'Ada' })
    expect(loggedOn(activity({ contact_id: 7 }), 'contacts', 7)).toBeNull()
    expect(loggedOn(activity(), 'organizations', 1)).toBeNull()
  })

  it('falls back to an empty label when a name is missing', () => {
    expect(loggedOn(activity({ deal_id: 5 }), 'contacts', 7)?.label).toBe('')
    expect(loggedOn(activity({ contact_id: 7 }), 'deals', 5)?.label).toBe('')
  })
})

describe('timeline', () => {
  it('says so when nothing is logged', () => {
    showTimeline([])
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Timeline' })).not.toBeInTheDocument()
  })

  it('lists entries with their type for screen readers and where they were logged', () => {
    showTimeline([
      activity({ id: 1, type: 'call', description: 'Intro call', contact_id: 7, contact_name: 'Ada' }),
      activity({ id: 2, type: 'stage_change', description: 'Moved to Proposal', deal_id: 5, deal_name: 'Renewal' }),
    ])
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Call: Intro call')
    expect(screen.getByRole('link', { name: 'Ada' })).toHaveAttribute('href', '/contacts/7')
    expect(items[1]).toHaveTextContent('Stage change: Moved to Proposal')
    expect(screen.queryByRole('link', { name: 'Renewal' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Actions for “Moved to Proposal”' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Actions for “Intro call”' })).toBeInTheDocument()
  })

  it('shows an overdue follow-up with how late it is', async () => {
    showTimeline([activity({ follow_up_date: '2026-12-07' })])
    expect(await screen.findByText(/Follow up 7 Dec 2026 · 3 days late/)).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('shows a done follow-up as done and not late', async () => {
    showTimeline([activity({ follow_up_date: '2026-12-07', done: true })])
    expect(await screen.findByText('Follow up 7 Dec 2026 · done')).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).toBeChecked()
  })

  it('shows a future follow-up without lateness', async () => {
    showTimeline([activity({ follow_up_date: '2026-12-20' })])
    expect(await screen.findByText('Follow up 20 Dec 2026')).toBeInTheDocument()
  })

  it('ticking a follow-up marks it done', async () => {
    const calls = serveFollowUp(false)
    await userEvent.click(await screen.findByRole('checkbox'))
    expect(await screen.findByText('Marked done.')).toBeInTheDocument()
    expect(await screen.findByText('Follow up 20 Dec 2026 · done')).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).toBeChecked()
    expect(calls.find((c) => c.method === 'PATCH')).toMatchObject({ path: '/activities/1/done', body: { done: true } })
  })

  it('unticking a done follow-up marks it not done', async () => {
    const calls = serveFollowUp(true)
    await userEvent.click(await screen.findByRole('checkbox'))
    expect(await screen.findByText('Marked not done.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ done: false })
  })

  it('a failed save shows the error', async () => {
    mockFetch({
      '/meta': { today: TODAY },
      'PATCH /activities/1/done': new Response(JSON.stringify({ detail: 'Could not save.' }), { status: 400 }),
    })
    showTimeline([activity({ follow_up_date: '2026-12-20' })])
    await userEvent.click(screen.getByRole('checkbox'))
    expect(await screen.findByText('Could not save.')).toBeInTheDocument()
  })

  it('edit opens the activity form', async () => {
    showTimeline([activity()])
    await openActions('Sent the proposal')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }))
    expect(await screen.findByRole('dialog', { name: 'Edit activity' })).toBeInTheDocument()
  })

  it('delete asks first; cancel keeps the entry', async () => {
    const calls = mockFetch({ '/meta': { today: TODAY } })
    showTimeline([activity()])
    await openActions('Sent the proposal')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    expect(await screen.findByRole('alertdialog', { name: 'Delete this activity?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(0)
  })

  it('confirming the delete removes it and says so', async () => {
    const calls = mockFetch({
      '/meta': { today: TODAY },
      'DELETE /activities/1': new Response(null, { status: 204 }),
    })
    showTimeline([activity()])
    await openActions('Sent the proposal')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Activity deleted.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'DELETE')?.path).toBe('/activities/1')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('a failed delete shows the error', async () => {
    mockFetch({
      '/meta': { today: TODAY },
      'DELETE /activities/1': new Response(JSON.stringify({ detail: 'Not allowed.' }), { status: 409 }),
    })
    showTimeline([activity()])
    await openActions('Sent the proposal')
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Not allowed.')).toBeInTheDocument()
  })
})
