import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useDeals, useDeleteDeal } from '../api/hooks'
import type { Deal } from '../api/types'
import { LateBadge, StageBadge } from '../components/badges/Badges'
import { DeleteConfirm } from '../components/dialogs/DeleteConfirm'
import { useForms } from '../components/forms/FormsContext'
import { PageHeader } from '../components/shell/Shell'
import { QueryState } from '../components/shell/QueryState'
import { type Columns, DataTable, columnHelper } from '../components/table/DataTable'
import { formatDate } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { STAGE_KEYS } from '../lib/stages'
import { NoOrganization, RowActions, Segmented, recordStyles as styles } from './common'

const h = columnHelper<Deal>()
type Filter = 'all' | 'open' | 'won' | 'lost'

export function filterDeals(deals: Deal[], filter: Filter): Deal[] {
  if (filter === 'all') return deals
  if (filter === 'open') return deals.filter((d) => d.open)
  return deals.filter((d) => d.stage === filter)
}

export function Deals() {
  const query = useDeals()
  const forms = useForms()
  const remove = useDeleteDeal()
  const [filter, setFilter] = useState<Filter>('all')
  const [deleting, setDeleting] = useState<Deal | null>(null)
  const columns = useMemo<Columns<Deal>>(
    () => [
      h.accessor('name', {
        header: 'Name',
        sortFn: 'text',
        cell: (c) => (
          <Link className={styles.nameLink} to={`/deals/${c.row.original.id}`}>
            {c.getValue()}
          </Link>
        ),
      }),
      h.accessor((d) => d.organization_name ?? '', {
        id: 'organization',
        header: 'Organization',
        sortFn: 'text',
        cell: (c) =>
          c.row.original.organization_id ? (
            <Link to={`/organizations/${c.row.original.organization_id}`}>{c.getValue()}</Link>
          ) : (
            <NoOrganization />
          ),
      }),
      h.accessor((d) => d.contact_name ?? '', {
        id: 'contact',
        header: 'Main contact',
        sortFn: 'text',
        cell: (c) =>
          c.row.original.contact_id ? <Link to={`/contacts/${c.row.original.contact_id}`}>{c.getValue()}</Link> : null,
      }),
      h.accessor((d) => STAGE_KEYS.indexOf(d.stage), {
        id: 'stage',
        header: 'Stage',
        sortFn: 'basic',
        cell: (c) => <StageBadge value={c.row.original.stage} />,
      }),
      h.accessor('value_cents', { header: 'Value (USD)', sortFn: 'basic', cell: (c) => formatMoney(c.getValue()) }),
      h.accessor('probability', { header: 'Probability', sortFn: 'basic', cell: (c) => `${c.getValue()}%` }),
      h.accessor('expected_cents', {
        header: 'Expected (USD)',
        sortFn: 'basic',
        cell: (c) => formatMoney(c.getValue()),
      }),
      h.accessor((d) => d.close_date ?? '', {
        id: 'close_date',
        header: 'Close date',
        sortFn: 'text',
        cell: (c) => (
          <span className={styles.closeCell}>
            {c.row.original.late ? <LateBadge /> : null}
            <span className={c.row.original.late ? 'late-text' : undefined}>{formatDate(c.getValue())}</span>
          </span>
        ),
      }),
      h.display({
        id: 'actions',
        header: () => <span className="visually-hidden">Actions</span>,
        cell: (c) => (
          <RowActions
            name={c.row.original.name}
            onEdit={() => forms.openDeal(c.row.original)}
            onDelete={() => setDeleting(c.row.original)}
          />
        ),
      }),
    ],
    [forms],
  )
  const all = useMemo(() => query.data ?? [], [query.data])
  const shown = useMemo(() => filterDeals(all, filter), [all, filter])
  const add = (
    <button type="button" className="btn" onClick={() => forms.openDeal()}>
      <Plus aria-hidden="true" />
      New deal
    </button>
  )
  const options: { value: Filter; label: string; count: number }[] = [
    { value: 'all', label: 'All', count: all.length },
    { value: 'open', label: 'Open', count: filterDeals(all, 'open').length },
    { value: 'won', label: 'Won', count: filterDeals(all, 'won').length },
    { value: 'lost', label: 'Lost', count: filterDeals(all, 'lost').length },
  ]
  return (
    <>
      <PageHeader eyebrow={query.data ? `${filterDeals(all, 'open').length} open deals` : ' '} title="Deals" />
      <QueryState query={query}>
        {() => (
          <DataTable
            data={shown}
            columns={columns}
            searchable={['name', 'organization', 'contact']}
            searchLabel="Search deals"
            noun={{ one: 'deal', many: 'deals' }}
            emptyMessage="No deals yet. Add your first one."
            emptyAction={add}
            filteredOut={all.length > 0}
            toolbar={<Segmented label="Filter deals" value={filter} options={options} onChange={setFilter} />}
            actions={add}
            initialSort={[{ id: 'close_date', desc: false }]}
            getRowId={(d) => String(d.id)}
            numeric={['value_cents', 'probability', 'expected_cents', 'close_date']}
          />
        )}
      </QueryState>
      <DeleteConfirm
        kind="deals"
        id={deleting?.id ?? null}
        name={deleting?.name ?? ''}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.mutateAsync(deleting!.id)}
      />
    </>
  )
}
