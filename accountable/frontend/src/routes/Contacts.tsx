import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useContacts, useDeleteContact } from '../api/hooks'
import type { Contact } from '../api/types'
import { StatusBadge } from '../components/badges/Badges'
import { DeleteConfirm } from '../components/dialogs/DeleteConfirm'
import { useForms } from '../components/forms/FormsContext'
import { PageHeader } from '../components/shell/Shell'
import { QueryState } from '../components/shell/QueryState'
import { type Columns, DataTable, columnHelper } from '../components/table/DataTable'
import { STATUSES, type StatusKey } from '../lib/stages'
import { NoOrganization, RowActions, Segmented, recordStyles as styles } from './common'

const h = columnHelper<Contact>()
type Filter = 'all' | StatusKey

export function Contacts() {
  const query = useContacts()
  const forms = useForms()
  const remove = useDeleteContact()
  const [filter, setFilter] = useState<Filter>('all')
  const [deleting, setDeleting] = useState<Contact | null>(null)
  const columns = useMemo<Columns<Contact>>(
    () => [
      h.accessor('name', {
        header: 'Name',
        sortFn: 'text',
        cell: (c) => (
          <Link className={styles.nameLink} to={`/contacts/${c.row.original.id}`}>
            {c.getValue()}
          </Link>
        ),
      }),
      h.accessor((c) => c.organization_name ?? '', {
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
      h.accessor((c) => c.job_title ?? '', { id: 'job_title', header: 'Job title', sortFn: 'text' }),
      h.accessor((c) => c.email ?? '', {
        id: 'email',
        header: 'Email',
        sortFn: 'text',
        cell: (c) => (c.getValue() ? <a href={`mailto:${c.getValue()}`}>{c.getValue()}</a> : null),
      }),
      h.accessor((c) => c.phone ?? '', {
        id: 'phone',
        header: 'Phone',
        sortFn: 'text',
        cell: (c) => <span className="mono">{c.getValue()}</span>,
      }),
      h.accessor((c) => STATUSES.findIndex((s) => s.key === c.status), {
        id: 'status',
        header: 'Status',
        sortFn: 'basic',
        cell: (c) => <StatusBadge value={c.row.original.status} />,
      }),
      h.display({
        id: 'actions',
        header: () => <span className="visually-hidden">Actions</span>,
        cell: (c) => (
          <RowActions
            name={c.row.original.name}
            onEdit={() => forms.openContact(c.row.original)}
            onDelete={() => setDeleting(c.row.original)}
          />
        ),
      }),
    ],
    [forms],
  )
  const all = useMemo(() => query.data ?? [], [query.data])
  const shown = useMemo(() => (filter === 'all' ? all : all.filter((c) => c.status === filter)), [all, filter])
  const add = (
    <button
      type="button"
      className="btn"
      onClick={() => forms.openContact(undefined, filter === 'all' ? undefined : { status: filter })}
    >
      <Plus aria-hidden="true" />
      New contact
    </button>
  )
  const options = [
    { value: 'all' as Filter, label: 'All', count: all.length },
    ...STATUSES.map((s) => ({
      value: s.key as Filter,
      label: s.label,
      count: all.filter((c) => c.status === s.key).length,
    })),
  ]
  return (
    <>
      <PageHeader eyebrow={query.data ? `${all.length} contacts` : ' '} title="Contacts" />
      <QueryState query={query}>
        {() => (
          <DataTable
            data={shown}
            columns={columns}
            searchable={['name', 'organization', 'job_title', 'email', 'phone']}
            searchLabel="Search contacts"
            noun={{ one: 'contact', many: 'contacts' }}
            emptyMessage="No contacts yet. Add your first one."
            emptyAction={add}
            filteredOut={all.length > 0}
            toolbar={<Segmented label="Filter by status" value={filter} options={options} onChange={setFilter} />}
            actions={add}
            initialSort={[{ id: 'name', desc: false }]}
            getRowId={(c) => String(c.id)}
          />
        )}
      </QueryState>
      <DeleteConfirm
        kind="contacts"
        id={deleting?.id ?? null}
        name={deleting?.name ?? ''}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.mutateAsync(deleting!.id)}
      />
    </>
  )
}
