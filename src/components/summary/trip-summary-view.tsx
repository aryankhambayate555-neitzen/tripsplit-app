'use client'

import { useMemo, useState, useSyncExternalStore } from 'react'
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatPaise } from '@/lib/money/format'
import {
  computeTripAnalytics,
  type SettlementExpense,
} from '@/lib/money/settlement'
import { CATEGORY_LABELS } from '@/lib/trip-actions'
import type { ExpenseRow, TripMember } from '@/types/database'

interface TripSummaryViewProps {
  tripName: string
  currency: string
  status: 'active' | 'closed'
  members: TripMember[]
  expenses: ExpenseRow[]
}

const CATEGORY_COLORS = [
  '#0d9488',
  '#f59e0b',
  '#6366f1',
  '#10b981',
  '#ec4899',
  '#64748b',
]

const emptySubscribe = () => () => {}

export function TripSummaryView({
  tripName,
  currency,
  status,
  members,
  expenses,
}: TripSummaryViewProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const [copied, setCopied] = useState(false)

  const analytics = useMemo(() => {
    const sMembers = members.map((m) => ({
      id: m.id,
      displayName: m.display_name,
    }))
    const sExpenses: SettlementExpense[] = expenses.map((e) => ({
      id: e.id,
      amountPaise: Number(e.amount_paise),
      category: e.category,
      expenseDate: e.expense_date,
      payerMemberId: e.payer_member_id,
      splits: (e.expense_splits ?? []).map((s) => ({
        memberId: s.member_id,
        amountPaise: Number(s.amount_paise),
      })),
    }))
    return computeTripAnalytics(sMembers, sExpenses)
  }, [members, expenses])

  const categoryChartData = useMemo(
    () =>
      analytics.categoryBreakdown.map((item) => ({
        name: CATEGORY_LABELS[item.category],
        amountRupees: item.amountPaise / 100,
        amountPaise: item.amountPaise,
        percentage: item.percentage,
      })),
    [analytics.categoryBreakdown]
  )

  const dailyChartData = useMemo(
    () =>
      analytics.dailySpend.map((d) => ({
        date: d.date.slice(5), // MM-DD
        fullDate: d.date,
        amountRupees: d.amountPaise / 100,
        amountPaise: d.amountPaise,
      })),
    [analytics.dailySpend]
  )

  const paidVsConsumedData = useMemo(
    () =>
      analytics.balances.map((b) => ({
        name: b.displayName,
        Paid: b.paidPaise / 100,
        Consumed: b.consumedPaise / 100,
      })),
    [analytics.balances]
  )

  async function copySettlementSummary() {
    const lines = [
      `${tripName} — Settlement Summary`,
      `Total Spend: ${formatPaise(analytics.totalSpendPaise, currency)}`,
      '',
      analytics.settlements.length === 0
        ? 'All settled! Zero transfers needed.'
        : 'Minimized Settlement Plan:',
      ...analytics.settlements.map(
        (t) =>
          `• ${t.fromName} pays ${t.toName}: ${formatPaise(t.amountPaise, currency)}`
      ),
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked in restricted contexts
    }
  }

  return (
    <div className="space-y-6">
      {status === 'active' && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-3 text-sm text-teal-900">
          <span>
            Live preview while trip is active. Close the trip when you&apos;re
            done to lock changes and finalize the settlement.
          </span>
          <Badge variant="outline" className="shrink-0 bg-white">
            Live Preview
          </Badge>
        </div>
      )}

      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-4">
            <p className="text-xs font-medium text-slate-500">Total Trip Cost</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900">
              {formatPaise(analytics.totalSpendPaise, currency)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-4">
            <p className="text-xs font-medium text-slate-500">Avg Per Person</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900">
              {formatPaise(analytics.averagePerPersonPaise, currency)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-4">
            <p className="text-xs font-medium text-slate-500">Expenses Logged</p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900">
              {expenses.length}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-4">
            <p className="text-xs font-medium text-slate-500">
              Transfers to Settle
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-teal-700">
              {analytics.settlements.length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Minimized Settlement Plan */}
      <Card className="border-teal-200 bg-white shadow-xs">
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              {status === 'closed' ? (
                <Lock className="size-4 text-teal-600" />
              ) : (
                <CheckCircle2 className="size-4 text-teal-600" />
              )}
              Minimized Settlement Plan
            </CardTitle>
            <CardDescription>
              Deterministic debt simplification eliminates circular debts so your
              group makes the fewest possible payments.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={copySettlementSummary}
            className="gap-1.5 self-start sm:self-auto"
          >
            {copied ? (
              <Check className="size-4 text-emerald-600" />
            ) : (
              <Copy className="size-4" />
            )}
            {copied ? 'Copied!' : 'Copy Plan'}
          </Button>
        </CardHeader>

        <CardContent>
          {analytics.settlements.length === 0 ? (
            <div className="rounded-lg bg-emerald-50 p-4 text-center text-sm font-medium text-emerald-800">
              All balanced! No settlement payments are needed.
            </div>
          ) : (
            <div className="space-y-2.5">
              {analytics.settlements.map((transfer, idx) => (
                <div
                  key={`${transfer.fromMemberId}-${transfer.toMemberId}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold text-rose-700">
                      {transfer.fromName}
                    </span>
                    <span className="text-xs text-slate-500">pays</span>
                    <ArrowRight className="size-3.5 text-slate-400" />
                    <span className="font-semibold text-emerald-700">
                      {transfer.toName}
                    </span>
                  </div>

                  <span className="font-mono text-base font-bold text-slate-900">
                    {formatPaise(transfer.amountPaise, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Paid vs Consumed Table & Chart */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-base">
              Paid vs. Consumed Per Person
            </CardTitle>
            <CardDescription>
              Exact comparison of what each person paid up front vs. their fair
              share consumed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 font-medium">Member</th>
                    <th className="py-2 text-right font-medium">Paid</th>
                    <th className="py-2 text-right font-medium">Consumed</th>
                    <th className="py-2 text-right font-medium">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.balances.map((b) => (
                    <tr key={b.memberId}>
                      <td className="py-2.5 font-medium text-slate-900">
                        {b.displayName}
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-700">
                        {formatPaise(b.paidPaise, currency)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-700">
                        {formatPaise(b.consumedPaise, currency)}
                      </td>
                      <td
                        className={`py-2.5 text-right font-mono font-semibold ${
                          b.netPaise > 0
                            ? 'text-emerald-700'
                            : b.netPaise < 0
                              ? 'text-rose-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {formatPaise(b.netPaise, currency, { showSign: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {mounted && paidVsConsumedData.length > 0 && (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={paidVsConsumedData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip
                      formatter={(value) =>
                        formatPaise(Math.round(Number(value) * 100), currency)
                      }
                    />
                    <Legend />
                    <Bar dataKey="Paid" fill="#0d9488" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="Consumed"
                      fill="#f59e0b"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Category Breakdown + Day-wise Trend */}
        <div className="space-y-6">
          <Card className="border-slate-200 bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="size-4 text-teal-600" />
                Category Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              {categoryChartData.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No expenses logged yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {mounted && (
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={categoryChartData}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                          />
                          <XAxis dataKey="name" fontSize={12} />
                          <YAxis fontSize={12} />
                          <Tooltip
                            formatter={(value) =>
                              formatPaise(
                                Math.round(Number(value) * 100),
                                currency
                              )
                            }
                          />
                          <Bar dataKey="amountRupees" radius={[4, 4, 0, 0]}>
                            {categoryChartData.map((_, i) => (
                              <Cell
                                key={i}
                                fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {analytics.categoryBreakdown.map((item) => (
                      <Badge key={item.category} variant="secondary">
                        {CATEGORY_LABELS[item.category]}:{' '}
                        {formatPaise(item.amountPaise, currency)} (
                        {item.percentage}%)
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="size-4 text-teal-600" />
                Day-Wise Spending Trend
              </CardTitle>
            </CardHeader>
            <CardContent>
              {dailyChartData.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No daily spending data yet.
                </p>
              ) : (
                mounted && (
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dailyChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" fontSize={12} />
                        <YAxis fontSize={12} />
                        <Tooltip
                          labelFormatter={(label) => `Date: ${label}`}
                          formatter={(value) =>
                            formatPaise(
                              Math.round(Number(value) * 100),
                              currency
                            )
                          }
                        />
                        <Bar
                          dataKey="amountRupees"
                          name="Spent"
                          fill="#6366f1"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
