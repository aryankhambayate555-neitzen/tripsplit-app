import type { ExpenseCategory, SplitType } from '@/lib/money/split'
import type { MemberRole, TravelMode } from '@/types/database'

export const TRAVEL_MODES: { value: TravelMode; label: string }[] = [
  { value: 'car', label: 'Car / Cab' },
  { value: 'train', label: 'Train' },
  { value: 'bus', label: 'Bus' },
  { value: 'flight', label: 'Flight' },
  { value: 'bike', label: 'Bike / Two-wheeler' },
  { value: 'walking', label: 'Walking' },
]

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  stay: 'Stay',
  food: 'Food',
  transport: 'Transport',
  activities: 'Activities',
  shopping: 'Shopping',
  other: 'Other',
}

export interface StopInput {
  name: string
  arrival_at: string | null
  departure_at: string | null
  stay_duration_minutes: number | null
  notes: string
  travel_mode_to_next: TravelMode | null
}

export interface SaveExpenseInput {
  expenseId: string | null
  title: string
  amountPaise: number
  category: ExpenseCategory
  expenseDate: string
  payerMemberId: string
  splitType: SplitType
  isFixedCost: boolean
  adminOverride: boolean
  notes: string
  splits: { member_id: string; amount_paise: number }[]
}

export interface TripActions {
  insertStopAt: (position: number, input: StopInput) => Promise<void>
  updateStop: (stopId: string, input: Partial<StopInput>) => Promise<void>
  deleteStop: (stopId: string) => Promise<void>
  reorderStops: (orderedStopIds: string[]) => Promise<void>
  updateTravelMode: (stopId: string, mode: TravelMode) => Promise<void>
  saveExpense: (input: SaveExpenseInput) => Promise<void>
  deleteExpense: (expenseId: string) => Promise<void>
  updateMemberRole: (memberId: string, role: MemberRole) => Promise<void>
  markMemberLeft: (memberId: string, leftAt: string | null) => Promise<void>
  updateMemberJoinedAt: (memberId: string, joinedAt: string) => Promise<void>
  addCompanionMember: (displayName: string, joinedAt: string) => Promise<void>
  closeTrip: () => Promise<void>
  reopenTrip: () => Promise<void>
}
