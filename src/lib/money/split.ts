export const EXPENSE_CATEGORIES = [
  'stay',
  'food',
  'transport',
  'activities',
  'shopping',
  'other',
] as const

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
export type SplitType = 'equal' | 'exact'

export interface MemberEligibilityInput {
  id: string
  joinedAt: string
  leftAt: string | null
}

/**
 * Extracts a YYYY-MM-DD calendar date in UTC/local-safe ISO prefix form.
 * Expects either YYYY-MM-DD or an ISO timestamp string.
 */
export function toDateOnly(value: string): string {
  const trimmed = value.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed
  }
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date value: ${value}`)
  }
  // Use local calendar date when given an ISO string so user's local day matches UI date inputs
  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const day = String(parsed.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Checks whether a member is eligible by default for an expense on `expenseDate`.
 *
 * Rules:
 * - Late joiners (`joinDay > expenseDay`) are NOT charged by default.
 * - Early leavers (`expenseDay > leftDay`) are NOT charged by default.
 * - If a member left on the same calendar day (`expenseDay === leftDay`) and the expense
 *   timestamp (`referenceTimestamp`) is strictly after `leftAt`, they are also excluded by default.
 */
export function isMemberEligibleByDefault(
  member: MemberEligibilityInput,
  expenseDate: string,
  referenceTimestamp?: string
): boolean {
  const expenseDay = toDateOnly(expenseDate)
  const joinDay = toDateOnly(member.joinedAt)

  if (expenseDay < joinDay) {
    return false
  }

  if (member.leftAt) {
    const leftDay = toDateOnly(member.leftAt)
    if (expenseDay > leftDay) {
      return false
    }
    if (expenseDay === leftDay && referenceTimestamp) {
      const refMs = Date.parse(referenceTimestamp)
      const leftMs = Date.parse(member.leftAt)
      if (!Number.isNaN(refMs) && !Number.isNaN(leftMs) && refMs > leftMs) {
        return false
      }
    }
  }

  return true
}

/**
 * Returns IDs of all members eligible by default for the given expense date.
 */
export function getEligibleMemberIds(
  members: MemberEligibilityInput[],
  expenseDate: string,
  referenceTimestamp?: string
): string[] {
  return members
    .filter((m) => isMemberEligibleByDefault(m, expenseDate, referenceTimestamp))
    .map((m) => m.id)
}

/**
 * Deterministically splits `totalPaise` equally among `memberIds`.
 * Any remainder paise (totalPaise % n) is distributed +1 paisa each in sorted memberId order
 * so the split sum always equals `totalPaise` exactly.
 */
export function computeEqualSplit(
  totalPaise: number,
  memberIds: string[]
): Record<string, number> {
  if (!Number.isInteger(totalPaise) || totalPaise < 0) {
    throw new Error('totalPaise must be a non-negative integer.')
  }

  const uniqueIds = Array.from(new Set(memberIds)).sort()
  if (uniqueIds.length === 0) {
    throw new Error('Select at least one person to split the expense.')
  }

  const count = uniqueIds.length
  const baseShare = Math.floor(totalPaise / count)
  const remainder = totalPaise % count

  const result: Record<string, number> = {}
  uniqueIds.forEach((id, index) => {
    result[id] = baseShare + (index < remainder ? 1 : 0)
  })

  return result
}

export interface ExactSplitValidation {
  ok: boolean
  sumPaise: number
  diffPaise: number
  error?: string
}

/**
 * Validates that an exact split uses non-negative integer paise and sums to `totalPaise`.
 */
export function validateExactSplit(
  totalPaise: number,
  sharesByMemberId: Record<string, number>
): ExactSplitValidation {
  if (!Number.isInteger(totalPaise) || totalPaise <= 0) {
    return {
      ok: false,
      sumPaise: 0,
      diffPaise: totalPaise,
      error: 'Expense amount must be greater than zero.',
    }
  }

  const entries = Object.entries(sharesByMemberId)
  if (entries.length === 0) {
    return {
      ok: false,
      sumPaise: 0,
      diffPaise: totalPaise,
      error: 'Select at least one person for the split.',
    }
  }

  let sumPaise = 0
  for (const [, share] of entries) {
    if (!Number.isInteger(share) || share < 0) {
      return {
        ok: false,
        sumPaise: 0,
        diffPaise: totalPaise,
        error: 'Each person share must be a non-negative integer in paise.',
      }
    }
    sumPaise += share
  }

  const diffPaise = totalPaise - sumPaise
  if (diffPaise !== 0) {
    return {
      ok: false,
      sumPaise,
      diffPaise,
      error:
        diffPaise > 0
          ? 'Exact splits are less than the total expense.'
          : 'Exact splits exceed the total expense.',
    }
  }

  return { ok: true, sumPaise, diffPaise: 0 }
}
