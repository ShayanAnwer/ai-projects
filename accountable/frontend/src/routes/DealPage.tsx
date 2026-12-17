import { PenLine, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { useDeal, useDeleteDeal, useMeta, useMoveDeal, useTimeline } from '../api/hooks'
import { LateBadge, StageBadge } from '../components/badges/Badges'
import { DeleteConfirm } from '../components/dialogs/DeleteConfirm'
import { useForms } from '../components/forms/FormsContext'
import { PageHeader } from '../components/shell/Shell'
import { QueryState, errorText } from '../components/shell/QueryState'
import { Timeline } from '../components/timeline/Timeline'
import { formatDate, todayISO } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { STAGES, type StageKey, stageLabel } from '../lib/stages'
import { NoOrganization, recordStyles as styles } from './common'

export function DealPage() {
  const id = Number(useParams().id)
  const query = useDeal(id)
  const timeline = useTimeline('deals', id)
  const meta = useMeta()
  const forms = useForms()
  const remove = useDeleteDeal()
  const move = useMoveDeal(() => meta.data?.today ?? todayISO())
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const deal = query.data

  function changeStage(stage: StageKey) {
    move.mutate(
      { id, stage, index: 0 },
      {
        onSuccess: () => toast.success(`Moved to ${stageLabel(stage)}.`),
        onError: (e) => toast.error(errorText(e)),
      },
    )
  }

  return (
    <>
      <PageHeader
        eyebrow="Deal"
        title={deal?.name ?? 'Deal'}
        actions={
          deal ? (
            <>
              <button type="button" className="btn secondary" onClick={() => forms.openDeal(deal)}>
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
                onClick={() => forms.openActivity(undefined, { target: `deal:${id}`, label: deal.name })}
              >
                <PenLine aria-hidden="true" />
                Log activity
              </button>
            </>
          ) : null
        }
      />
      <QueryState query={query}>
        {(d) => (
          <div className={styles.recordGrid}>
            <section className="panel" aria-labelledby="details-title">
              <div className="panel-head">
                <h2 id="details-title">Details</h2>
                <StageBadge value={d.stage} />
              </div>
              <dl className="details">
                <dt>
                  <label htmlFor="deal-stage-select">Stage</label>
                </dt>
                <dd>
                  <select
                    id="deal-stage-select"
                    className={`select ${styles.stageSelect}`}
                    value={d.stage}
                    onChange={(e) => changeStage(e.target.value as StageKey)}
                    disabled={move.isPending}
                  >
                    {STAGES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </dd>
                <dt>Value</dt>
                <dd className="mono">{formatMoney(d.value_cents)} USD</dd>
                <dt>Probability</dt>
                <dd className="mono">{d.probability}%</dd>
                <dt>Expected revenue</dt>
                <dd className="mono">{formatMoney(d.expected_cents)} USD</dd>
                <dt>{d.open ? 'Expected close' : 'Closed on'}</dt>
                <dd>
                  <span className={d.late ? 'late-text mono' : 'mono'}>
                    {d.close_date ? formatDate(d.close_date) : '—'}
                  </span>{' '}
                  {d.late ? <LateBadge /> : null}
                </dd>
                <dt>Organization</dt>
                <dd>
                  {d.organization_id ? (
                    <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
                  ) : (
                    <NoOrganization />
                  )}
                </dd>
                <dt>Main contact</dt>
                <dd>{d.contact_id ? <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link> : '—'}</dd>
              </dl>
            </section>
            <section className="panel" aria-labelledby="timeline-title">
              <div className="panel-head">
                <h2 id="timeline-title">Timeline</h2>
              </div>
              <QueryState query={timeline}>
                {(entries) => <Timeline entries={entries} kind="deals" id={id} />}
              </QueryState>
            </section>
          </div>
        )}
      </QueryState>
      <DeleteConfirm
        kind="deals"
        id={deleting && deal ? deal.id : null}
        name={deal?.name ?? ''}
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          await remove.mutateAsync(id)
          navigate('/deals')
        }}
      />
    </>
  )
}
