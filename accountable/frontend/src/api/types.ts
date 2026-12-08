import type { ActivityType, StageKey, StatusKey } from '../lib/stages'

export interface Organization {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count: number
  deal_count: number
  open_deal_count: number
  open_pipeline_cents: number
  created_at: string
  updated_at: string
}

export interface Contact {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  organization_name: string | null
  status: StatusKey
  deal_count: number
  created_at: string
  updated_at: string
}

export interface Deal {
  id: number
  name: string
  organization_id: number | null
  organization_name: string | null
  contact_id: number | null
  contact_name: string | null
  stage: StageKey
  value_cents: number
  probability: number
  expected_cents: number
  close_date: string | null
  position: number
  open: boolean
  late: boolean
  created_at: string
  updated_at: string
}

export interface Activity {
  id: number
  type: ActivityType
  description: string
  occurred_at: string
  follow_up_date: string | null
  done: boolean
  from_stage: StageKey | null
  to_stage: StageKey | null
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
  deal_contact_id: number | null
  deal_contact_name: string | null
  created_at: string
  updated_at: string
}

export type FollowUpGroup = 'overdue' | 'today' | 'next_7_days' | 'later'

export interface FollowUp extends Activity {
  group: FollowUpGroup
  days_late: number
}

export interface MonthFigures {
  month: string
  label: string
  year: number
  won_cents: number
  won_count: number
  lost_count: number
}

export interface StageFigures {
  stage: StageKey
  label: string
  count: number
  value_cents: number
  expected_cents: number
  probability: number
}

export interface FunnelStep {
  stage: StageKey
  label: string
  value_cents: number
  count: number
  conversion_pct: number | null
}

export interface Dashboard {
  today: string
  months: MonthFigures[]
  this_month: { month: string; won_cents: number; won_count: number; lost_count: number }
  last_month: { month: string; label: string; won_cents: number; won_count: number; lost_count: number }
  revenue_change_pct: number | null
  won_count_change: number
  open_pipeline: {
    count: number
    value_cents: number
    expected_cents: number
    expected_last_month_cents: number
    expected_change_pct: number | null
  }
  by_stage: StageFigures[]
  late: { count: number; value_cents: number }
  funnel: FunnelStep[]
  follow_ups: Record<FollowUpGroup, FollowUp[]>
  recent_activity: Activity[]
}

export interface Meta {
  today: string
  stages: { key: StageKey; label: string; probability: number; open: boolean }[]
  statuses: { key: StatusKey; label: string }[]
  activity_types: { key: ActivityType; label: string; user: boolean }[]
  industries: string[]
  counts: { organizations: number; contacts: number; deals: number }
  overdue: { count: number; oldest_date: string | null }
}

export type RecordKind = 'organizations' | 'contacts' | 'deals'

export interface DeleteImpact {
  contacts?: number
  deals?: number
  activities?: number
}

export interface OrganizationInput {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
}

export interface ContactInput {
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  status: StatusKey
}

export interface DealInput {
  name: string
  organization_id: number | null
  contact_id: number | null
  stage: StageKey
  value_cents: number
  probability: number | null
  close_date: string | null
  position?: number | null
}

export interface ActivityInput {
  type: Exclude<ActivityType, 'stage_change'>
  contact_id?: number | null
  deal_id?: number | null
  description: string
  occurred_at: string | null
  follow_up_date: string | null
  done?: boolean | null
}
