import { Clock, Layers, PenLine, Plus, Target, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useDashboard, useSetActivityDone } from '../api/hooks'
import type { Activity, Dashboard as Figures, FollowUp, FollowUpGroup } from '../api/types'
import { FunnelChart, RevenueChart, WonLostChart } from '../components/charts/Charts'
import {
  changeText,
  countChangeText,
  fillMonths,
  followUpCount,
  funnelColumns,
  monthName,
  revenueSeries,
  stageBlocks,
  wonLostSeries,
} from '../components/charts/chartData'
import { useForms } from '../components/forms/FormsContext'
import { PageHeader } from '../components/shell/Shell'
import { QueryState, errorText } from '../components/shell/QueryState'
import { TYPE_ICONS } from '../components/timeline/Timeline'
import { formatRelative, formatShortDate, lateText, parseLocal } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { stage } from '../lib/stages'
import styles from './Dashboard.module.css'

export function greeting(hour: number): string {
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  return `${part}. Here's how sales are going.`
}

export function Dashboard() {
  const query = useDashboard()
  const forms = useForms()
  const today = query.data?.today
  return (
    <>
      <PageHeader
        eyebrow={
          today
            ? parseLocal(today).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
            : ' '
        }
        title="Dashboard"
        actions={
          <>
            <button type="button" className="btn secondary" onClick={() => forms.openActivity()}>
              <PenLine aria-hidden="true" />
              Log activity
            </button>
            <button type="button" className="btn" onClick={() => forms.openDeal()}>
              <Plus aria-hidden="true" />
              New deal
            </button>
          </>
        }
      />
      <QueryState query={query}>{(d) => <DashboardGrid d={d} />}</QueryState>
    </>
  )
}

function DashboardGrid({ d }: { d: Figures }) {
  const months = fillMonths(d.months, d.this_month.month)
  const lastMonth = monthName(d.last_month.month)
  const revenueChange = changeText(d.revenue_change_pct, lastMonth)
  const expectedChange = changeText(d.open_pipeline.expected_change_pct, lastMonth)
  const ChangeIcon = (d.revenue_change_pct ?? 0) < 0 ? TrendingDown : TrendingUp
  const changeClass =
    d.revenue_change_pct === null || d.revenue_change_pct === 0
      ? styles.flat
      : d.revenue_change_pct > 0
        ? styles.up
        : styles.down
  return (
    <div className={styles.grid}>
      <section className={`panel ${styles.hero}`} aria-labelledby="revenue-title">
        <div>
          <h2 id="revenue-title" className="label">
            Revenue won this month
          </h2>
          <div className={styles.big} data-testid="revenue-this-month">
            {formatMoney(d.this_month.won_cents)}
          </div>
          <div className={styles.cur}>
            USD · {d.this_month.won_count} {d.this_month.won_count === 1 ? 'deal' : 'deals'} won
          </div>
          <div className={`${styles.change} ${changeClass}`}>
            {revenueChange ? <ChangeIcon aria-hidden="true" /> : null}
            {revenueChange ?? `Nothing won in ${lastMonth}`}
          </div>
          <p className={styles.quote}>{greeting(new Date().getHours())}</p>
        </div>
        <RevenueChart data={revenueSeries(months)} />
      </section>

      <div className={styles.tiles}>
        <Tile
          label="Open pipeline"
          value={formatMoney(d.open_pipeline.value_cents)}
          unit="USD"
          note={`${d.open_pipeline.count} open deals`}
          icon={<Layers />}
          bg="var(--cerulean-tint)"
          fg="var(--cerulean-text)"
        />
        <Tile
          label="Expected revenue"
          value={formatMoney(d.open_pipeline.expected_cents)}
          unit="USD"
          note={expectedChange ?? 'Open deals, value × probability'}
          icon={<Target />}
          bg="var(--marigold-tint)"
          fg="var(--marigold-text)"
        />
        <Tile
          label="Deals won this month"
          value={String(d.this_month.won_count)}
          note={countChangeText(d.won_count_change, lastMonth)}
          icon={<Trophy />}
          bg="var(--sea-green-tint)"
          fg="var(--sea-green-text)"
          testId="won-count"
        />
      </div>

      <PipelineByStage d={d} />

      <section className={`panel ${styles.span5}`} aria-labelledby="funnel-title">
        <div className="panel-head">
          <h2 id="funnel-title">Sales funnel</h2>
          <small>Value reaching each stage · USD</small>
        </div>
        <FunnelChart columns={funnelColumns(d.funnel)} />
      </section>

      <section className={`panel ${styles.span7}`} aria-labelledby="wonlost-title">
        <div className="panel-head">
          <h2 id="wonlost-title">Deals won and lost</h2>
          <small className={styles.legend}>
            <span>
              <i className={styles.dot} style={{ background: 'var(--stage-won)' }} /> Won
            </span>
            <span>
              <i className={styles.dot} style={{ background: 'var(--stage-lost)' }} /> Lost
            </span>
          </small>
        </div>
        <WonLostChart data={wonLostSeries(months)} />
      </section>

      <FollowUps d={d} />
      <RecentActivity items={d.recent_activity} />
    </div>
  )
}

function Tile({
  label,
  value,
  unit,
  note,
  icon,
  bg,
  fg,
  testId,
}: {
  label: string
  value: string
  unit?: string
  note: string
  icon: React.ReactNode
  bg: string
  fg: string
  testId?: string
}) {
  return (
    <section className={`panel ${styles.tile}`} aria-label={label}>
      <div>
        <div className="label">{label}</div>
        <div className={styles.fig} data-testid={testId}>
          {value}
          {unit ? <small>{unit}</small> : null}
        </div>
        <div className={styles.tileNote}>{note}</div>
      </div>
      <span className={styles.icon} style={{ background: bg, color: fg }} aria-hidden="true">
        {icon}
      </span>
    </section>
  )
}

function PipelineByStage({ d }: { d: Figures }) {
  const blocks = stageBlocks(d.by_stage)
  return (
    <section className={`panel ${styles.full}`} aria-labelledby="by-stage-title">
      <div className="panel-head">
        <h2 id="by-stage-title">Open pipeline by stage</h2>
        <small>Click a stage to open the Pipeline · USD</small>
      </div>
      <div className={styles.strip}>
        {blocks.map((b) => {
          const s = stage(b.stage)
          return (
            <Link
              key={b.stage}
              to="/pipeline"
              className={styles.seg}
              style={{ flex: b.grow, background: s.solid, color: s.onColor }}
            >
              <div className={styles.segName}>
                <span>{s.label}</span>
                <span>{b.count} deals</span>
              </div>
              <div>
                <div className={styles.segValue}>{formatMoney(b.value_cents)}</div>
                <div className={styles.segExpected}>
                  {formatMoney(b.expected_cents)} expected · {b.probability}%
                </div>
                <span className="visually-hidden">USD. Open the Pipeline.</span>
              </div>
            </Link>
          )
        })}
      </div>
      <div className={styles.stripFoot}>
        <span>
          {d.open_pipeline.count} open deals · <b>{formatMoney(d.open_pipeline.value_cents)}</b> USD ·{' '}
          <b>{formatMoney(d.open_pipeline.expected_cents)}</b> USD expected
        </span>
        <span data-testid="late-summary">
          {d.late.count === 0 ? (
            'No late deals'
          ) : (
            <>
              {d.late.count} late {d.late.count === 1 ? 'deal' : 'deals'} worth{' '}
              <b className={styles.lateFig}>{formatMoney(d.late.value_cents)}</b> USD
            </>
          )}
        </span>
      </div>
    </section>
  )
}

const GROUPS: { key: FollowUpGroup; label: string; empty: string }[] = [
  { key: 'overdue', label: 'Overdue', empty: 'Nothing overdue.' },
  { key: 'today', label: 'Today', empty: 'Nothing due today.' },
  { key: 'next_7_days', label: 'Next 7 days', empty: 'Nothing due in the next 7 days.' },
  { key: 'later', label: 'Later', empty: 'Nothing due later.' },
]

/** Overdue when there are any, otherwise the first group with something in it. */
export function defaultGroup(groups: Record<FollowUpGroup, unknown[]>): FollowUpGroup {
  return GROUPS.find((g) => groups[g.key].length > 0)?.key ?? 'overdue'
}

function isGroup(key: string | null): key is FollowUpGroup {
  return GROUPS.some((g) => g.key === key)
}

function FollowUps({ d }: { d: Figures }) {
  const [params] = useSearchParams()
  const asked = params.get('followups') as FollowUpGroup | null
  const [group, setGroup] = useState<FollowUpGroup>(() => (isGroup(asked) ? asked : defaultGroup(d.follow_ups)))
  // A link to another group (such as the sidebar's overdue note) switches to it.
  const [lastAsked, setLastAsked] = useState(asked)
  if (asked !== lastAsked) {
    setLastAsked(asked)
    if (isGroup(asked)) setGroup(asked)
  }
  const setDone = useSetActivityDone()
  const items = d.follow_ups[group]
  const current = GROUPS.find((g) => g.key === group)!

  function markDone(f: FollowUp) {
    setDone.mutate(
      { id: f.id, done: true },
      {
        onSuccess: () =>
          toast('Marked done.', {
            duration: 5000,
            action: {
              label: 'Undo',
              onClick: () => setDone.mutate({ id: f.id, done: false }, { onError: (e) => toast.error(errorText(e)) }),
            },
          }),
        onError: (e) => toast.error(errorText(e)),
      },
    )
  }

  return (
    <section id="follow-ups" className={`panel ${styles.span7}`} aria-labelledby="followups-title">
      <div className="panel-head">
        <h2 id="followups-title">Follow-ups</h2>
        <small>{followUpCount(d)} open</small>
      </div>
      <div className={styles.tabs} role="tablist" aria-label="Follow-ups by date">
        {GROUPS.map((g) => {
          const n = d.follow_ups[g.key].length
          return (
            <button
              key={g.key}
              type="button"
              role="tab"
              id={`tab-${g.key}`}
              aria-selected={g.key === group}
              aria-controls="followups-panel"
              tabIndex={g.key === group ? 0 : -1}
              className={styles.tab}
              onClick={() => setGroup(g.key)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
                const i = GROUPS.findIndex((x) => x.key === group)
                const next = GROUPS[(i + (e.key === 'ArrowRight' ? 1 : GROUPS.length - 1)) % GROUPS.length]
                setGroup(next.key)
                document.getElementById(`tab-${next.key}`)?.focus()
              }}
            >
              {g.label}
              <span className={`${styles.tabCount} ${g.key === 'overdue' && n > 0 ? styles.alertCount : ''}`}>{n}</span>
            </button>
          )
        })}
      </div>
      <div id="followups-panel" role="tabpanel" aria-labelledby={`tab-${group}`}>
        {items.length === 0 ? (
          <p className="muted" style={{ padding: '16px 4px' }}>
            {current.empty}
          </p>
        ) : (
          <ul className={styles.tasks}>
            {items.map((f) => {
              const Icon = TYPE_ICONS[f.type]
              const target = f.deal_id
                ? { to: `/deals/${f.deal_id}`, name: f.deal_name }
                : { to: `/contacts/${f.contact_id}`, name: f.contact_name }
              const verb = f.type === 'call' ? 'Call' : f.type === 'email' ? 'Email' : 'Note'
              return (
                <li key={f.id} className={styles.task}>
                  <input
                    type="checkbox"
                    aria-label={`Mark done: ${f.description}`}
                    onChange={() => markDone(f)}
                    checked={false}
                  />
                  <div>
                    <div className={styles.taskText}>{f.description}</div>
                    <div className={styles.taskMeta}>
                      <Icon aria-hidden="true" />
                      <span>{verb} for</span>
                      <Link to={target.to}>{target.name}</Link>
                    </div>
                  </div>
                  <span className={`${styles.taskDate} ${f.group === 'overdue' ? styles.overdueDate : ''}`}>
                    {f.group === 'overdue' ? <Clock aria-hidden="true" /> : null}
                    {formatShortDate(f.follow_up_date)}
                    {f.group === 'overdue' ? ` · ${lateText(f.days_late)}` : ''}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

function RecentActivity({ items }: { items: Activity[] }) {
  const now = useMemo(() => new Date(), [items]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className={`panel ${styles.span5}`} aria-labelledby="recent-title">
      <div className="panel-head">
        <h2 id="recent-title">Recent activity</h2>
        <small>Last 15</small>
      </div>
      {items.length === 0 ? (
        <p className="muted">Nothing logged yet.</p>
      ) : (
        <ol className={styles.feed}>
          {items.map((a) => {
            const Icon = TYPE_ICONS[a.type]
            const target = a.deal_id
              ? { to: `/deals/${a.deal_id}`, name: a.deal_name }
              : { to: `/contacts/${a.contact_id}`, name: a.contact_name }
            return (
              <li key={a.id} className={styles.feedItem}>
                <span
                  className={`${styles.chip} ${a.type === 'stage_change' ? styles.stageChip : ''}`}
                  aria-hidden="true"
                >
                  <Icon />
                </span>
                <div>
                  <div className={styles.feedText}>{a.description}</div>
                  <div className={styles.feedMeta}>
                    <Link to={target.to}>{target.name}</Link> ·{' '}
                    <time dateTime={a.occurred_at}>{formatRelative(a.occurred_at, now)}</time>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
