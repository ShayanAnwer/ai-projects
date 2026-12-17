import { useQueryClient } from '@tanstack/react-query'
import { Building2, Check, Handshake, Kanban, LayoutDashboard, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { SERVER_DOWN } from '../../api/client'
import { useHealth, useMeta } from '../../api/hooks'
import { formatShortDate } from '../../lib/dates'
import { ThemeToggle } from './ThemeToggle'
import styles from './Shell.module.css'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/organizations', label: 'Organizations', icon: Building2, count: 'organizations' as const },
  { to: '/contacts', label: 'Contacts', icon: Users, count: 'contacts' as const },
  { to: '/deals', label: 'Deals', icon: Handshake, count: 'deals' as const },
  { to: '/pipeline', label: 'Pipeline', icon: Kanban },
]

export function Shell() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className={styles.layout}>
        <Sidebar />
        <main id="main" className={styles.main} tabIndex={-1}>
          <ServerBanner />
          <Outlet />
        </main>
      </div>
    </>
  )
}

function Sidebar() {
  const meta = useMeta()
  const counts = meta.data?.counts
  return (
    <nav className={styles.side} aria-label="Main">
      <Link to="/" className={styles.brand} aria-label="Accountable, go to the dashboard">
        <span className={styles.mark} aria-hidden="true">
          <Check size={15} strokeWidth={3} />
        </span>
        Accountable
      </Link>
      {NAV.map(({ to, label, icon: Icon, end, count }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `${styles.nav} ${isActive ? styles.active : ''}`}
        >
          <Icon aria-hidden="true" />
          {label}
          {count && counts ? (
            <span className={styles.count}>
              <span className="visually-hidden">, </span>
              {counts[count]}
            </span>
          ) : null}
        </NavLink>
      ))}
      <div className={styles.foot}>
        <ThemeToggle />
        <OverdueNote />
      </div>
    </nav>
  )
}

export function overdueText(count: number, oldest: string | null): { title: string; detail: string } {
  return {
    title: count === 1 ? '1 follow-up overdue' : `${count} follow-ups overdue`,
    detail: oldest ? `The oldest is from ${formatShortDate(oldest)}.` : '',
  }
}

function OverdueNote() {
  const meta = useMeta()
  const overdue = meta.data?.overdue
  if (!overdue || overdue.count === 0) return null
  const { title, detail } = overdueText(overdue.count, overdue.oldest_date)
  return (
    <Link to="/?followups=overdue#follow-ups" className={styles.note}>
      <b>{title}</b>
      {detail}
    </Link>
  )
}

function ServerBanner() {
  const health = useHealth()
  const client = useQueryClient()
  if (!health.isError) return null
  return (
    <div className={`error-box ${styles.banner}`} role="alert">
      <span>{SERVER_DOWN}</span>
      <button type="button" className="btn small" onClick={() => client.refetchQueries({ type: 'active' })}>
        Retry
      </button>
    </div>
  )
}

export function PageHeader({ eyebrow, title, actions }: { eyebrow?: ReactNode; title: string; actions?: ReactNode }) {
  return (
    <header className={styles.head}>
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1>{title}</h1>
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  )
}
