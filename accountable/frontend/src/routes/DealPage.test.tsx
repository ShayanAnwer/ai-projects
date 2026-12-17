import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { toast } from 'sonner'
import { FormsProvider } from '../components/forms/FormsContext'
import { deal, mockFetch } from '../test/utils'
import { DealPage } from './DealPage'

vi.mock('sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() },
}))

function Where() {
  return <p>At {useLocation().pathname}</p>
}

function renderAt(path: string, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <FormsProvider>
          <Routes>
            <Route path="/deals/:id" element={<DealPage />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </FormsProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const renewal = deal({
  id: 3,
  name: 'Renewal',
  organization_id: 4,
  organization_name: 'Northwind',
  contact_id: 7,
  contact_name: 'Ada Lovelace',
  stage: 'proposal',
  value_cents: 250_000,
  probability: 50,
  expected_cents: 125_000,
  close_date: '2026-11-01',
  late: true,
})

beforeEach(() => {
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
})

describe('DealPage', () => {
  it('shows the details of an open, late deal', async () => {
    mockFetch({ '/deals/3': renewal, '/deals/3/timeline': [], '/meta': { today: '2026-12-16' } })
    renderAt('/deals/3')
    expect(await screen.findByRole('heading', { level: 1, name: 'Renewal' })).toBeInTheDocument()
    expect(screen.getByLabelText('Stage')).toHaveValue('proposal')
    expect(screen.getByText('$2,500 USD')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText('$1,250 USD')).toBeInTheDocument()
    expect(screen.getByText('Expected close')).toBeInTheDocument()
    expect(screen.getByText('1 Nov 2026')).toHaveClass('late-text')
    expect(screen.getByText('Late')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Northwind' })).toHaveAttribute('href', '/organizations/4')
    expect(screen.getByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute('href', '/contacts/7')
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('shows a closed deal without a date, organization or contact', async () => {
    const closed = deal({
      id: 3,
      name: 'Gone',
      stage: 'lost',
      open: false,
      close_date: null,
      organization_id: 0,
      contact_id: null,
    })
    mockFetch({ '/deals/3': closed, '/deals/3/timeline': [] })
    renderAt('/deals/3')
    expect(await screen.findByRole('heading', { level: 1, name: 'Gone' })).toBeInTheDocument()
    expect(screen.getByText('Closed on')).toBeInTheDocument()
    expect(screen.getByText('No organization')).toBeInTheDocument()
    expect(screen.getAllByText('—')).toHaveLength(2)
    expect(screen.queryByText('Late')).not.toBeInTheDocument()
  })

  it('changes the stage from the select and says so', async () => {
    const calls = mockFetch({
      '/deals/3': renewal,
      '/deals': [renewal],
      '/deals/3/timeline': [],
      'POST /deals/3/move': { ...renewal, stage: 'won' },
    })
    renderAt('/deals/3')
    await userEvent.selectOptions(await screen.findByLabelText('Stage'), 'won')
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Moved to Won.'))
    expect(calls.find((c) => c.method === 'POST')).toEqual({
      method: 'POST',
      path: '/deals/3/move',
      body: { stage: 'won', index: 0 },
    })
  })

  it('moves the deal in the cached deal list at once, dated today', async () => {
    mockFetch({ '/deals/3': renewal, '/deals': [renewal], '/deals/3/timeline': [], 'POST /deals/3/move': renewal })
    for (const meta of [{ today: '2026-12-16' }, undefined]) {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      client.setQueryData(['deals'], [renewal])
      if (meta) client.setQueryData(['meta'], meta)
      const view = renderAt('/deals/3', client)
      await userEvent.selectOptions(await screen.findByLabelText('Stage'), 'won')
      await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Moved to Won.'))
      view.unmount()
    }
  })

  it('reports a failed stage change', async () => {
    mockFetch({
      '/deals/3': renewal,
      '/deals/3/timeline': [],
      'POST /deals/3/move': new Response(JSON.stringify({ detail: 'Stage is locked' }), { status: 409 }),
    })
    renderAt('/deals/3')
    await userEvent.selectOptions(await screen.findByLabelText('Stage'), 'negotiation')
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Stage is locked'))
  })

  it('opens the edit and log activity forms', async () => {
    mockFetch({ '/deals/3': renewal, '/deals/3/timeline': [], '/organizations': [], '/contacts': [], '/deals': [] })
    renderAt('/deals/3')
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('dialog', { name: 'Edit Renewal' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(await screen.findByRole('dialog', { name: 'Log activity' })).toBeInTheDocument()
  })

  it('deletes the deal and goes back to the list', async () => {
    const calls = mockFetch({
      '/deals/3': renewal,
      '/deals/3/timeline': [],
      '/deals/3/delete-impact': { activities: 0 },
      'DELETE /deals/3': new Response(null, { status: 204 }),
    })
    renderAt('/deals/3')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Renewal?' })
    await within(dialog).findByText(/It has no activities/)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('At /deals')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/deals/3')).toBe(true)
  })

  it('cancelling the delete keeps the page', async () => {
    mockFetch({ '/deals/3': renewal, '/deals/3/delete-impact': { activities: 0 } })
    renderAt('/deals/3')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { level: 1, name: 'Renewal' })).toBeInTheDocument()
  })

  it('says the record does not exist when it is missing', async () => {
    mockFetch({ '/deals/3': new Response(JSON.stringify({ detail: 'Not found' }), { status: 404 }) })
    renderAt('/deals/3')
    expect(await screen.findByRole('alert')).toHaveTextContent("This record doesn't exist.")
    expect(screen.getByRole('heading', { level: 1, name: 'Deal' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })
})
