'use client'

import { useMemo, useState } from 'react'
import {
  Edit3,
  Loader2,
  Pin,
  Plus,
  ReceiptIndianRupee,
  ShieldAlert,
  Trash2,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatPaise } from '@/lib/money/format'
import { computeBalances, type SettlementExpense } from '@/lib/money/settlement'
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '@/lib/money/split'
import { CATEGORY_LABELS, type TripActions } from '@/lib/trip-actions'
import { ExpenseDialog } from '@/components/expenses/expense-dialog'
import type { ExpenseRow, TripMember } from '@/types/database'

interface ExpensesPanelProps {
  currency: string
  tripStartDate: string
  tripEndDate: string
  members: TripMember[]
  currentMember: TripMember | null
  expenses: ExpenseRow[]
  isClosed: boolean
  actions: TripActions
  onError: (msg: string) => void
}

export function ExpensesPanel({
  currency,
  tripStartDate,
  tripEndDate,
  members,
  currentMember,
  expenses,
  isClosed,
  actions,
  onError,
}: ExpensesPanelProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [presetFixed, setPresetFixed] = useState(false)
  const [editingExpense, setEditingExpense] = useState<ExpenseRow | null>(null)
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  )

  const balances = useMemo(() => {
    const settlementMembers = members.map((m) => ({
      id: m.id,
      displayName: m.display_name,
    }))
    const settlementExpenses: SettlementExpense[] = expenses.map((e) => ({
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
    return computeBalances(settlementMembers, settlementExpenses)
  }, [members, expenses])

  const totalPaise = useMemo(
    () => expenses.reduce((sum, e) => sum + Number(e.amount_paise), 0),
    [expenses]
  )

  const filteredExpenses = useMemo(() => {
    const list =
      categoryFilter === 'all'
        ? expenses
        : expenses.filter((e) => e.category === categoryFilter)
    return [...list].sort((a, b) =>
      b.expense_date !== a.expense_date
        ? b.expense_date.localeCompare(a.expense_date)
        : b.created_at.localeCompare(a.created_at)
    )
  }, [expenses, categoryFilter])

  // Sensible default date inside trip window
  const defaultExpenseDate = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    if (today >= tripStartDate && today <= tripEndDate) return today
    return tripStartDate
  }, [tripStartDate, tripEndDate])

  function openNewExpense(fixed: boolean) {
    setEditingExpense(null)
    setPresetFixed(fixed)
    setDialogOpen(true)
  }

  function openEditExpense(exp: ExpenseRow) {
    setEditingExpense(exp)
    setPresetFixed(exp.is_fixed_cost)
    setDialogOpen(true)
  }

  async function handleDelete(expenseId: string) {
    setDeletingId(expenseId)
    try {
      await actions.deleteExpense(expenseId)
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete expense.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Live Balances */}
      <Card className="border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="size-4 text-teal-600" />
              Live Balances
            </CardTitle>
            <span className="text-xs font-medium text-slate-600">
              Trip Total:{' '}
              <strong className="font-mono text-sm text-slate-900">
                {formatPaise(totalPaise, currency)}
              </strong>
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {balances.map((b) => {
              const member = memberMap.get(b.memberId)
              const isPositive = b.netPaise > 0
              const isNegative = b.netPaise < 0
              return (
                <div
                  key={b.memberId}
                  className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-semibold text-slate-900">
                      {b.displayName}
                    </span>
                    {member?.left_at && (
                      <Badge variant="outline" className="text-[10px]">
                        Left
                      </Badge>
                    )}
                  </div>
                  <div
                    className={`mt-1 font-mono text-base font-bold ${
                      isPositive
                        ? 'text-emerald-700'
                        : isNegative
                          ? 'text-rose-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {b.netPaise === 0
                      ? 'Settled'
                      : formatPaise(b.netPaise, currency, { showSign: true })}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {isPositive
                      ? 'Gets back'
                      : isNegative
                        ? 'Owes group'
                        : 'Even'}{' '}
                    · Paid {formatPaise(b.paidPaise, currency)}
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Action Header + Category Filters */}
      <div className="space-y-3">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-lg font-semibold text-slate-900">
            Expenses ({expenses.length})
          </h2>

          {!isClosed && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => openNewExpense(true)}
                className="gap-1.5"
              >
                <Pin className="size-3.5 text-amber-600" />
                Add Fixed / Upfront Cost
              </Button>
              <Button
                size="sm"
                onClick={() => openNewExpense(false)}
                className="gap-1.5 bg-teal-600 text-white hover:bg-teal-700"
              >
                <Plus className="size-4" />
                Add Expense
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              categoryFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            All
          </button>
          {EXPENSE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                categoryFilter === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Expense List */}
      {filteredExpenses.length === 0 ? (
        <Card className="border-dashed border-slate-300 bg-white">
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <ReceiptIndianRupee className="size-8 text-slate-400" />
            <p className="text-sm font-medium text-slate-700">
              No expenses recorded here yet
            </p>
            <p className="text-xs text-slate-500">
              Add an upfront booking or a daily expense—splits update live for
              everyone.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredExpenses.map((expense) => {
            const payer = memberMap.get(expense.payer_member_id)
            const splits = expense.expense_splits ?? []

            return (
              <Card key={expense.id} className="border-slate-200 bg-white">
                <CardContent className="py-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900">
                          {expense.title}
                        </h3>
                        <Badge variant="secondary" className="text-[11px]">
                          {CATEGORY_LABELS[expense.category]}
                        </Badge>
                        {expense.is_fixed_cost && (
                          <Badge
                            variant="outline"
                            className="border-amber-200 bg-amber-50 text-[11px] text-amber-800"
                          >
                            Fixed Cost
                          </Badge>
                        )}
                        {expense.admin_override && (
                          <Badge
                            variant="outline"
                            className="gap-1 border-indigo-200 bg-indigo-50 text-[11px] text-indigo-800"
                          >
                            <ShieldAlert className="size-3" />
                            Admin Override
                          </Badge>
                        )}
                      </div>

                      <p className="text-xs text-slate-500">
                        {expense.expense_date} · Paid by{' '}
                        <strong className="text-slate-800">
                          {payer?.display_name ?? 'Unknown'}
                        </strong>{' '}
                        ·{' '}
                        {expense.split_type === 'equal'
                          ? 'Equal split'
                          : 'Exact split'}
                      </p>

                      {/* Per-person share pills */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {splits.map((s) => {
                          const person = memberMap.get(s.member_id)
                          return (
                            <span
                              key={s.member_id}
                              className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
                            >
                              {person?.display_name ?? 'Member'}:{' '}
                              <span className="font-mono font-medium">
                                {formatPaise(Number(s.amount_paise), currency)}
                              </span>
                            </span>
                          )
                        })}
                      </div>

                      {expense.notes && (
                        <p className="text-xs text-slate-500">{expense.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                      <span className="font-mono text-lg font-bold text-slate-900">
                        {formatPaise(Number(expense.amount_paise), currency)}
                      </span>

                      {!isClosed && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditExpense(expense)}
                            title="Edit expense"
                            aria-label="Edit expense"
                          >
                            <Edit3 className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={deletingId === expense.id}
                            onClick={() => handleDelete(expense.id)}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            title="Delete expense"
                            aria-label="Delete expense"
                          >
                            {deletingId === expense.id ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <Trash2 className="size-4" />
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <ExpenseDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        currency={currency}
        members={members}
        currentMember={currentMember}
        defaultDate={defaultExpenseDate}
        editingExpense={editingExpense}
        presetFixedCost={presetFixed}
        onSave={actions.saveExpense}
      />
    </div>
  )
}
