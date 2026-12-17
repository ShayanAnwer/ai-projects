/**
 * TanStack Query hooks. Every mutation lists the queries it makes stale (INVALIDATES),
 * so every screen shows a change at once: lists, record pages, timelines, the dashboard
 * and the sidebar counts.
 */
import { type QueryClient, type QueryKey, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { moveDealLocally } from '../components/board/boardLogic'
import type { StageKey } from '../lib/stages'
import { api } from './client'
import type {
  Activity,
  ActivityInput,
  Contact,
  ContactInput,
  Dashboard,
  Deal,
  DealInput,
  DeleteImpact,
  FollowUp,
  Meta,
  Organization,
  OrganizationInput,
  RecordKind,
} from './types'

export const keys = {
  meta: ['meta'] as const,
  health: ['health'] as const,
  dashboard: ['dashboard'] as const,
  followUps: ['follow-ups'] as const,
  organizations: ['organizations'] as const,
  organization: (id: number) => ['organizations', id] as const,
  contacts: ['contacts'] as const,
  contact: (id: number) => ['contacts', id] as const,
  deals: ['deals'] as const,
  deal: (id: number) => ['deals', id] as const,
  timelines: ['timeline'] as const,
  timeline: (kind: RecordKind, id: number) => ['timeline', kind, id] as const,
  deleteImpact: (kind: RecordKind, id: number) => ['delete-impact', kind, id] as const,
}

export type MutationName =
  | 'saveOrganization'
  | 'deleteOrganization'
  | 'saveContact'
  | 'deleteContact'
  | 'saveDeal'
  | 'deleteDeal'
  | 'moveDeal'
  | 'saveActivity'
  | 'deleteActivity'
  | 'setActivityDone'

/** The query-key prefixes each mutation makes stale. */
export const INVALIDATES: Record<MutationName, QueryKey[]> = {
  // Organization names show on contacts and deals; counts on the sidebar.
  saveOrganization: [keys.organizations, keys.contacts, keys.deals, keys.meta, keys.timelines],
  deleteOrganization: [keys.organizations, keys.contacts, keys.deals, keys.meta, keys.dashboard, keys.timelines],
  saveContact: [
    keys.contacts,
    keys.organizations,
    keys.deals,
    keys.meta,
    keys.dashboard,
    keys.timelines,
    keys.followUps,
  ],
  deleteContact: [
    keys.contacts,
    keys.organizations,
    keys.deals,
    keys.meta,
    keys.dashboard,
    keys.timelines,
    keys.followUps,
  ],
  // A deal changes pipeline figures (organizations, dashboard), contact status on Won, and timelines.
  saveDeal: [keys.deals, keys.organizations, keys.contacts, keys.meta, keys.dashboard, keys.timelines],
  deleteDeal: [
    keys.deals,
    keys.organizations,
    keys.contacts,
    keys.meta,
    keys.dashboard,
    keys.timelines,
    keys.followUps,
  ],
  moveDeal: [keys.deals, keys.organizations, keys.contacts, keys.dashboard, keys.timelines],
  saveActivity: [keys.timelines, keys.dashboard, keys.followUps, keys.meta],
  deleteActivity: [keys.timelines, keys.dashboard, keys.followUps, keys.meta],
  setActivityDone: [keys.timelines, keys.dashboard, keys.followUps, keys.meta],
}

export function invalidateAfter(client: QueryClient, name: MutationName): Promise<void> {
  return Promise.all(INVALIDATES[name].map((queryKey) => client.invalidateQueries({ queryKey }))).then(() => undefined)
}

// ---- queries ------------------------------------------------------------

export const useMeta = () => useQuery({ queryKey: keys.meta, queryFn: () => api.get<Meta>('/meta') })
export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<Dashboard>('/dashboard') })
export const useFollowUps = () =>
  useQuery({ queryKey: keys.followUps, queryFn: () => api.get<FollowUp[]>('/activities/follow-ups') })
export const useOrganizations = () =>
  useQuery({ queryKey: keys.organizations, queryFn: () => api.get<Organization[]>('/organizations') })
export const useOrganization = (id: number) =>
  useQuery({ queryKey: keys.organization(id), queryFn: () => api.get<Organization>(`/organizations/${id}`) })
export const useContacts = () => useQuery({ queryKey: keys.contacts, queryFn: () => api.get<Contact[]>('/contacts') })
export const useContact = (id: number) =>
  useQuery({ queryKey: keys.contact(id), queryFn: () => api.get<Contact>(`/contacts/${id}`) })
export const useDeals = () => useQuery({ queryKey: keys.deals, queryFn: () => api.get<Deal[]>('/deals') })
export const useDeal = (id: number) =>
  useQuery({ queryKey: keys.deal(id), queryFn: () => api.get<Deal>(`/deals/${id}`) })
export const useTimeline = (kind: RecordKind, id: number) =>
  useQuery({ queryKey: keys.timeline(kind, id), queryFn: () => api.get<Activity[]>(`/${kind}/${id}/timeline`) })
export const useDeleteImpact = (kind: RecordKind, id: number | null) =>
  useQuery({
    queryKey: keys.deleteImpact(kind, id ?? 0),
    queryFn: () => api.get<DeleteImpact>(`/${kind}/${id}/delete-impact`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  })

export const useHealth = () =>
  useQuery({
    queryKey: keys.health,
    queryFn: () => api.get<{ status: string }>('/health'),
    retry: false,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
  })

// ---- mutations --------------------------------------------------------------

function useSave<TInput, TOut>(name: MutationName, path: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: TInput }) =>
      id ? api.put<TOut>(`${path}/${id}`, data) : api.post<TOut>(path, data),
    onSuccess: () => invalidateAfter(client, name),
  })
}

function useDelete(name: MutationName, path: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete(`${path}/${id}`),
    onSuccess: () => invalidateAfter(client, name),
  })
}

export const useSaveOrganization = () => useSave<OrganizationInput, Organization>('saveOrganization', '/organizations')
export const useDeleteOrganization = () => useDelete('deleteOrganization', '/organizations')
export const useSaveContact = () => useSave<ContactInput, Contact>('saveContact', '/contacts')
export const useDeleteContact = () => useDelete('deleteContact', '/contacts')
export const useSaveDeal = () => useSave<DealInput, Deal>('saveDeal', '/deals')
export const useDeleteDeal = () => useDelete('deleteDeal', '/deals')
export const useDeleteActivity = () => useDelete('deleteActivity', '/activities')

export function useSaveActivity() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: ActivityInput }) =>
      id ? api.put<Activity>(`/activities/${id}`, data) : api.post<Activity>('/activities', data),
    onSuccess: () => invalidateAfter(client, 'saveActivity'),
  })
}

export function useSetActivityDone() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api.patch<Activity>(`/activities/${id}/done`, { done }),
    onSuccess: () => invalidateAfter(client, 'setActivityDone'),
  })
}

/** Board move: the card and the column figures change at once; rolled back if the save fails. */
export function useMoveDeal(today: () => string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, stage, index }: { id: number; stage: StageKey; index: number }) =>
      api.post<Deal>(`/deals/${id}/move`, { stage, index }),
    onMutate: async ({ id, stage, index }) => {
      // Move the card first, so it never flashes back to where it was; then stop any
      // refetch in flight from overwriting it.
      const previous = client.getQueryData<Deal[]>(keys.deals)
      if (previous) client.setQueryData<Deal[]>(keys.deals, moveDealLocally(previous, id, stage, index, today()))
      await client.cancelQueries({ queryKey: keys.deals, exact: true }, { revert: false })
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) client.setQueryData(keys.deals, context.previous)
      toast.error("Couldn't move the deal. It's back where it was.")
    },
    onSettled: () => invalidateAfter(client, 'moveDeal'),
  })
}
