import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { SERVER_DOWN } from '../../api/client'
import type { Meta } from '../../api/types'
import { mockFetch } from '../../test/utils'
import { PageHeader, Shell, overdueText } from './Shell'

function meta(over: Partial<Meta> = {}): Meta {
  return {
    today: '2026-12-10',
    stages: [],
    statuses: [],
    activity_types: [],
    industries: [],
    counts: { organizations: 3, contacts: 12, deals: 7 },
    overdue: { count: 0, oldest_date: null },
    ...over,
  }
}

function renderShell(path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<p>Dashboard page</p>} />
            <Route path="pipeline" element={<p>Pipeline page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

const nav = () => screen.getByRole('navigation', { name: 'Main' })

describe('Shell', () => {
  it('shows the sidebar with record counts, the page and a skip link', async () => {
    mockFetch({ '/meta': meta(), '/health': { status: 'ok' } })
    renderShell('/pipeline')
    expect(screen.getByText('Pipeline page')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
    expect(within(nav()).getByRole('link', { name: 'Accountable, go to the dashboard' })).toHaveAttribute('href', '/')
    expect(await within(nav()).findByRole('link', { name: /Organizations\s*,\s*3/ })).toBeInTheDocument()
    expect(within(nav()).getByRole('link', { name: /Contacts\s*,\s*12/ })).toBeInTheDocument()
    expect(within(nav()).getByRole('link', { name: /Deals\s*,\s*7/ })).toBeInTheDocument()
    expect(within(nav()).getByRole('link', { name: 'Pipeline' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav()).getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
    expect(screen.queryByText(/overdue/)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows no counts until they arrive', () => {
    globalThis.fetch = vi.fn(() => new Promise<Response>(() => {})) as typeof fetch
    renderShell()
    expect(within(nav()).getByRole('link', { name: 'Organizations' })).toBeInTheDocument()
    expect(within(nav()).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
  })

  it('notes overdue follow-ups and links to them', async () => {
    mockFetch({ '/meta': meta({ overdue: { count: 2, oldest_date: '2026-12-03' } }), '/health': { status: 'ok' } })
    renderShell()
    const note = await screen.findByRole('link', { name: /2 follow-ups overdue/ })
    expect(note).toHaveTextContent('The oldest is from 3 Dec.')
    expect(note).toHaveAttribute('href', '/?followups=overdue#follow-ups')
  })

  it('has the mode toggle in the sidebar, above the overdue note', async () => {
    mockFetch({ '/meta': meta({ overdue: { count: 2, oldest_date: '2026-12-03' } }), '/health': { status: 'ok' } })
    renderShell('/pipeline')
    const note = await within(nav()).findByRole('link', { name: /2 follow-ups overdue/ })
    const toggle = within(nav()).getByRole('button', { name: 'Dark mode' })
    expect(toggle.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows a banner with Retry when the server is down', async () => {
    mockFetch({ '/meta': meta(), '/health': new Response(null, { status: 503 }) })
    const client = renderShell()
    const banner = await screen.findByRole('alert')
    expect(banner).toHaveTextContent(SERVER_DOWN)
    const refetch = vi.spyOn(client, 'refetchQueries')
    mockFetch({ '/meta': meta(), '/health': { status: 'ok' } })
    await userEvent.click(within(banner).getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalledWith({ type: 'active' })
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })
})

describe('overdueText', () => {
  it('says one or many, with the oldest date when known', () => {
    expect(overdueText(1, '2026-12-03')).toEqual({ title: '1 follow-up overdue', detail: 'The oldest is from 3 Dec.' })
    expect(overdueText(4, null)).toEqual({ title: '4 follow-ups overdue', detail: '' })
  })
})

describe('PageHeader', () => {
  it('shows the title, with the eyebrow and actions when given', () => {
    const { rerender } = render(<PageHeader title="Deals" eyebrow="Records" actions={<button>Add deal</button>} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument()
    expect(screen.getByText('Records')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add deal' })).toBeInTheDocument()
    rerender(<PageHeader title="Contacts" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Contacts' })).toBeInTheDocument()
    expect(screen.queryByText('Records')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
