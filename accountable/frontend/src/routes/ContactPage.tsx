import { PenLine, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useContact, useDeals, useDeleteContact, useTimeline } from '../api/hooks'
import { LateBadge, StageBadge, StatusBadge } from '../components/badges/Badges'
import { DeleteConfirm } from '../components/dialogs/DeleteConfirm'
import { useForms } from '../components/forms/FormsContext'
import { PageHeader } from '../components/shell/Shell'
import { QueryState } from '../components/shell/QueryState'
import { Timeline } from '../components/timeline/Timeline'
import { formatMoney } from '../lib/money'
import { NoOrganization, recordStyles as styles } from './common'

export function ContactPage() {
  const id = Number(useParams().id)
  const query = useContact(id)
  const deals = useDeals()
  const timeline = useTimeline('contacts', id)
  const forms = useForms()
  const remove = useDeleteContact()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const contact = query.data
  const itsDeals = (deals.data ?? []).filter((d) => d.contact_id === id)
  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title={contact?.name ?? 'Contact'}
        actions={
          contact ? (
            <>
              <button type="button" className="btn secondary" onClick={() => forms.openContact(contact)}>
                <Pencil aria-hidden="true" />
                Edit
              </button>
              <button type="button" className="btn secondary" onClick={() => setDeleting(true)}>
                <Trash2 aria-hidden="true" />
                Delete
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => forms.openActivity(undefined, { target: `contact:${id}`, label: contact.name })}
              >
                <PenLine aria-hidden="true" />
                Log activity
              </button>
            </>
          ) : null
        }
      />
      <QueryState query={query}>
        {(c) => (
          <div className={styles.recordGrid}>
            <div className={styles.stack}>
              <section className="panel" aria-labelledby="details-title">
                <div className="panel-head">
                  <h2 id="details-title">Details</h2>
                  <StatusBadge value={c.status} />
                </div>
                <dl className="details">
                  <dt>Organization</dt>
                  <dd>
                    {c.organization_id ? (
                      <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>
                    ) : (
                      <NoOrganization />
                    )}
                  </dd>
                  <dt>Job title</dt>
                  <dd>{c.job_title || '—'}</dd>
                  <dt>Email</dt>
                  <dd>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : '—'}</dd>
                  <dt>Phone</dt>
                  <dd className="mono">{c.phone || '—'}</dd>
                </dl>
              </section>
              <section className="panel" aria-labelledby="deals-title">
                <div className="panel-head">
                  <h2 id="deals-title">
                    Deals <span className="pill">{itsDeals.length}</span>
                  </h2>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={() =>
                      forms.openDeal(undefined, { organizationId: c.organization_id ?? undefined, contactId: id })
                    }
                  >
                    <Plus aria-hidden="true" />
                    Add deal
                  </button>
                </div>
                {itsDeals.length === 0 ? (
                  <p className="muted">Not the main contact on any deal.</p>
                ) : (
                  <ul className={styles.rowLinks}>
                    {itsDeals.map((d) => (
                      <li key={d.id}>
                        <div>
                          <Link to={`/deals/${d.id}`}>{d.name}</Link>
                          <div className={`${styles.sub} mono`}>{formatMoney(d.value_cents)} USD</div>
                        </div>
                        <span style={{ display: 'flex', gap: 6 }}>
                          {d.late ? <LateBadge /> : null}
                          <StageBadge value={d.stage} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
            <section className="panel" aria-labelledby="timeline-title">
              <div className="panel-head">
                <h2 id="timeline-title">Timeline</h2>
              </div>
              <QueryState query={timeline}>
                {(entries) => <Timeline entries={entries} kind="contacts" id={id} />}
              </QueryState>
            </section>
          </div>
        )}
      </QueryState>
      <DeleteConfirm
        kind="contacts"
        id={deleting && contact ? contact.id : null}
        name={contact?.name ?? ''}
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          await remove.mutateAsync(id)
          navigate('/contacts')
        }}
      />
    </>
  )
}
