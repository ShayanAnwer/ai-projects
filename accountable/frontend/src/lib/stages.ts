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
  /** Column background on the board. */
  tint: string
  /** Background for white or ink text in solid blocks (meets 4.5:1). */
  solid: string
  /** Badge: fill at about 20% with this text colour. */
  badgeBg: string
  badgeText: string
}

/** A stage's colours, as references to its tokens in styles/tokens.css, so they follow the mode. */
function stageColours(key: StageKey): Pick<Stage, 'color' | 'tint' | 'badgeBg' | 'badgeText'> {
  return {
    color: `var(--stage-${key})`,
    tint: `var(--stage-${key}-tint)`,
    badgeBg: `var(--stage-${key}-badge)`,
    badgeText: `var(--stage-${key}-badge-text)`,
  }
}

export const STAGES: Stage[] = [
  {
    key: 'new',
    label: 'New',
    probability: 10,
    open: true,
    ...stageColours('new'),
    solid: 'var(--stage-new)',
    onColor: 'var(--on-bright)',
  },
  {
    key: 'qualified',
    label: 'Qualified',
    probability: 25,
    open: true,
    ...stageColours('qualified'),
    solid: 'var(--cerulean-dark)',
    onColor: 'var(--on-fill)',
  },
  {
    key: 'proposal',
    label: 'Proposal',
    probability: 50,
    open: true,
    ...stageColours('proposal'),
    solid: 'var(--stage-proposal)',
    onColor: 'var(--on-bright)',
  },
  {
    key: 'negotiation',
    label: 'Negotiation',
    probability: 75,
    open: true,
    ...stageColours('negotiation'),
    solid: 'var(--stage-negotiation)',
    onColor: 'var(--on-bright)',
  },
  {
    key: 'won',
    label: 'Won',
    probability: 100,
    open: false,
    ...stageColours('won'),
    solid: 'var(--stage-won)',
    onColor: 'var(--on-bright)',
  },
  {
    key: 'lost',
    label: 'Lost',
    probability: 0,
    open: false,
    ...stageColours('lost'),
    solid: 'var(--stage-lost)',
    onColor: 'var(--on-bright)',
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

/** Contact statuses share the badge colours of the stage they match. */
function badgeOf(key: StageKey): { badgeBg: string; badgeText: string } {
  const { badgeBg, badgeText } = stageColours(key)
  return { badgeBg, badgeText }
}

export const STATUSES: { key: StatusKey; label: string; badgeBg: string; badgeText: string }[] = [
  { key: 'lead', label: 'Lead', ...badgeOf('new') },
  { key: 'qualified', label: 'Qualified', ...badgeOf('qualified') },
  { key: 'customer', label: 'Customer', ...badgeOf('won') },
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
