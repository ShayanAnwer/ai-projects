/** Stage labels, colours and usual probabilities (spec concern 3). Mirrors backend/accountable/stages.py. */

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type StatusKey = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email' | 'stage_change'

export interface Stage {
  key: StageKey
  label: string
  probability: number
  open: boolean
  /** Fill colour for blocks, dots, bars and chart marks. */
  color: string
  /** Text on top of a full `color` fill. */
  onColor: string
  /** Light column background on the board. */
  tint: string
  /** Background for white or ink text in solid blocks (meets 4.5:1). */
  solid: string
  /** Badge: fill at about 20% with this text colour. */
  badgeBg: string
  badgeText: string
}

export const STAGES: Stage[] = [
  {
    key: 'new',
    label: 'New',
    probability: 10,
    open: true,
    color: '#CDD8DB',
    solid: '#CDD8DB',
    onColor: '#073B4C',
    tint: 'rgb(205 216 219 / 55%)',
    badgeBg: 'rgb(205 216 219 / 70%)',
    badgeText: '#073B4C',
  },
  {
    key: 'qualified',
    label: 'Qualified',
    probability: 25,
    open: true,
    color: '#118AB2',
    solid: '#0B6A8A',
    onColor: '#FFFFFF',
    tint: 'rgb(17 138 178 / 12%)',
    badgeBg: 'rgb(17 138 178 / 16%)',
    badgeText: '#0B6A8A',
  },
  {
    key: 'proposal',
    label: 'Proposal',
    probability: 50,
    open: true,
    color: '#FFC145',
    solid: '#FFC145',
    onColor: '#073B4C',
    tint: 'rgb(255 193 69 / 20%)',
    badgeBg: 'rgb(255 193 69 / 30%)',
    badgeText: '#073B4C',
  },
  {
    key: 'negotiation',
    label: 'Negotiation',
    probability: 75,
    open: true,
    color: '#F78C6B',
    solid: '#F78C6B',
    onColor: '#073B4C',
    tint: 'rgb(247 140 107 / 18%)',
    badgeBg: 'rgb(247 140 107 / 26%)',
    badgeText: '#073B4C',
  },
  {
    key: 'won',
    label: 'Won',
    probability: 100,
    open: false,
    color: '#06D6A0',
    solid: '#06D6A0',
    onColor: '#073B4C',
    tint: 'rgb(6 214 160 / 15%)',
    badgeBg: 'rgb(6 214 160 / 20%)',
    badgeText: '#04785A',
  },
  {
    key: 'lost',
    label: 'Lost',
    probability: 0,
    open: false,
    color: '#7D9AA4',
    solid: '#7D9AA4',
    onColor: '#073B4C',
    tint: 'rgb(125 154 164 / 18%)',
    badgeBg: 'rgb(125 154 164 / 20%)',
    badgeText: '#073B4C',
  },
]

export const STAGE_KEYS = STAGES.map((s) => s.key)
export const OPEN_STAGES = STAGES.filter((s) => s.open).map((s) => s.key)
export const FUNNEL_STAGES: StageKey[] = [...OPEN_STAGES, 'won']

const byKey = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<StageKey, Stage>

export function stage(key: StageKey): Stage {
  return byKey[key]
}

export function stageLabel(key: StageKey): string {
  return byKey[key].label
}

export function usualProbability(key: StageKey): number {
  return byKey[key].probability
}

export const STATUSES: { key: StatusKey; label: string; badgeBg: string; badgeText: string }[] = [
  { key: 'lead', label: 'Lead', badgeBg: 'rgb(205 216 219 / 70%)', badgeText: '#073B4C' },
  { key: 'qualified', label: 'Qualified', badgeBg: 'rgb(17 138 178 / 16%)', badgeText: '#0B6A8A' },
  { key: 'customer', label: 'Customer', badgeBg: 'rgb(6 214 160 / 20%)', badgeText: '#04785A' },
]

export function statusLabel(key: StatusKey): string {
  return STATUSES.find((s) => s.key === key)?.label ?? key
}

export const ACTIVITY_TYPES: { key: ActivityType; label: string }[] = [
  { key: 'note', label: 'Note' },
  { key: 'call', label: 'Call' },
  { key: 'email', label: 'Email' },
  { key: 'stage_change', label: 'Stage change' },
]
export const USER_ACTIVITY_TYPES = ACTIVITY_TYPES.filter((t) => t.key !== 'stage_change')

export function activityLabel(key: ActivityType): string {
  return ACTIVITY_TYPES.find((t) => t.key === key)?.label ?? key
}
