import { Clock } from 'lucide-react'
import { type StageKey, type StatusKey, STATUSES, stage } from '../../lib/stages'

export function StageBadge({ value }: { value: StageKey }) {
  const s = stage(value)
  return (
    <span className="badge" style={{ background: s.badgeBg, color: s.badgeText }}>
      <span
        aria-hidden="true"
        style={{ width: 8, height: 8, borderRadius: 4, background: s.color, display: 'inline-block' }}
      />
      {s.label}
    </span>
  )
}

export function StatusBadge({ value }: { value: StatusKey }) {
  const s = STATUSES.find((x) => x.key === value) ?? STATUSES[0]
  return (
    <span className="badge" style={{ background: s.badgeBg, color: s.badgeText }}>
      {s.label}
    </span>
  )
}

export function LateBadge() {
  return (
    <span className="badge late">
      <Clock aria-hidden="true" />
      Late
    </span>
  )
}
