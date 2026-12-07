import type { ExpenseCategory, SplitType } from '@/lib/money/split'

export type TripStatus = 'active' | 'closed'
export type MemberRole = 'admin' | 'member'
export type TravelMode =
  | 'car'
  | 'bus'
  | 'train'
  | 'flight'
  | 'bike'
  | 'walking'

export interface Trip {
  id: string
  name: string
  origin: string
  destination: string
  start_date: string
  end_date: string
  base_currency: string
  join_code: string
  status: TripStatus
  created_by: string
  closed_at: string | null
  created_at: string
  updated_at: string
}

export interface TripMember {
  id: string
  trip_id: string
  user_id: string | null
  display_name: string
  role: MemberRole
  joined_at: string
  left_at: string | null
  created_at: string
}

export interface TripStop {
  id: string
  trip_id: string
  name: string
  stop_order: number
  arrival_at: string | null
  departure_at: string | null
  stay_duration_minutes: number | null
  notes: string
  travel_mode_to_next: TravelMode | null
  created_at: string
  updated_at: string
}

export interface ExpenseSplitRow {
  id: string
  expense_id: string
  member_id: string
  amount_paise: number
}

export interface ExpenseRow {
  id: string
  trip_id: string
  title: string
  amount_paise: number
  category: ExpenseCategory
  expense_date: string
  payer_member_id: string
  split_type: SplitType
  is_fixed_cost: boolean
  admin_override: boolean
  version?: number
  notes: string
  created_by: string | null
  created_at: string
  updated_at: string
  expense_splits?: ExpenseSplitRow[]
}

export interface TripBundle {
  trip: Trip
  members: TripMember[]
  stops: TripStop[]
  expenses: ExpenseRow[]
}
