import { QueryClient } from '@tanstack/react-query'
import { INVALIDATES, type MutationName, invalidateAfter, keys } from './hooks'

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
    expect(spy.mock.calls.map((c) => (c[0] as { queryKey: string[] }).queryKey[0]).sort()).toEqual([...expected[name]].sort())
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
