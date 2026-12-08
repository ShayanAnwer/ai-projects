/** Dates are plain local dates ("2026-12-12"); times are local ("2026-12-10T14:30:00"). */
import { differenceInCalendarDays, differenceInMinutes, format, isValid, parseISO } from 'date-fns'

export function parseLocal(value: string): Date {
  return parseISO(value)
}

/** The local date as YYYY-MM-DD. */
export function toISODate(d: Date): string {
  return format(d, 'yyyy-MM-dd')
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now)
}

/** For a datetime-local input: "2026-12-10T14:30". */
export function toLocalInput(d: Date): string {
  return format(d, "yyyy-MM-dd'T'HH:mm")
}

/** "12 Dec 2026". */
export function formatDate(value: string | null | undefined): string {
  if (!value) return ''
  const d = parseLocal(value)
  return isValid(d) ? format(d, 'd MMM yyyy') : ''
}

/** "12 Dec". */
export function formatShortDate(value: string | null | undefined): string {
  if (!value) return ''
  const d = parseLocal(value)
  return isValid(d) ? format(d, 'd MMM') : ''
}

/** For timelines: "Today, 14:30", "Yesterday, 14:30", "Fri, 15:20" this week, else "1 Dec 2026, 09:10". */
export function formatWhen(value: string, now: Date = new Date()): string {
  const d = parseLocal(value)
  const days = differenceInCalendarDays(now, d)
  const time = format(d, 'HH:mm')
  if (days === 0) return `Today, ${time}`
  if (days === 1) return `Yesterday, ${time}`
  if (days > 1 && days < 7) return `${format(d, 'EEE')}, ${time}`
  return `${format(d, 'd MMM yyyy')}, ${time}`
}

/** For recent activity: "Just now", "5 minutes ago", "2 hours ago", then as formatWhen. */
export function formatRelative(value: string, now: Date = new Date()): string {
  const d = parseLocal(value)
  const minutes = differenceInMinutes(now, d)
  if (differenceInCalendarDays(now, d) === 0 && minutes >= 0) {
    if (minutes < 1) return 'Just now'
    if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`
    const hours = Math.floor(minutes / 60)
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  }
  return formatWhen(value, now)
}

/** Whole days a date is behind today (0 if not behind). */
export function daysBehind(value: string, today: string): number {
  return Math.max(0, differenceInCalendarDays(parseLocal(today), parseLocal(value)))
}

/** "1 day late", "5 days late". */
export function lateText(days: number): string {
  return days === 1 ? '1 day late' : `${days} days late`
}
