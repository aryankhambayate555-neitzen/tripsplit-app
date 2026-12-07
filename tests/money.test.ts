import { describe, expect, it } from 'vitest'
import { formatPaise, paiseToMajorInput, parseMajorToPaise } from '@/lib/money/format'
import {
  computeEqualSplit,
  getEligibleMemberIds,
  validateExactSplit,
} from '@/lib/money/split'
import {
  computeBalances,
  computeMinimizedSettlements,
  computeTripAnalytics,
  type SettlementExpense,
  type SettlementMember,
} from '@/lib/money/settlement'

describe('money formatting & parsing', () => {
  it('parses major currency inputs to exact integer paise', () => {
    expect(parseMajorToPaise('2400')).toBe(240000)
    expect(parseMajorToPaise('100.50')).toBe(10050)
    expect(parseMajorToPaise('₹1,200.05')).toBe(120005)
    expect(parseMajorToPaise(99.9)).toBe(9990)
  })

  it('rejects invalid or negative inputs', () => {
    expect(() => parseMajorToPaise('-50')).toThrow()
    expect(() => parseMajorToPaise('10.123')).toThrow()
    expect(() => parseMajorToPaise('abc')).toThrow()
  })

  it('formats paise cleanly for INR and other currencies', () => {
    expect(formatPaise(900000, 'INR')).toBe('₹9,000')
    expect(formatPaise(10050, 'INR')).toBe('₹100.50')
    expect(formatPaise(-5025, 'INR')).toBe('-₹50.25')
    expect(formatPaise(5000, 'INR', { showSign: true })).toBe('+₹50')
    expect(formatPaise(1250, 'USD')).toBe('$12.50')
    expect(paiseToMajorInput(10050)).toBe('100.50')
    expect(paiseToMajorInput(900000)).toBe('9000')
  })
})

describe('splitting & rounding edge cases', () => {
  it('handles amounts that do not divide evenly without losing a paisa', () => {
    // ₹100 (10000 paise) split 3 ways -> 3334, 3333, 3333
    const split = computeEqualSplit(10000, ['u3', 'u1', 'u2'])
    expect(split).toEqual({
      u1: 3334,
      u2: 3333,
      u3: 3333,
    })
    const sum = Object.values(split).reduce((a, b) => a + b, 0)
    expect(sum).toBe(10000)
  })

  it('validates exact splits must match total paise exactly', () => {
    expect(validateExactSplit(10000, { a: 6000, b: 4000 }).ok).toBe(true)
    const short = validateExactSplit(10000, { a: 6000, b: 3900 })
    expect(short.ok).toBe(false)
    expect(short.diffPaise).toBe(100)
  })
})

describe('late joiners & early leavers', () => {
  const members = [
    { id: 'aman', joinedAt: '2026-12-01T09:00:00Z', leftAt: null },
    { id: 'riya', joinedAt: '2026-12-01T09:00:00Z', leftAt: '2026-12-03T12:00:00Z' },
    { id: 'neha', joinedAt: '2026-12-04T10:00:00Z', leftAt: null },
  ]

  it('excludes late joiners from earlier expenses', () => {
    expect(getEligibleMemberIds(members, '2026-12-02')).toEqual(['aman', 'riya'])
  })

  it('includes late joiners on or after their join date', () => {
    expect(getEligibleMemberIds(members, '2026-12-04')).toEqual(['aman', 'neha'])
  })

  it('excludes early leavers for later expenses and same-day expenses created after exit', () => {
    expect(getEligibleMemberIds(members, '2026-12-04')).not.toContain('riya')
    expect(
      getEligibleMemberIds(members, '2026-12-03', '2026-12-03T14:00:00Z')
    ).not.toContain('riya')
    expect(
      getEligibleMemberIds(members, '2026-12-03', '2026-12-03T10:00:00Z')
    ).toContain('riya')
  })
})

describe('balances & minimized settlement algorithm', () => {
  const members: SettlementMember[] = [
    { id: 'aman', displayName: 'Aman' },
    { id: 'riya', displayName: 'Riya' },
    { id: 'karan', displayName: 'Karan' },
    { id: 'neha', displayName: 'Neha' },
  ]

  it('solves the Rajasthan hackathon scenario accurately', () => {
    // 1. Aman pays ₹9,000 hotel (Aman, Riya, Karan) -> 3000 each
    // 2. Riya pays ₹2,400 dinner Day 2 (Aman, Riya, Karan) -> 800 each
    // 3. Karan pays ₹1,200 scooter Day 4 (Aman, Riya, Karan, Neha) -> 300 each
    // Totals consumed: Aman=4100, Riya=4100, Karan=4100, Neha=300
    // Paid: Aman=9000, Riya=2400, Karan=1200, Neha=0
    // Net: Aman=+4900, Riya=-1700, Karan=-2900, Neha=-300
    const expenses: SettlementExpense[] = [
      {
        id: 'e1',
        amountPaise: 900000,
        category: 'stay',
        expenseDate: '2026-12-01',
        payerMemberId: 'aman',
        splits: [
          { memberId: 'aman', amountPaise: 300000 },
          { memberId: 'riya', amountPaise: 300000 },
          { memberId: 'karan', amountPaise: 300000 },
        ],
      },
      {
        id: 'e2',
        amountPaise: 240000,
        category: 'food',
        expenseDate: '2026-12-02',
        payerMemberId: 'riya',
        splits: [
          { memberId: 'aman', amountPaise: 80000 },
          { memberId: 'riya', amountPaise: 80000 },
          { memberId: 'karan', amountPaise: 80000 },
        ],
      },
      {
        id: 'e3',
        amountPaise: 120000,
        category: 'transport',
        expenseDate: '2026-12-04',
        payerMemberId: 'karan',
        splits: [
          { memberId: 'aman', amountPaise: 30000 },
          { memberId: 'riya', amountPaise: 30000 },
          { memberId: 'karan', amountPaise: 30000 },
          { memberId: 'neha', amountPaise: 30000 },
        ],
      },
    ]

    const analytics = computeTripAnalytics(members, expenses)
    expect(analytics.totalSpendPaise).toBe(1260000)

    const netSum = analytics.balances.reduce((acc, b) => acc + b.netPaise, 0)
    expect(netSum).toBe(0)

    const aman = analytics.balances.find((b) => b.memberId === 'aman')!
    const neha = analytics.balances.find((b) => b.memberId === 'neha')!
    expect(aman.netPaise).toBe(490000)
    expect(neha.netPaise).toBe(-30000)

    // Minimized transfers: 3 debtors -> 1 creditor = 3 transfers totaling 490000
    expect(analytics.settlements).toHaveLength(3)
    const totalTransferred = analytics.settlements.reduce(
      (sum, t) => sum + t.amountPaise,
      0
    )
    expect(totalTransferred).toBe(490000)
    expect(analytics.settlements.every((t) => t.toMemberId === 'aman')).toBe(true)
  })

  it('simplifies circular debts (A -> B -> C -> A) completely', () => {
    const trio: SettlementMember[] = [
      { id: 'a', displayName: 'A' },
      { id: 'b', displayName: 'B' },
      { id: 'c', displayName: 'C' },
    ]
    // A pays 1000 for B; B pays 1000 for C; C pays 1000 for A
    const expenses: SettlementExpense[] = [
      {
        id: '1',
        amountPaise: 100000,
        category: 'food',
        expenseDate: '2026-12-01',
        payerMemberId: 'a',
        splits: [{ memberId: 'b', amountPaise: 100000 }],
      },
      {
        id: '2',
        amountPaise: 100000,
        category: 'food',
        expenseDate: '2026-12-01',
        payerMemberId: 'b',
        splits: [{ memberId: 'c', amountPaise: 100000 }],
      },
      {
        id: '3',
        amountPaise: 100000,
        category: 'food',
        expenseDate: '2026-12-01',
        payerMemberId: 'c',
        splits: [{ memberId: 'a', amountPaise: 100000 }],
      },
    ]

    const balances = computeBalances(trio, expenses)
    const settlements = computeMinimizedSettlements(balances)
    expect(settlements).toEqual([])
  })

  it('does not count payer own share as owed to themselves', () => {
    const pair: SettlementMember[] = [
      { id: 'a', displayName: 'A' },
      { id: 'b', displayName: 'B' },
    ]
    const expenses: SettlementExpense[] = [
      {
        id: '1',
        amountPaise: 50000,
        category: 'food',
        expenseDate: '2026-12-01',
        payerMemberId: 'a',
        splits: [
          { memberId: 'a', amountPaise: 25000 },
          { memberId: 'b', amountPaise: 25000 },
        ],
      },
    ]

    const balances = computeBalances(pair, expenses)
    const settlements = computeMinimizedSettlements(balances)
    expect(settlements).toEqual([
      {
        fromMemberId: 'b',
        fromName: 'B',
        toMemberId: 'a',
        toName: 'A',
        amountPaise: 25000,
      },
    ])
  })
})
