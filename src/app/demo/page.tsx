'use client'

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import { Navbar } from '@/components/layout/navbar'
import { TripWorkspace } from '@/components/trip/trip-workspace'
import { createRajasthanDemoBundle } from '@/lib/demo/rajasthan'
import type { TripActions } from '@/lib/trip-actions'
import type { TripBundle, TripStop } from '@/types/database'

const DEMO_STORAGE_KEY = 'tripsplit_rajasthan_demo_v1'
const DEMO_EVENT = 'tripsplit-demo-storage-change'
const DEFAULT_BUNDLE_JSON = JSON.stringify(createRajasthanDemoBundle())

function subscribeDemoStore(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener(DEMO_EVENT, callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener(DEMO_EVENT, callback)
  }
}

function getDemoSnapshot(): string {
  try {
    return localStorage.getItem(DEMO_STORAGE_KEY) ?? DEFAULT_BUNDLE_JSON
  } catch {
    return DEFAULT_BUNDLE_JSON
  }
}

function getServerDemoSnapshot(): string {
  return DEFAULT_BUNDLE_JSON
}

export default function DemoTripPage() {
  const rawBundleJson = useSyncExternalStore(
    subscribeDemoStore,
    getDemoSnapshot,
    getServerDemoSnapshot
  )

  const bundle: TripBundle = useMemo(() => {
    try {
      const parsed = JSON.parse(rawBundleJson) as TripBundle
      if (parsed?.trip?.id && Array.isArray(parsed?.stops)) {
        return parsed
      }
    } catch {
      // Fallback to fresh demo bundle
    }
    return createRajasthanDemoBundle()
  }, [rawBundleJson])

  const [activeMemberId, setActiveMemberId] = useState<string>('m-aman')

  const updateBundle = useCallback(
    (updater: (prev: TripBundle) => TripBundle) => {
      const latestRaw = getDemoSnapshot()
      let current: TripBundle
      try {
        current = JSON.parse(latestRaw) as TripBundle
      } catch {
        current = createRajasthanDemoBundle()
      }
      const next = updater(current)
      try {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next))
        window.dispatchEvent(new Event(DEMO_EVENT))
      } catch {
        // Ignore storage errors
      }
    },
    []
  )

  const currentMember = useMemo(
    () =>
      bundle.members.find((m) => m.id === activeMemberId) ??
      bundle.members[0] ??
      null,
    [bundle.members, activeMemberId]
  )

  const actions: TripActions = useMemo(
    () => ({
      async insertStopAt(position, input) {
        updateBundle((prev) => {
          const sorted = [...prev.stops].sort(
            (a, b) => a.stop_order - b.stop_order
          )
          const pos = Math.max(0, Math.min(position, sorted.length))
          const now = new Date().toISOString()
          const newStop: TripStop = {
            id: `s-${crypto.randomUUID().slice(0, 8)}`,
            trip_id: prev.trip.id,
            name: input.name,
            stop_order: pos,
            arrival_at: input.arrival_at,
            departure_at: input.departure_at,
            stay_duration_minutes: input.stay_duration_minutes,
            notes: input.notes,
            travel_mode_to_next:
              pos === sorted.length ? null : input.travel_mode_to_next ?? 'car',
            created_at: now,
            updated_at: now,
          }

          const nextStops = [...sorted]
          nextStops.splice(pos, 0, newStop)
          const normalized = nextStops.map((s, idx) => ({
            ...s,
            stop_order: idx,
            travel_mode_to_next:
              idx === nextStops.length - 1
                ? null
                : s.travel_mode_to_next ?? 'car',
          }))

          return { ...prev, stops: normalized }
        })
      },

      async updateStop(stopId, input) {
        updateBundle((prev) => ({
          ...prev,
          stops: prev.stops.map((s) =>
            s.id === stopId
              ? { ...s, ...input, updated_at: new Date().toISOString() }
              : s
          ),
        }))
      },

      async deleteStop(stopId) {
        updateBundle((prev) => {
          if (prev.stops.length <= 2) {
            throw new Error('Route needs at least an origin and destination.')
          }
          const filtered = prev.stops
            .filter((s) => s.id !== stopId)
            .sort((a, b) => a.stop_order - b.stop_order)
            .map((s, idx, arr) => ({
              ...s,
              stop_order: idx,
              travel_mode_to_next:
                idx === arr.length - 1 ? null : s.travel_mode_to_next ?? 'car',
            }))
          return { ...prev, stops: filtered }
        })
      },

      async reorderStops(orderedStopIds) {
        updateBundle((prev) => {
          const map = new Map(prev.stops.map((s) => [s.id, s]))
          const reordered = orderedStopIds
            .map((id) => map.get(id))
            .filter((s): s is TripStop => Boolean(s))
            .map((s, idx, arr) => ({
              ...s,
              stop_order: idx,
              travel_mode_to_next:
                idx === arr.length - 1 ? null : s.travel_mode_to_next ?? 'car',
            }))
          return { ...prev, stops: reordered }
        })
      },

      async updateTravelMode(stopId, mode) {
        updateBundle((prev) => ({
          ...prev,
          stops: prev.stops.map((s) =>
            s.id === stopId ? { ...s, travel_mode_to_next: mode } : s
          ),
        }))
      },

      async saveExpense(input) {
        updateBundle((prev) => {
          const now = new Date().toISOString()
          const expenseId =
            input.expenseId ?? `exp-${crypto.randomUUID().slice(0, 8)}`
          const newExpense = {
            id: expenseId,
            trip_id: prev.trip.id,
            title: input.title,
            amount_paise: input.amountPaise,
            category: input.category,
            expense_date: input.expenseDate,
            payer_member_id: input.payerMemberId,
            split_type: input.splitType,
            is_fixed_cost: input.isFixedCost,
            admin_override: input.adminOverride,
            notes: input.notes,
            created_by: currentMember?.user_id ?? null,
            created_at: now,
            updated_at: now,
            expense_splits: input.splits.map((s, idx) => ({
              id: `sp-${expenseId}-${idx}`,
              expense_id: expenseId,
              member_id: s.member_id,
              amount_paise: s.amount_paise,
            })),
          }

          const exists = prev.expenses.some((e) => e.id === expenseId)
          const expenses = exists
            ? prev.expenses.map((e) => (e.id === expenseId ? newExpense : e))
            : [newExpense, ...prev.expenses]

          return { ...prev, expenses }
        })
      },

      async deleteExpense(expenseId) {
        updateBundle((prev) => ({
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== expenseId),
        }))
      },

      async updateMemberRole(memberId, role) {
        updateBundle((prev) => ({
          ...prev,
          members: prev.members.map((m) =>
            m.id === memberId ? { ...m, role } : m
          ),
        }))
      },

      async markMemberLeft(memberId, leftAt) {
        updateBundle((prev) => ({
          ...prev,
          members: prev.members.map((m) =>
            m.id === memberId ? { ...m, left_at: leftAt } : m
          ),
        }))
      },

      async updateMemberJoinedAt(memberId, joinedAt) {
        updateBundle((prev) => ({
          ...prev,
          members: prev.members.map((m) =>
            m.id === memberId ? { ...m, joined_at: joinedAt } : m
          ),
        }))
      },

      async addCompanionMember(displayName, joinedAt) {
        updateBundle((prev) => ({
          ...prev,
          members: [
            ...prev.members,
            {
              id: `m-${crypto.randomUUID().slice(0, 8)}`,
              trip_id: prev.trip.id,
              user_id: null,
              display_name: displayName,
              role: 'member',
              joined_at: joinedAt,
              left_at: null,
              created_at: new Date().toISOString(),
            },
          ],
        }))
      },

      async closeTrip() {
        updateBundle((prev) => ({
          ...prev,
          trip: {
            ...prev.trip,
            status: 'closed',
            closed_at: new Date().toISOString(),
          },
        }))
      },

      async reopenTrip() {
        updateBundle((prev) => ({
          ...prev,
          trip: {
            ...prev.trip,
            status: 'active',
            closed_at: null,
          },
        }))
      },
    }),
    [currentMember?.user_id, updateBundle]
  )

  function handleResetDemo() {
    setActiveMemberId('m-aman')
    try {
      localStorage.removeItem(DEMO_STORAGE_KEY)
      window.dispatchEvent(new Event(DEMO_EVENT))
    } catch {
      // Ignore
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <TripWorkspace
        bundle={bundle}
        currentMember={currentMember}
        actions={actions}
        isDemo
        onResetDemo={handleResetDemo}
        onSwitchDemoMember={setActiveMemberId}
      />
    </div>
  )
}
