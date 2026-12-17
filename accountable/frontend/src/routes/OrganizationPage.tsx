import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useContacts, useDeals, useDeleteOrganization, useOrganization, useTimeline } from '../api/hooks'
import { LateBadge, StageBadge, StatusBadge } from '../components/badges/Badges'
import { DeleteConfirm } from '../components/dialogs/DeleteConfirm'
import { useForms } from '../components/forms/FormsContext'
import { PageHeader } from '../components/shell/Shell'
import { QueryState } from '../components/shell/QueryState'
import { Timeline } from '../components/timeline/Timeline'
import { formatMoney } from '../lib/money'
import { recordStyles as styles } from './common'

export function OrganizationPage() {
  const id = Number(useParams().id)
  const query = useOrganization(id)
  const contacts = useContacts()
  const deals = useDeals()
  const timeline = useTimeline('organizations', id)
  const forms = useForms()
  const remove = useDeleteOrganization()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const org = query.data
  const itsContacts = (contacts.data ?? []).filter((c) => c.organization_id === id)
  const itsDeals = (deals.data ?? []).filter((d) => d.organization_id === id)
  return (
    <>
      <PageHeader
        eyebrow="Organization"
        title={org?.name ?? 'Organization'}
        actions={
          org ? (
            <>
              <button type="button" className="btn secondary" onClick={() => forms.openOrganization(org)}>
                <Pencil aria-hidden="true" />
                Edit
              </button>
              <button type="button" className="btn secondary" onClick={() => setDeleting(true)}>
                <Trash2 aria-hidden="true" />
                Delete
              </button>
            </>
          ) : null
        }
      />
      <QueryState query={query}>
        {(o) => (
          <div className={styles.recordGrid}>
            <div className={styles.stack}>
              <section className="panel" aria-labelledby="details-title">
                <div className="panel-head">
                  <h2 id="details-title">Details</h2>
                </div>
                <dl className="details">
                  <dt>Industry</dt>
                  <dd>{o.industry || '—'}</dd>
                  <dt>Website</dt>
                  <dd>
                    {o.website ? (
                      <a href={o.website} target="_blank" rel="noreferrer">
                        {o.website.replace(/^https?:\/\//, '')}
                      </a>
                    ) : (
                      '—'
                    )}
                  </dd>
                  <dt>Open pipeline</dt>
                  <dd className="mono">{formatMoney(o.open_pipeline_cents)} USD</dd>
                  <dt>Notes</dt>
                  <dd style={{ whiteSpace: 'pre-wrap' }}>{o.notes || '—'}</dd>
                </dl>
              </section>
              <section className="panel" aria-labelledby="contacts-title">
                <div className="panel-head">
                  <h2 id="contacts-title">
                    Contacts <span className="pill">{itsContacts.length}</span>
                  </h2>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={() => forms.openContact(undefined, { organizationId: id })}
                  >
                    <Plus aria-hidden="true" />
                    Add contact
                  </button>
                </div>
                {itsContacts.length === 0 ? (
                  <p className="muted">No contacts yet.</p>
                ) : (
                  <ul className={styles.rowLinks}>
                    {itsContacts.map((c) => (
                      <li key={c.id}>
                        <div>
                          <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                          <div className={styles.sub}>{c.job_title}</div>
                        </div>
                        <StatusBadge value={c.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="panel" aria-labelledby="deals-title">
                <div className="panel-head">
                  <h2 id="deals-title">
                    Deals <span className="pill">{itsDeals.length}</span>
                  </h2>
                  <button
                    type="button"
                    className="btn secondary small"
                    onClick={() => forms.openDeal(undefined, { organizationId: id })}
                  >
                    <Plus aria-hidden="true" />
                    Add deal
                  </button>
                </div>
                {itsDeals.length === 0 ? (
                  <p className="muted">No deals yet.</p>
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
                <small>Everything with its contacts and deals</small>
              </div>
              <QueryState query={timeline}>
                {(entries) => <Timeline entries={entries} kind="organizations" id={id} />}
              </QueryState>
            </section>
          </div>
        )}
      </QueryState>
      <DeleteConfirm
        kind="organizations"
        id={deleting && org ? org.id : null}
        name={org?.name ?? ''}
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          await remove.mutateAsync(id)
          navigate('/organizations')
        }}
      />
    </>
  )
}
