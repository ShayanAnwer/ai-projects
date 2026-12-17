import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router'
import { Toaster, toast } from 'sonner'
import type { Activity, Dashboard as Figures, FollowUp, FollowUpGroup } from '../api/types'
import { FormsProvider } from '../components/forms/FormsContext'
import { mockFetch } from '../test/utils'
import { Dashboard, defaultGroup, greeting } from './Dashboard'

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

function followUp(group: FollowUpGroup, over: Partial<FollowUp> = {}): FollowUp {
  return { ...activity(over), follow_up_date: '2026-12-10', group, days_late: 0, ...over }
}

const noFollowUps = (): Record<FollowUpGroup, FollowUp[]> => ({ overdue: [], today: [], next_7_days: [], later: [] })

function figures(over: Partial<Figures> = {}): Figures {
  return {
    today: '2026-12-10',
    months: [{ month: '2026-12', label: 'Dec', year: 2026, won_cents: 4_850_000, won_count: 2, lost_count: 1 }],
    this_month: { month: '2026-12', won_cents: 4_850_000, won_count: 2, lost_count: 1 },
    last_month: { month: '2026-11', label: 'Nov', won_cents: 3_800_000, won_count: 1, lost_count: 0 },
    revenue_change_pct: 28,
    won_count_change: 1,
    open_pipeline: {
      count: 15,
      value_cents: 20_000_000,
      expected_cents: 6_000_000,
      expected_last_month_cents: 5_000_000,
      expected_change_pct: 20,
    },
    by_stage: [
      { stage: 'new', label: 'New', count: 3, value_cents: 5_000_000, expected_cents: 500_000, probability: 10 },
      {
        stage: 'proposal',
        label: 'Proposal',
        count: 2,
        value_cents: 15_000_000,
        expected_cents: 7_500_000,
        probability: 50,
      },
    ],
    late: { count: 2, value_cents: 3_000_000 },
    funnel: [
      { stage: 'new', label: 'New', value_cents: 10_000_000, count: 10, conversion_pct: null },
      { stage: 'qualified', label: 'Qualified', value_cents: 5_000_000, count: 5, conversion_pct: 50 },
    ],
    follow_ups: noFollowUps(),
    recent_activity: [],
    ...over,
  }
}

function showDashboard(data: Figures | Response, url = '/', routes: Record<string, unknown> = {}) {
  const calls = mockFetch({ '/dashboard': data, '/contacts': [], '/deals': [], '/organizations': [], ...routes })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <FormsProvider>
          <Dashboard />
          <Link to="/?followups=later">Later follow-ups</Link>
          <Toaster />
        </FormsProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return calls
}

const panel = (name: string) => screen.getByRole('region', { name })
const tab = (name: RegExp) => screen.getByRole('tab', { name })

// jsdom lacks pointer capture, which a toast uses when clicked.
beforeAll(() => {
  Element.prototype.setPointerCapture ??= () => {}
  Element.prototype.releasePointerCapture ??= () => {}
})

afterEach(() => {
  vi.useRealTimers()
  act(() => toast.dismiss())
})

describe('greeting and default group', () => {
  it('greets by the time of day', () => {
    expect(greeting(9)).toBe("Good morning. Here's how sales are going.")
    expect(greeting(12)).toBe("Good afternoon. Here's how sales are going.")
    expect(greeting(18)).toBe("Good evening. Here's how sales are going.")
  })

  it('opens on overdue when there are any, else the first group with something in it', () => {
    expect(defaultGroup({ overdue: [1], today: [1], next_7_days: [], later: [] })).toBe('overdue')
    expect(defaultGroup({ overdue: [], today: [], next_7_days: [1], later: [1] })).toBe('next_7_days')
    expect(defaultGroup({ overdue: [], today: [], next_7_days: [], later: [] })).toBe('overdue')
  })
})

describe('dashboard', () => {
  it('shows loading, then the date and every figure', async () => {
    showDashboard(figures())
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(await screen.findByTestId('revenue-this-month')).toHaveTextContent('$48,500')
    expect(screen.getByText('Thursday 10 December')).toBeInTheDocument()
    expect(screen.getByText('USD · 2 deals won')).toBeInTheDocument()
    expect(screen.getByText('+28% on November')).toBeInTheDocument()
    expect(within(panel('Open pipeline')).getByText('15 open deals')).toBeInTheDocument()
    expect(within(panel('Expected revenue')).getByText('+20% on November')).toBeInTheDocument()
    expect(screen.getByTestId('won-count')).toHaveTextContent('2')
    expect(within(panel('Deals won this month')).getByText('1 more than November')).toBeInTheDocument()
    expect(screen.getByTestId('late-summary')).toHaveTextContent('2 late deals worth $30,000 USD')
    expect(screen.getByRole('table', { name: 'Revenue won by month, USD' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Deals won and lost by month' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Sales funnel: value reaching each stage, USD' })).toBeInTheDocument()
  })

  it('each stage block opens the Pipeline', async () => {
    showDashboard(figures())
    const strip = await screen.findByRole('region', { name: 'Open pipeline by stage' })
    const links = within(strip).getAllByRole('link')
    expect(links).toHaveLength(2)
    expect(links[1]).toHaveTextContent('Proposal')
    expect(links[1]).toHaveTextContent('2 deals')
    expect(links[1]).toHaveTextContent('$75,000 expected · 50%')
    for (const link of links) expect(link).toHaveAttribute('href', '/pipeline')
  })

  it('a quiet month: one deal, a fall in revenue and one late deal', async () => {
    showDashboard(
      figures({
        this_month: { month: '2026-12', won_cents: 100_000, won_count: 1, lost_count: 0 },
        revenue_change_pct: -14,
        won_count_change: -2,
        late: { count: 1, value_cents: 50_000 },
      }),
    )
    expect(await screen.findByText('USD · 1 deal won')).toBeInTheDocument()
    expect(screen.getByText('-14% on November')).toBeInTheDocument()
    expect(screen.getByText('2 fewer than November')).toBeInTheDocument()
    expect(screen.getByTestId('late-summary')).toHaveTextContent('1 late deal worth $500 USD')
  })

  it('nothing to compare with last month, and no late deals', async () => {
    showDashboard(
      figures({
        revenue_change_pct: null,
        won_count_change: 0,
        late: { count: 0, value_cents: 0 },
        open_pipeline: { ...figures().open_pipeline, expected_change_pct: null },
      }),
    )
    expect(await screen.findByText('Nothing won in November')).toBeInTheDocument()
    expect(screen.getByText('Open deals, value × probability')).toBeInTheDocument()
    expect(within(panel('Deals won this month')).getByText('Same as November')).toBeInTheDocument()
    expect(screen.getByTestId('late-summary')).toHaveTextContent('No late deals')
  })

  it('revenue the same as last month', async () => {
    showDashboard(figures({ revenue_change_pct: 0 }))
    expect(await screen.findByRole('region', { name: 'Revenue won this month' })).toHaveTextContent('Same as November')
  })

  it('a failed load says so with Retry', async () => {
    showDashboard(new Response(JSON.stringify({ detail: 'Database is locked.' }), { status: 500 }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Database is locked.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('the header buttons open the activity and deal forms', async () => {
    showDashboard(figures())
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByRole('dialog', { name: 'Log activity' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'New deal' }))
    expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument()
  })
})

describe('recent activity', () => {
  it('says so when nothing is logged', async () => {
    showDashboard(figures())
    const recent = await screen.findByRole('region', { name: 'Recent activity' })
    expect(within(recent).getByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('lists entries linked to their deal or contact', async () => {
    showDashboard(
      figures({
        recent_activity: [
          activity({ id: 1, type: 'stage_change', description: 'Moved to Won', deal_id: 4, deal_name: 'Renewal' }),
          activity({ id: 2, type: 'call', description: 'Intro call', contact_id: 7, contact_name: 'Ada' }),
        ],
      }),
    )
    const recent = await screen.findByRole('region', { name: 'Recent activity' })
    const items = within(recent).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Moved to Won')
    expect(within(items[0]).getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/4')
    expect(within(items[1]).getByRole('link', { name: 'Ada' })).toHaveAttribute('href', '/contacts/7')
    expect(within(items[1]).getByText('1 Dec 2026, 09:10')).toBeInTheDocument()
  })
})

describe('follow-ups', () => {
  const overdue = followUp('overdue', {
    id: 11,
    type: 'call',
    description: 'Chase the contract',
    follow_up_date: '2026-12-07',
    days_late: 3,
    deal_id: 4,
    deal_name: 'Renewal',
  })
  const dueToday = followUp('today', {
    id: 12,
    type: 'email',
    description: 'Send pricing',
    contact_id: 7,
    contact_name: 'Ada',
  })
  const later = followUp('later', { id: 13, description: 'Check in', follow_up_date: '2027-01-15', contact_id: 7 })
  const all = () => ({ ...noFollowUps(), overdue: [overdue], today: [dueToday], later: [later] })

  it('opens on overdue, with how late each one is and a link to its deal', async () => {
    showDashboard(figures({ follow_ups: all() }))
    const section = await screen.findByRole('region', { name: 'Follow-ups' })
    expect(section).toHaveTextContent('3 open')
    expect(tab(/^Overdue/)).toHaveAttribute('aria-selected', 'true')
    expect(tab(/^Overdue/)).toHaveTextContent('1')
    const panelEl = screen.getByRole('tabpanel')
    expect(panelEl).toHaveTextContent('Chase the contract')
    expect(panelEl).toHaveTextContent('Call for')
    expect(panelEl).toHaveTextContent('7 Dec · 3 days late')
    expect(within(panelEl).getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/4')
  })

  it('clicking a tab shows its group; an empty group says so', async () => {
    showDashboard(figures({ follow_ups: all() }))
    await userEvent.click(await screen.findByRole('tab', { name: /^Today/ }))
    const panelEl = screen.getByRole('tabpanel')
    expect(panelEl).toHaveTextContent('Send pricing')
    expect(panelEl).toHaveTextContent('Email for')
    expect(panelEl).toHaveTextContent('10 Dec')
    expect(panelEl).not.toHaveTextContent('late')
    expect(within(panelEl).getByRole('link', { name: 'Ada' })).toHaveAttribute('href', '/contacts/7')
    await userEvent.click(tab(/^Next 7 days/))
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Nothing due in the next 7 days.')
  })

  it('the arrow keys move between tabs and wrap around', async () => {
    showDashboard(figures({ follow_ups: all() }))
    const overdueTab = await screen.findByRole('tab', { name: /^Overdue/ })
    overdueTab.focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(tab(/^Later/)).toHaveAttribute('aria-selected', 'true')
    expect(tab(/^Later/)).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Note for')
    await userEvent.keyboard('{ArrowRight}')
    expect(tab(/^Overdue/)).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    expect(tab(/^Today/)).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{Home}')
    expect(tab(/^Today/)).toHaveAttribute('aria-selected', 'true')
  })

  it('the address can choose the group, now or later', async () => {
    showDashboard(figures({ follow_ups: all() }), '/?followups=today')
    expect(await screen.findByRole('tab', { name: /^Today/ })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(screen.getByRole('link', { name: 'Later follow-ups' }))
    expect(tab(/^Later/)).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Check in')
  })

  it('an unknown group in the address falls back to the default', async () => {
    showDashboard(figures({ follow_ups: { ...noFollowUps(), later: [later] } }), '/?followups=someday')
    expect(await screen.findByRole('tab', { name: /^Later/ })).toHaveAttribute('aria-selected', 'true')
  })

  it('with none at all, overdue says nothing is overdue', async () => {
    showDashboard(figures())
    expect(await screen.findByRole('tabpanel')).toHaveTextContent('Nothing overdue.')
    expect(screen.getByRole('region', { name: 'Follow-ups' })).toHaveTextContent('0 open')
  })

  it('ticking one marks it done, with Undo for 5 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const calls = showDashboard(figures({ follow_ups: all() }), '/', { 'PATCH /activities/11/done': overdue })
    await user.click(await screen.findByRole('checkbox', { name: 'Mark done: Chase the contract' }))
    expect(await screen.findByText('Marked done.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PATCH')).toMatchObject({ path: '/activities/11/done', body: { done: true } })
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    await act(() => vi.advanceTimersByTimeAsync(6000))
    await waitFor(() => expect(screen.queryByText('Marked done.')).not.toBeInTheDocument())
  })

  it('Undo marks it not done again', async () => {
    const calls = showDashboard(figures({ follow_ups: all() }), '/', { 'PATCH /activities/11/done': overdue })
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Mark done: Chase the contract' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(2))
    expect(calls.filter((c) => c.method === 'PATCH')[1].body).toEqual({ done: false })
  })

  it('a failed Undo shows the error', async () => {
    const calls = showDashboard(figures({ follow_ups: all() }), '/', { 'PATCH /activities/11/done': overdue })
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Mark done: Chase the contract' }))
    const undo = await screen.findByRole('button', { name: 'Undo' })
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ detail: 'Undo failed.' }), { status: 400 }))
    await userEvent.click(undo)
    expect(await screen.findByText('Undo failed.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(1)
  })

  it('a failed save shows the error', async () => {
    showDashboard(figures({ follow_ups: all() }), '/', {
      'PATCH /activities/11/done': new Response(JSON.stringify({ detail: 'Could not save.' }), { status: 400 }),
    })
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Mark done: Chase the contract' }))
    expect(await screen.findByText('Could not save.')).toBeInTheDocument()
    expect(screen.queryByText('Marked done.')).not.toBeInTheDocument()
  })
})
