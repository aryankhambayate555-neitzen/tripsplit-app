'use client'

import { useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  formatPaise,
  getCurrencySymbol,
  paiseToMajorInput,
  parseMajorToPaise,
} from '@/lib/money/format'
import {
  computeEqualSplit,
  EXPENSE_CATEGORIES,
  getEligibleMemberIds,
  isMemberEligibleByDefault,
  toDateOnly,
  validateExactSplit,
  type ExpenseCategory,
  type SplitType,
} from '@/lib/money/split'
import { CATEGORY_LABELS, type SaveExpenseInput } from '@/lib/trip-actions'
import type { ExpenseRow, TripMember } from '@/types/database'

interface ExpenseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currency: string
  members: TripMember[]
  currentMember: TripMember | null
  defaultDate: string
  editingExpense: ExpenseRow | null
  presetFixedCost?: boolean
  onSave: (input: SaveExpenseInput) => Promise<void>
}

function computeExactValidationPreview(
  parsedPaise: number,
  splitType: SplitType,
  selectedIds: string[],
  exactInputs: Record<string, string>
) {
  if (parsedPaise <= 0 || splitType !== 'exact' || selectedIds.length === 0) {
    return null
  }
  const shareMap: Record<string, number> = {}
  for (const id of selectedIds) {
    const val = exactInputs[id]?.trim() || '0'
    try {
      shareMap[id] = parseMajorToPaise(val)
    } catch {
      return {
        ok: false,
        sumPaise: 0,
        diffPaise: parsedPaise,
        error: 'Enter valid numbers (max 2 decimals) for each person.',
      }
    }
  }
  return validateExactSplit(parsedPaise, shareMap)
}

export function ExpenseDialog(props: ExpenseDialogProps) {
  const formKey = `${props.open ? 'open' : 'closed'}-${props.editingExpense?.id ?? 'new'}-${
    props.presetFixedCost ? 'fixed' : 'std'
  }`

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {props.open && <ExpenseDialogForm key={formKey} {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function ExpenseDialogForm({
  onOpenChange,
  currency,
  members,
  currentMember,
  defaultDate,
  editingExpense,
  presetFixedCost = false,
  onSave,
}: ExpenseDialogProps) {
  const isAdmin = currentMember?.role === 'admin'

  const eligibilityInputs = useMemo(
    () =>
      members.map((m) => ({
        id: m.id,
        joinedAt: m.joined_at,
        leftAt: m.left_at,
      })),
    [members]
  )

  const [referenceTimestamp] = useState<string>(() =>
    editingExpense ? editingExpense.created_at : new Date().toISOString()
  )

  const [title, setTitle] = useState(editingExpense?.title ?? '')
  const [amountInput, setAmountInput] = useState(
    editingExpense ? paiseToMajorInput(editingExpense.amount_paise) : ''
  )
  const [category, setCategory] = useState<ExpenseCategory>(
    editingExpense?.category ?? (presetFixedCost ? 'stay' : 'food')
  )
  const [expenseDate, setExpenseDate] = useState(
    editingExpense?.expense_date ?? defaultDate
  )
  const [payerId, setPayerId] = useState(
    editingExpense?.payer_member_id ?? currentMember?.id ?? members[0]?.id ?? ''
  )
  const [splitType, setSplitType] = useState<SplitType>(
    editingExpense?.split_type ?? 'equal'
  )
  const [isFixedCost, setIsFixedCost] = useState(
    editingExpense?.is_fixed_cost ?? presetFixedCost
  )
  const [adminOverride, setAdminOverride] = useState(
    editingExpense?.admin_override ?? false
  )
  const [notes, setNotes] = useState(editingExpense?.notes ?? '')

  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (editingExpense) {
      return (editingExpense.expense_splits ?? []).map((s) => s.member_id)
    }
    const eligible = getEligibleMemberIds(
      eligibilityInputs,
      defaultDate,
      referenceTimestamp
    )
    return eligible.length > 0 ? eligible : members.map((m) => m.id)
  })

  const [exactInputs, setExactInputs] = useState<Record<string, string>>(() => {
    if (!editingExpense) return {}
    const map: Record<string, string> = {}
    for (const s of editingExpense.expense_splits ?? []) {
      map[s.member_id] = paiseToMajorInput(s.amount_paise)
    }
    return map
  })

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleDateChange(newDate: string) {
    setExpenseDate(newDate)
    if (!editingExpense && !adminOverride && newDate) {
      const eligible = getEligibleMemberIds(
        eligibilityInputs,
        newDate,
        new Date().toISOString()
      )
      setSelectedIds(eligible)
    }
  }

  function toggleMember(memberId: string, checked: boolean) {
    setSelectedIds((prev) => {
      if (checked) {
        return prev.includes(memberId) ? prev : [...prev, memberId]
      }
      return prev.filter((id) => id !== memberId)
    })
  }

  const parsedPaise = useMemo(() => {
    if (!amountInput.trim()) return 0
    try {
      const p = parseMajorToPaise(amountInput)
      return p > 0 ? p : 0
    } catch {
      return 0
    }
  }, [amountInput])

  const equalPreview = useMemo(() => {
    if (parsedPaise <= 0 || splitType !== 'equal' || selectedIds.length === 0) {
      return null
    }
    return computeEqualSplit(parsedPaise, selectedIds)
  }, [parsedPaise, splitType, selectedIds])

  const exactValidation = useMemo(
    () =>
      computeExactValidationPreview(
        parsedPaise,
        splitType,
        selectedIds,
        exactInputs
      ),
    [parsedPaise, splitType, selectedIds, exactInputs]
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!title.trim()) {
      setError('Please enter a title for the expense.')
      return
    }
    if (parsedPaise <= 0) {
      setError('Enter a valid amount greater than 0.')
      return
    }
    if (!payerId) {
      setError('Select who paid for this expense.')
      return
    }
    if (selectedIds.length === 0) {
      setError('Select at least one person to split this expense among.')
      return
    }

    let finalSplits: { member_id: string; amount_paise: number }[] = []

    if (splitType === 'equal') {
      const splitMap = computeEqualSplit(parsedPaise, selectedIds)
      finalSplits = Object.entries(splitMap).map(([member_id, amount_paise]) => ({
        member_id,
        amount_paise,
      }))
    } else {
      const shareMap: Record<string, number> = {}
      try {
        for (const id of selectedIds) {
          shareMap[id] = parseMajorToPaise(exactInputs[id]?.trim() || '0')
        }
      } catch {
        setError('Check the exact amounts—use up to 2 decimal places.')
        return
      }
      const check = validateExactSplit(parsedPaise, shareMap)
      if (!check.ok) {
        setError(check.error || 'Exact splits do not match total amount.')
        return
      }
      finalSplits = Object.entries(shareMap).map(([member_id, amount_paise]) => ({
        member_id,
        amount_paise,
      }))
    }

    const usedOverride =
      adminOverride ||
      selectedIds.some((id) => {
        const mem = eligibilityInputs.find((m) => m.id === id)
        return mem
          ? !isMemberEligibleByDefault(mem, expenseDate, referenceTimestamp)
          : false
      })

    setSaving(true)
    try {
      await onSave({
        expenseId: editingExpense?.id ?? null,
        title: title.trim(),
        amountPaise: parsedPaise,
        category,
        expenseDate,
        payerMemberId: payerId,
        splitType,
        isFixedCost,
        adminOverride: usedOverride,
        notes: notes.trim(),
        splits: finalSplits,
      })
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {editingExpense
            ? 'Edit Expense'
            : isFixedCost
              ? 'Add Upfront / Fixed Cost'
              : 'Add Expense'}
        </DialogTitle>
        <DialogDescription>
          Amounts are stored in exact integer paise. Late joiners and early
          leavers are automatically filtered by date.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="exp-title">What was this for?</Label>
          <Input
            id="exp-title"
            placeholder="e.g. Jaipur Dinner or Hotel Booking"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="exp-amount">
              Amount ({getCurrencySymbol(currency).trim()})
            </Label>
            <Input
              id="exp-amount"
              type="text"
              inputMode="decimal"
              placeholder="e.g. 2400"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exp-date">Date</Label>
            <Input
              id="exp-date"
              type="date"
              value={expenseDate}
              onChange={(e) => handleDateChange(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select
              value={category}
              onValueChange={(val) => val && setCategory(val as ExpenseCategory)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Paid by (one person)</Label>
            <Select
              value={payerId}
              onValueChange={(val) => val && setPayerId(val)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.display_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <Checkbox
              checked={isFixedCost}
              onCheckedChange={(checked) => setIsFixedCost(Boolean(checked))}
            />
            Fixed / Upfront Cost (hotel, tickets, rental)
          </label>

          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setSplitType('equal')}
              className={`rounded px-2.5 py-1 font-medium transition ${
                splitType === 'equal'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Equal Split
            </button>
            <button
              type="button"
              onClick={() => setSplitType('exact')}
              className={`rounded px-2.5 py-1 font-medium transition ${
                splitType === 'exact'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Exact Amounts
            </button>
          </div>
        </div>

        {/* Participants list with late-joiner / early-leaver rule */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Split Among ({selectedIds.length} selected)</Label>
            {isAdmin && (
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-amber-700">
                <Checkbox
                  checked={adminOverride}
                  onCheckedChange={(checked) => setAdminOverride(Boolean(checked))}
                />
                <ShieldAlert className="size-3.5" />
                Admin override
              </label>
            )}
          </div>

          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {members.map((m) => {
              const eligible = isMemberEligibleByDefault(
                { id: m.id, joinedAt: m.joined_at, leftAt: m.left_at },
                expenseDate,
                referenceTimestamp
              )
              const isChecked = selectedIds.includes(m.id)
              const lockedOut = !eligible && !adminOverride

              return (
                <div
                  key={m.id}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 ${
                    lockedOut ? 'bg-slate-50/80 opacity-60' : ''
                  }`}
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                    <Checkbox
                      checked={isChecked}
                      disabled={lockedOut}
                      onCheckedChange={(checked) =>
                        toggleMember(m.id, Boolean(checked))
                      }
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium text-slate-900">
                        {m.display_name}
                      </span>
                      {!eligible && (
                        <Badge
                          variant="outline"
                          className="border-amber-200 bg-amber-50 text-[10px] text-amber-800"
                        >
                          {toDateOnly(m.joined_at) > expenseDate
                            ? `Joined ${toDateOnly(m.joined_at)}`
                            : `Left ${toDateOnly(m.left_at!)}`}
                        </Badge>
                      )}
                    </div>
                  </label>

                  {splitType === 'equal' ? (
                    <span className="font-mono text-xs font-medium text-slate-700">
                      {isChecked && equalPreview
                        ? formatPaise(equalPreview[m.id] ?? 0, currency)
                        : '—'}
                    </span>
                  ) : (
                    <Input
                      type="text"
                      inputMode="decimal"
                      disabled={!isChecked || lockedOut}
                      placeholder="0"
                      value={isChecked ? (exactInputs[m.id] ?? '') : ''}
                      onChange={(e) =>
                        setExactInputs((prev) => ({
                          ...prev,
                          [m.id]: e.target.value,
                        }))
                      }
                      className="h-7 w-24 text-right font-mono text-xs"
                    />
                  )}
                </div>
              )
            })}
          </div>

          {splitType === 'exact' && exactValidation && (
            <div
              className={`flex items-center justify-between rounded-md px-3 py-1.5 text-xs font-medium ${
                exactValidation.ok
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {exactValidation.ok ? (
                  <CheckCircle2 className="size-3.5" />
                ) : (
                  <AlertCircle className="size-3.5" />
                )}
                {exactValidation.ok
                  ? 'Exact split matches total!'
                  : exactValidation.error}
              </span>
              <span className="font-mono">
                Diff: {formatPaise(exactValidation.diffPaise, currency)}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="exp-notes">Notes (optional)</Label>
          <Textarea
            id="exp-notes"
            rows={2}
            placeholder="Receipt details or split note..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <Button
          type="submit"
          className="w-full bg-teal-600 text-white hover:bg-teal-700"
          disabled={saving}
        >
          {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
          {editingExpense ? 'Save Expense' : 'Add Expense'}
        </Button>
      </form>
    </>
  )
}
