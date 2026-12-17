import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { type ReactNode, createElement } from 'react'
import { toast } from 'sonner'
import { deal, mockFetch } from '../test/utils'
import type { Deal } from './types'
import {
  INVALIDATES,
  type MutationName,
  invalidateAfter,
  keys,
  useContact,
  useContacts,
  useDashboard,
  useDeal,
  useDeals,
  useDeleteActivity,
  useDeleteContact,
  useDeleteDeal,
  useDeleteImpact,
  useDeleteOrganization,
  useFollowUps,
  useHealth,
  useMeta,
  useMoveDeal,
  useOrganization,
  useOrganizations,
  useSaveActivity,
  useSaveContact,
  useSaveDeal,
  useSaveOrganization,
  useSetActivityDone,
  useTimeline,
} from './hooks'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

describe('mutations invalidate what they change', () => {
  const expected: Record<MutationName, string[]> = {
    saveOrganization: ['organizations', 'contacts', 'deals', 'meta', 'timeline'],
    deleteOrganization: ['organizations', 'contacts', 'deals', 'meta', 'dashboard', 'timeline'],
    saveContact: ['contacts', 'organizations', 'deals', 'meta', 'dashboard', 'timeline', 'follow-ups'],
    deleteContact: ['contacts', 'organizations', 'deals', 'meta', 'dashboard', 'timeline', 'follow-ups'],
    saveDeal: ['deals', 'organizations', 'contacts', 'meta', 'dashboard', 'timeline'],
    deleteDeal: ['deals', 'organizations', 'contacts', 'meta', 'dashboard', 'timeline', 'follow-ups'],
    moveDeal: ['deals', 'organizations', 'contacts', 'dashboard', 'timeline'],
    saveActivity: ['timeline', 'dashboard', 'follow-ups', 'meta'],
    deleteActivity: ['timeline', 'dashboard', 'follow-ups', 'meta'],
    setActivityDone: ['timeline', 'dashboard', 'follow-ups', 'meta'],
  }

  it.each(Object.keys(expected) as MutationName[])('%s', async (name) => {
    const client = new QueryClient()
    const spy = vi.spyOn(client, 'invalidateQueries')
    await invalidateAfter(client, name)
    expect(spy.mock.calls.map((c) => (c[0] as { queryKey: string[] }).queryKey[0]).sort()).toEqual(
      [...expected[name]].sort(),
    )
  })

  it('a deal change reaches the dashboard and every timeline', () => {
    for (const name of ['saveDeal', 'moveDeal', 'deleteDeal'] as MutationName[]) {
      expect(INVALIDATES[name]).toContainEqual(keys.dashboard)
      expect(INVALIDATES[name]).toContainEqual(keys.timelines)
    }
  })

  it('a prefix reaches record pages too', async () => {
    const client = new QueryClient()
    client.setQueryData(keys.deal(4), { id: 4 })
    client.setQueryData(keys.timeline('contacts', 2), [])
    await invalidateAfter(client, 'moveDeal')
    expect(client.getQueryState(keys.deal(4))?.isInvalidated).toBe(true)
    expect(client.getQueryState(keys.timeline('contacts', 2))?.isInvalidated).toBe(true)
  })
})

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children)
  return { client, wrapper }
}

describe('queries fetch their paths', () => {
  const cases: [string, () => unknown, string][] = [
    ['useMeta', () => useMeta(), '/meta'],
    ['useDashboard', () => useDashboard(), '/dashboard'],
    ['useFollowUps', () => useFollowUps(), '/activities/follow-ups'],
    ['useOrganizations', () => useOrganizations(), '/organizations'],
    ['useOrganization', () => useOrganization(3), '/organizations/3'],
    ['useContacts', () => useContacts(), '/contacts'],
    ['useContact', () => useContact(4), '/contacts/4'],
    ['useDeals', () => useDeals(), '/deals'],
    ['useDeal', () => useDeal(5), '/deals/5'],
    ['useTimeline', () => useTimeline('contacts', 6), '/contacts/6/timeline'],
    ['useDeleteImpact', () => useDeleteImpact('deals', 7), '/deals/7/delete-impact'],
    ['useHealth', () => useHealth(), '/health'],
  ]

  it.each(cases)('%s', async (_name, hook, path) => {
    const calls = mockFetch({ [path]: { ok: path } })
    const { wrapper } = setup()
    const { result } = renderHook(hook, { wrapper })
    await waitFor(() => expect((result.current as { data?: unknown }).data).toEqual({ ok: path }))
    expect(calls).toEqual([{ method: 'GET', path, body: undefined }])
  })

  it('useDeleteImpact waits until there is a record', async () => {
    const calls = mockFetch({})
    const { wrapper } = setup()
    const { result } = renderHook(() => useDeleteImpact('organizations', null), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
    expect(calls).toHaveLength(0)
  })
})

describe('mutations send the right request and invalidate', () => {
  type Save = (v: { id?: number; data: never }) => Promise<unknown>
  it.each([
    ['organizations', (): Save => useSaveOrganization().mutateAsync, 'saveOrganization'],
    ['contacts', (): Save => useSaveContact().mutateAsync, 'saveContact'],
    ['deals', (): Save => useSaveDeal().mutateAsync, 'saveDeal'],
    ['activities', (): Save => useSaveActivity().mutateAsync, 'saveActivity'],
  ] as const)('saving %s POSTs a new record and PUTs an edit', async (path, hook, name) => {
    const calls = mockFetch({})
    const { client, wrapper } = setup()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(hook, { wrapper })
    await act(() => result.current({ data: { name: 'New' } as never }))
    await act(() => result.current({ id: 2, data: { name: 'Edit' } as never }))
    expect(calls).toEqual([
      { method: 'POST', path: `/${path}`, body: { name: 'New' } },
      { method: 'PUT', path: `/${path}/2`, body: { name: 'Edit' } },
    ])
    expect(spy).toHaveBeenCalledTimes(INVALIDATES[name].length * 2)
  })

  it.each([
    ['organizations', () => useDeleteOrganization()],
    ['contacts', () => useDeleteContact()],
    ['deals', () => useDeleteDeal()],
    ['activities', () => useDeleteActivity()],
  ] as const)('deleting %s sends DELETE', async (path, hook) => {
    const calls = mockFetch({ [`DELETE /${path}/8`]: new Response(null, { status: 204 }) })
    const { client, wrapper } = setup()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(hook, { wrapper })
    await act(() => result.current.mutateAsync(8))
    expect(calls).toEqual([{ method: 'DELETE', path: `/${path}/8`, body: undefined }])
    expect(spy).toHaveBeenCalled()
  })

  it('a failed save does not invalidate anything', async () => {
    mockFetch({ 'POST /deals': new Response(JSON.stringify({ detail: 'Nope.' }), { status: 400 }) })
    const { client, wrapper } = setup()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useSaveDeal(), { wrapper })
    await act(() => expect(result.current.mutateAsync({ data: {} as never })).rejects.toThrow('Nope.'))
    expect(spy).not.toHaveBeenCalled()
  })

  it('marks a follow-up done with PATCH', async () => {
    const calls = mockFetch({})
    const { wrapper } = setup()
    const { result } = renderHook(() => useSetActivityDone(), { wrapper })
    await act(() => result.current.mutateAsync({ id: 3, done: true }))
    expect(calls).toEqual([{ method: 'PATCH', path: '/activities/3/done', body: { done: true } }])
  })
})

describe('useMoveDeal', () => {
  const today = () => '2026-12-16'
  beforeEach(() => vi.clearAllMocks())
  const start = (): Deal[] => [
    deal({ id: 1, stage: 'new', position: 0 }),
    deal({ id: 2, stage: 'new', position: 1 }),
    deal({ id: 3, stage: 'qualified', position: 0 }),
  ]

  it('moves the card at once, then saves and refreshes', async () => {
    let finish: (r: Response) => void = () => {}
    const calls: string[] = []
    globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      calls.push(`${init?.method} ${String(input)} ${String(init?.body)}`)
      return new Promise<Response>((resolve) => (finish = resolve))
    }) as typeof fetch
    const { client, wrapper } = setup()
    client.setQueryData(keys.deals, start())
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useMoveDeal(today), { wrapper })
    act(() => result.current.mutate({ id: 1, stage: 'qualified', index: 1 }))
    await waitFor(() => {
      const moved = client.getQueryData<Deal[]>(keys.deals)!.find((d) => d.id === 1)!
      expect(moved).toMatchObject({ stage: 'qualified', position: 1, probability: 25 })
    })
    await waitFor(() => expect(calls).toEqual(['POST /api/deals/1/move {"stage":"qualified","index":1}']))
    finish(new Response(JSON.stringify({ id: 1 }), { status: 200 }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(spy.mock.calls.map((c) => (c[0] as { queryKey: string[] }).queryKey[0]).sort()).toEqual(
      ['contacts', 'dashboard', 'deals', 'organizations', 'timeline'].sort(),
    )
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('puts the card back and says so when the save fails', async () => {
    mockFetch({ 'POST /deals/1/move': new Response(JSON.stringify({ detail: 'No.' }), { status: 500 }) })
    const { client, wrapper } = setup()
    const before = start()
    client.setQueryData(keys.deals, before)
    const { result } = renderHook(() => useMoveDeal(today), { wrapper })
    act(() => result.current.mutate({ id: 1, stage: 'won', index: 0 }))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(client.getQueryData(keys.deals)).toEqual(before)
    expect(toast.error).toHaveBeenCalledWith("Couldn't move the deal. It's back where it was.")
  })

  it('still saves and reports a failure when the board is not loaded', async () => {
    mockFetch({ 'POST /deals/1/move': new Response(null, { status: 500 }) })
    const { client, wrapper } = setup()
    const { result } = renderHook(() => useMoveDeal(today), { wrapper })
    act(() => result.current.mutate({ id: 1, stage: 'won', index: 0 }))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(client.getQueryData(keys.deals)).toBeUndefined()
    expect(toast.error).toHaveBeenCalled()
  })
})
