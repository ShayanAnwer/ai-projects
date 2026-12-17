import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import type { Contact, Deal, Organization } from '../api/types'
import { FormsProvider } from '../components/forms/FormsContext'

export function renderWithProviders(
  ui: ReactElement,
  { client = new QueryClient({ defaultOptions: { queries: { retry: false } } }) } = {},
) {
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <FormsProvider>{ui}</FormsProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  }
}

let nextId = 1

export function deal(over: Partial<Deal> = {}): Deal {
  const id = over.id ?? nextId++
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: 'Acme',
    contact_id: null,
    contact_name: null,
    stage: 'new',
    value_cents: 100_000,
    probability: 10,
    expected_cents: 10_000,
    close_date: '2027-01-01',
    position: 0,
    open: true,
    late: false,
    created_at: '2026-12-01T09:00:00',
    updated_at: '2026-12-01T09:00:00',
    ...over,
  }
}

export function organization(over: Partial<Organization> = {}): Organization {
  const id = over.id ?? nextId++
  return {
    id,
    name: `Org ${id}`,
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    deal_count: 0,
    open_deal_count: 0,
    open_pipeline_cents: 0,
    created_at: '2026-12-01T09:00:00',
    updated_at: '2026-12-01T09:00:00',
    ...over,
  }
}

export function contact(over: Partial<Contact> = {}): Contact {
  const id = over.id ?? nextId++
  return {
    id,
    name: `Contact ${id}`,
    email: null,
    phone: null,
    job_title: null,
    organization_id: null,
    organization_name: null,
    status: 'lead',
    deal_count: 0,
    created_at: '2026-12-01T09:00:00',
    updated_at: '2026-12-01T09:00:00',
    ...over,
  }
}

/** Replace fetch with canned JSON per path; returns the calls made. */
export function mockFetch(routes: Record<string, unknown>) {
  const calls: { method: string; path: string; body: unknown }[] = []
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).replace(/^\/api/, '')
    const method = init?.method ?? 'GET'
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const key = `${method} ${path}`
    const value = key in routes ? routes[key] : routes[path]
    if (value instanceof Response) return value
    return new Response(JSON.stringify(value ?? []), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
  return calls
}
