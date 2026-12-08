/** Deal rules the browser needs, matching the backend (late is worked out there too). */
import { type StageKey, stage } from './stages'

export function isOpen(key: StageKey): boolean {
  return stage(key).open
}

/** Open, and its expected close date is before today. Due today is not late; Won and Lost are never late. */
export function isLate(deal: { stage: StageKey; close_date: string | null }, today: string): boolean {
  return isOpen(deal.stage) && deal.close_date !== null && deal.close_date < today
}

/** Value × probability, rounded to the cent. */
export function expected(valueCents: number, probability: number): number {
  return Math.round((valueCents * probability) / 100)
}

/** "Ada Lovelace" → "AL". */
export function initials(name: string | null | undefined): string {
  if (!name) return ''
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}
