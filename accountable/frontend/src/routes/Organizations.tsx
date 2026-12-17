import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useDeleteOrganization, useOrganizations } from '../api/hooks'
import type { Organization } from '../api/types'
import { DeleteConfirm } from '../components/dialogs/DeleteConfirm'
import { useForms } from '../components/forms/FormsContext'
import { PageHeader } from '../components/shell/Shell'
import { QueryState } from '../components/shell/QueryState'
import { type Columns, DataTable, columnHelper } from '../components/table/DataTable'
import { formatMoney } from '../lib/money'
import { RowActions, recordStyles as styles } from './common'

const h = columnHelper<Organization>()

export function Organizations() {
  const query = useOrganizations()
  const forms = useForms()
  const remove = useDeleteOrganization()
  const [deleting, setDeleting] = useState<Organization | null>(null)
  const columns = useMemo<Columns<Organization>>(
    () => [
      h.accessor('name', {
        header: 'Name',
        sortFn: 'text',
        cell: (c) => (
          <Link className={styles.nameLink} to={`/organizations/${c.row.original.id}`}>
            {c.getValue()}
          </Link>
        ),
      }),
      h.accessor((o) => o.industry ?? '', { id: 'industry', header: 'Industry', sortFn: 'text' }),
      h.accessor((o) => o.website ?? '', {
        id: 'website',
        header: 'Website',
        sortFn: 'text',
        cell: (c) =>
          c.getValue() ? (
            <a href={c.getValue()} target="_blank" rel="noreferrer">
              {c
                .getValue()
                .replace(/^https?:\/\/(www\.)?/, '')
                .replace(/\/$/, '')}
            </a>
          ) : null,
      }),
      h.accessor('contact_count', { header: 'Contacts', sortFn: 'basic' }),
      h.accessor('open_deal_count', { header: 'Open deals', sortFn: 'basic' }),
      h.accessor('open_pipeline_cents', {
        header: 'Open pipeline (USD)',
        sortFn: 'basic',
        cell: (c) => formatMoney(c.getValue()),
      }),
      h.display({
        id: 'actions',
        header: () => <span className="visually-hidden">Actions</span>,
        cell: (c) => (
          <RowActions
            name={c.row.original.name}
            onEdit={() => forms.openOrganization(c.row.original)}
            onDelete={() => setDeleting(c.row.original)}
          />
        ),
      }),
    ],
    [forms],
  )
  const add = (
    <button type="button" className="btn" onClick={() => forms.openOrganization()}>
      <Plus aria-hidden="true" />
      New organization
    </button>
  )
  return (
    <>
      <PageHeader eyebrow={query.data ? `${query.data.length} organizations` : ' '} title="Organizations" />
      <QueryState query={query}>
        {(data) => (
          <DataTable
            data={data}
            columns={columns}
            searchable={['name', 'industry', 'website']}
            searchLabel="Search organizations"
            noun={{ one: 'organization', many: 'organizations' }}
            emptyMessage="No organizations yet. Add your first one."
            emptyAction={add}
            actions={add}
            initialSort={[{ id: 'name', desc: false }]}
            getRowId={(o) => String(o.id)}
            numeric={['contact_count', 'open_deal_count', 'open_pipeline_cents']}
          />
        )}
      </QueryState>
      <DeleteConfirm
        kind="organizations"
        id={deleting?.id ?? null}
        name={deleting?.name ?? ''}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.mutateAsync(deleting!.id)}
      />
    </>
  )
}
