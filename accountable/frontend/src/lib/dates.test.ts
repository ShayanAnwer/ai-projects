import {
  daysBehind,
  formatDate,
  formatRelative,
  formatShortDate,
  formatWhen,
  lateText,
  todayISO,
  toLocalInput,
} from './dates'

const now = new Date(2026, 11, 10, 15, 0) // 10 Dec 2026, 15:00 local

describe('dates', () => {
  it('formats plain dates', () => {
    expect(formatDate('2026-12-12')).toBe('12 Dec 2026')
    expect(formatShortDate('2026-12-02')).toBe('2 Dec')
    expect(formatDate(null)).toBe('')
  })

  it('formats times for timelines', () => {
    expect(formatWhen('2026-12-10T09:05:00', now)).toBe('Today, 09:05')
    expect(formatWhen('2026-12-09T14:30:00', now)).toBe('Yesterday, 14:30')
    expect(formatWhen('2026-12-04T15:20:00', now)).toBe('Fri, 15:20')
    expect(formatWhen('2026-11-01T08:00:00', now)).toBe('1 Nov 2026, 08:00')
  })

  it('formats relative times', () => {
    expect(formatRelative('2026-12-10T14:59:40', now)).toBe('Just now')
    expect(formatRelative('2026-12-10T14:55:00', now)).toBe('5 minutes ago')
    expect(formatRelative('2026-12-10T13:00:00', now)).toBe('2 hours ago')
    expect(formatRelative('2026-12-09T14:30:00', now)).toBe('Yesterday, 14:30')
  })

  it('says how late', () => {
    expect(daysBehind('2026-12-05', '2026-12-10')).toBe(5)
    expect(daysBehind('2026-12-10', '2026-12-10')).toBe(0)
    expect(daysBehind('2026-12-12', '2026-12-10')).toBe(0)
    expect(lateText(5)).toBe('5 days late')
    expect(lateText(1)).toBe('1 day late')
  })

  it('uses the local date around midnight', () => {
    expect(todayISO(new Date(2026, 11, 10, 23, 59))).toBe('2026-12-10')
    expect(todayISO(new Date(2026, 11, 11, 0, 1))).toBe('2026-12-11')
    expect(formatDate('2026-12-01')).toBe('1 Dec 2026') // not shifted to 30 Nov by UTC parsing
    expect(toLocalInput(new Date(2026, 11, 10, 0, 5))).toBe('2026-12-10T00:05')
  })
})

describe('date edge cases', () => {
  it('shows nothing for a missing or unreadable date', () => {
    for (const value of [null, undefined, '', 'not a date']) {
      expect(formatDate(value)).toBe('')
      expect(formatShortDate(value)).toBe('')
    }
  })

  it('uses the singular for one minute and one hour', () => {
    expect(formatRelative('2026-12-10T14:59:00', now)).toBe('1 minute ago')
    expect(formatRelative('2026-12-10T13:30:00', now)).toBe('1 hour ago')
    expect(formatRelative('2026-12-10T12:00:00', now)).toBe('3 hours ago')
  })

  it('treats a later time today as a timeline time', () => {
    expect(formatRelative('2026-12-10T16:00:00', now)).toBe('Today, 16:00')
  })
})
