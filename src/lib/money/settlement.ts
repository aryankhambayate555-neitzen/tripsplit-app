import { EXPENSE_CATEGORIES, type ExpenseCategory } from './split'

export interface SettlementMember {
  id: string
  displayName: string
}

export interface SettlementExpenseSplit {
  memberId: string
  amountPaise: number
}

export interface SettlementExpense {
  id: string
  amountPaise: number
  category: ExpenseCategory
  expenseDate: string
  payerMemberId: string
  splits: SettlementExpenseSplit[]
}

export interface MemberBalance {
  memberId: string
  displayName: string
  paidPaise: number
  consumedPaise: number
  /** Positive = owed money back (creditor). Negative = owes money (debtor). */
  netPaise: number
}

export interface SettlementTransfer {
  fromMemberId: string
  fromName: string
  toMemberId: string
  toName: string
  amountPaise: number
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory
  amountPaise: number
  percentage: number
}

export interface DailySpendItem {
  date: string
  amountPaise: number
}

export interface TripAnalytics {
  totalSpendPaise: number
  averagePerPersonPaise: number
  balances: MemberBalance[]
  settlements: SettlementTransfer[]
  categoryBreakdown: CategoryBreakdownItem[]
  dailySpend: DailySpendItem[]
}

/**
 * Computes paid, consumed, and net balance (in integer paise) for every member.
 * If a payer is also in the split, their own share is subtracted automatically
 * via `paidPaise - consumedPaise`.
 */
export function computeBalances(
  members: SettlementMember[],
  expenses: SettlementExpense[]
): MemberBalance[] {
  const map = new Map<string, MemberBalance>()

  for (const member of members) {
    map.set(member.id, {
      memberId: member.id,
      displayName: member.displayName,
      paidPaise: 0,
      consumedPaise: 0,
      netPaise: 0,
    })
  }

  for (const expense of expenses) {
    const payer = map.get(expense.payerMemberId)
    if (payer) {
      payer.paidPaise += expense.amountPaise
    }
    for (const split of expense.splits) {
      const participant = map.get(split.memberId)
      if (participant) {
        participant.consumedPaise += split.amountPaise
      }
    }
  }

  for (const entry of map.values()) {
    entry.netPaise = entry.paidPaise - entry.consumedPaise
  }

  return Array.from(map.values())
}

/**
 * Simplifies debts deterministically into a minimized list of transfers.
 * Handles circular debts (A -> B -> C -> A) and exact offset pairs before greedy matching.
 */
export function computeMinimizedSettlements(
  balances: MemberBalance[]
): SettlementTransfer[] {
  const creditors = balances
    .filter((b) => b.netPaise > 0)
    .map((b) => ({
      memberId: b.memberId,
      name: b.displayName,
      amount: b.netPaise,
    }))

  const debtors = balances
    .filter((b) => b.netPaise < 0)
    .map((b) => ({
      memberId: b.memberId,
      name: b.displayName,
      amount: Math.abs(b.netPaise),
    }))

  const sortPool = <T extends { amount: number; memberId: string }>(list: T[]) => {
    list.sort((a, b) => {
      if (b.amount !== a.amount) return b.amount - a.amount
      return a.memberId.localeCompare(b.memberId)
    })
  }

  const transfers: SettlementTransfer[] = []

  // First pass: cancel exact matching pairs (reduces transaction count on symmetric splits)
  sortPool(creditors)
  sortPool(debtors)

  for (let i = 0; i < debtors.length; i++) {
    const debtor = debtors[i]
    if (debtor.amount === 0) continue
    const exactCreditor = creditors.find((c) => c.amount === debtor.amount)
    if (exactCreditor) {
      transfers.push({
        fromMemberId: debtor.memberId,
        fromName: debtor.name,
        toMemberId: exactCreditor.memberId,
        toName: exactCreditor.name,
        amountPaise: debtor.amount,
      })
      debtor.amount = 0
      exactCreditor.amount = 0
    }
  }

  // Second pass: deterministic greedy matching of largest debtor with largest creditor
  while (true) {
    const activeCreditors = creditors.filter((c) => c.amount > 0)
    const activeDebtors = debtors.filter((d) => d.amount > 0)
    if (activeCreditors.length === 0 || activeDebtors.length === 0) break

    sortPool(activeCreditors)
    sortPool(activeDebtors)

    const creditor = activeCreditors[0]
    const debtor = activeDebtors[0]
    const transferAmount = Math.min(creditor.amount, debtor.amount)

    transfers.push({
      fromMemberId: debtor.memberId,
      fromName: debtor.name,
      toMemberId: creditor.memberId,
      toName: creditor.name,
      amountPaise: transferAmount,
    })

    creditor.amount -= transferAmount
    debtor.amount -= transferAmount
  }

  return transfers
}

/**
 * Generates all end-of-trip analytics: totals, charts data, balances, and settlements.
 */
export function computeTripAnalytics(
  members: SettlementMember[],
  expenses: SettlementExpense[]
): TripAnalytics {
  const balances = computeBalances(members, expenses)
  const settlements = computeMinimizedSettlements(balances)
  const totalSpendPaise = expenses.reduce((sum, e) => sum + e.amountPaise, 0)
  const averagePerPersonPaise =
    members.length > 0 ? Math.round(totalSpendPaise / members.length) : 0

  const categoryTotals = new Map<ExpenseCategory, number>()
  for (const cat of EXPENSE_CATEGORIES) {
    categoryTotals.set(cat, 0)
  }

  const dailyTotals = new Map<string, number>()

  for (const expense of expenses) {
    categoryTotals.set(
      expense.category,
      (categoryTotals.get(expense.category) ?? 0) + expense.amountPaise
    )
    const day = expense.expenseDate.slice(0, 10)
    dailyTotals.set(day, (dailyTotals.get(day) ?? 0) + expense.amountPaise)
  }

  const categoryBreakdown: CategoryBreakdownItem[] = EXPENSE_CATEGORIES.map(
    (category) => {
      const amountPaise = categoryTotals.get(category) ?? 0
      const percentage =
        totalSpendPaise > 0
          ? Math.round((amountPaise / totalSpendPaise) * 1000) / 10
          : 0
      return { category, amountPaise, percentage }
    }
  ).filter((item) => item.amountPaise > 0)

  const dailySpend: DailySpendItem[] = Array.from(dailyTotals.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amountPaise]) => ({ date, amountPaise }))

  return {
    totalSpendPaise,
    averagePerPersonPaise,
    balances,
    settlements,
    categoryBreakdown,
    dailySpend,
  }
}
