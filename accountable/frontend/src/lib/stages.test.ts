import { execFileSync } from 'node:child_process'
import path from 'node:path'
import {
  FUNNEL_STAGES,
  OPEN_STAGES,
  STAGES,
  STATUSES,
  type StatusKey,
  USER_ACTIVITY_TYPES,
  activityLabel,
  type ActivityType,
  stage,
  stageLabel,
  statusLabel,
  usualProbability,
} from './stages'

const repoRoot = path.resolve(__dirname, '../../..')

/** The backend's own stage list, read from backend/accountable/stages.py (what /api/meta serves). */
function backendStages() {
  const out = execFileSync(
    'uv',
    [
      'run',
      '--quiet',
      'python',
      '-c',
      'import json; from accountable import stages as s; print(json.dumps({"stages": s.STAGES, "statuses": s.STATUSES, "user": s.USER_ACTIVITY_TYPES}))',
    ],
    { cwd: repoRoot, encoding: 'utf-8' },
  )
  return JSON.parse(out)
}

describe('stages', () => {
  it('has labels, order and usual probabilities', () => {
    expect(STAGES.map((s) => s.label)).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
    expect(STAGES.map((s) => s.probability)).toEqual([10, 25, 50, 75, 100, 0])
    expect(OPEN_STAGES).toEqual(['new', 'qualified', 'proposal', 'negotiation'])
    expect(FUNNEL_STAGES).toEqual(['new', 'qualified', 'proposal', 'negotiation', 'won'])
    expect(stageLabel('negotiation')).toBe('Negotiation')
    expect(usualProbability('qualified')).toBe(25)
  })

  it("takes each stage's colours from its tokens, so they follow the mode", () => {
    for (const s of STAGES) {
      expect(s.color).toBe(`var(--stage-${s.key})`)
      expect(s.tint).toBe(`var(--stage-${s.key}-tint)`)
      expect(s.badgeBg).toBe(`var(--stage-${s.key}-badge)`)
      expect(s.badgeText).toBe(`var(--stage-${s.key}-badge-text)`)
    }
    expect(stage('qualified').solid).toBe('var(--cerulean-dark)')
    expect(stage('qualified').onColor).toBe('var(--on-fill)')
    expect(stage('proposal').onColor).toBe('var(--on-bright)')
  })

  it("matches the backend's /api/meta", { timeout: 60_000 }, () => {
    const backend = backendStages()
    expect(STAGES.map(({ key, label, probability, open }) => ({ key, label, probability, open }))).toEqual(
      backend.stages,
    )
    expect(STATUSES.map(({ key, label }) => ({ key, label }))).toEqual(backend.statuses)
    expect(USER_ACTIVITY_TYPES.map((t) => t.key)).toEqual(backend.user)
  })
})

describe('labels', () => {
  it('looks up a stage, a status and an activity type', () => {
    expect(stage('won')).toMatchObject({ label: 'Won', open: false, probability: 100 })
    expect(statusLabel('customer')).toBe('Customer')
    expect(activityLabel('stage_change')).toBe('Stage change')
    expect(USER_ACTIVITY_TYPES.map((t) => t.label)).toEqual(['Note', 'Call', 'Email'])
  })

  it('shows an unknown key as it is', () => {
    expect(statusLabel('partner' as StatusKey)).toBe('partner')
    expect(activityLabel('meeting' as ActivityType)).toBe('meeting')
  })
})
