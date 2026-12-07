'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { TripWorkspace } from '@/components/trip/trip-workspace'
import type { TripActions } from '@/lib/trip-actions'
import type {
  ExpenseRow,
  Trip,
  TripBundle,
  TripMember,
  TripStop,
} from '@/types/database'

interface LiveTripClientProps {
  initialBundle: TripBundle
  currentUserId: string
}

export function LiveTripClient({
  initialBundle,
  currentUserId,
}: LiveTripClientProps) {
  const [bundle, setBundle] = useState<TripBundle>(initialBundle)
  const supabase = useMemo(() => createClient(), [])

  const tripId = bundle.trip.id

  const refreshBundle = useCallback(async () => {
    const [tripRes, membersRes, stopsRes, expensesRes] = await Promise.all([
      supabase.from('trips').select('*').eq('id', tripId).single(),
      supabase
        .from('trip_members')
        .select('*')
        .eq('trip_id', tripId)
        .order('joined_at', { ascending: true }),
      supabase
        .from('trip_stops')
        .select('*')
        .eq('trip_id', tripId)
        .order('stop_order', { ascending: true }),
      supabase
        .from('expenses')
        .select('*, expense_splits(*)')
        .eq('trip_id', tripId)
        .order('expense_date', { ascending: false }),
    ])

    if (tripRes.data && membersRes.data && stopsRes.data && expensesRes.data) {
      setBundle({
        trip: tripRes.data as Trip,
        members: membersRes.data as TripMember[],
        stops: stopsRes.data as TripStop[],
        expenses: expensesRes.data as ExpenseRow[],
      })
    }
  }, [supabase, tripId])

  // Subscribe to Supabase Realtime changes for live multi-user sync
  useEffect(() => {
    const channel = supabase
      .channel(`trip-sync-${tripId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'trips',
          filter: `id=eq.${tripId}`,
        },
        () => {
          void refreshBundle()
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'trip_members',
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          void refreshBundle()
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'trip_stops',
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          void refreshBundle()
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'expenses',
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          void refreshBundle()
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'expense_splits',
        },
        () => {
          void refreshBundle()
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [supabase, tripId, refreshBundle])

  const currentMember = useMemo(
    () => bundle.members.find((m) => m.user_id === currentUserId) ?? null,
    [bundle.members, currentUserId]
  )

  const actions: TripActions = useMemo(
    () => ({
      async insertStopAt(position, input) {
        const { error } = await supabase.rpc('insert_trip_stop_at', {
          p_trip_id: tripId,
          p_name: input.name,
          p_position: position,
          p_arrival_at: input.arrival_at
            ? new Date(input.arrival_at).toISOString()
            : null,
          p_departure_at: input.departure_at
            ? new Date(input.departure_at).toISOString()
            : null,
          p_stay_duration_minutes: input.stay_duration_minutes,
          p_notes: input.notes,
          p_travel_mode_to_next: input.travel_mode_to_next,
        })
        if (error) throw error
        await refreshBundle()
      },

      async updateStop(stopId, input) {
        const payload: Record<string, unknown> = {}
        if (input.name !== undefined) payload.name = input.name
        if (input.arrival_at !== undefined) {
          payload.arrival_at = input.arrival_at
            ? new Date(input.arrival_at).toISOString()
            : null
        }
        if (input.departure_at !== undefined) {
          payload.departure_at = input.departure_at
            ? new Date(input.departure_at).toISOString()
            : null
        }
        if (input.stay_duration_minutes !== undefined) {
          payload.stay_duration_minutes = input.stay_duration_minutes
        }
        if (input.notes !== undefined) payload.notes = input.notes
        if (input.travel_mode_to_next !== undefined) {
          payload.travel_mode_to_next = input.travel_mode_to_next
        }

        const { error } = await supabase
          .from('trip_stops')
          .update(payload)
          .eq('id', stopId)
          .eq('trip_id', tripId)
        if (error) throw error
        await refreshBundle()
      },

      async deleteStop(stopId) {
        const { error } = await supabase.rpc('delete_trip_stop', {
          p_trip_id: tripId,
          p_stop_id: stopId,
        })
        if (error) throw error
        await refreshBundle()
      },

      async reorderStops(orderedStopIds) {
        const { error } = await supabase.rpc('reorder_trip_stops', {
          p_trip_id: tripId,
          p_stop_ids: orderedStopIds,
        })
        if (error) throw error
        await refreshBundle()
      },

      async updateTravelMode(stopId, mode) {
        const { error } = await supabase
          .from('trip_stops')
          .update({ travel_mode_to_next: mode })
          .eq('id', stopId)
          .eq('trip_id', tripId)
        if (error) throw error
        await refreshBundle()
      },

      async saveExpense(input) {
        const { error } = await supabase.rpc('save_expense_with_splits', {
          p_trip_id: tripId,
          p_expense_id: input.expenseId,
          p_title: input.title,
          p_amount_paise: input.amountPaise,
          p_category: input.category,
          p_expense_date: input.expenseDate,
          p_payer_member_id: input.payerMemberId,
          p_split_type: input.splitType,
          p_is_fixed_cost: input.isFixedCost,
          p_admin_override: input.adminOverride,
          p_notes: input.notes,
          p_splits: input.splits,
        })
        if (error) throw error
        await refreshBundle()
      },

      async deleteExpense(expenseId) {
        const { error } = await supabase
          .from('expenses')
          .delete()
          .eq('id', expenseId)
          .eq('trip_id', tripId)
        if (error) throw error
        await refreshBundle()
      },

      async updateMemberRole(memberId, role) {
        const { error } = await supabase
          .from('trip_members')
          .update({ role })
          .eq('id', memberId)
          .eq('trip_id', tripId)
        if (error) throw error
        await refreshBundle()
      },

      async markMemberLeft(memberId, leftAt) {
        const { error } = await supabase
          .from('trip_members')
          .update({ left_at: leftAt })
          .eq('id', memberId)
          .eq('trip_id', tripId)
        if (error) throw error
        await refreshBundle()
      },

      async updateMemberJoinedAt(memberId, joinedAt) {
        const { error } = await supabase
          .from('trip_members')
          .update({ joined_at: joinedAt })
          .eq('id', memberId)
          .eq('trip_id', tripId)
        if (error) throw error
        await refreshBundle()
      },

      async addCompanionMember(displayName, joinedAt) {
        const { error } = await supabase.from('trip_members').insert({
          trip_id: tripId,
          user_id: null,
          display_name: displayName,
          role: 'member',
          joined_at: joinedAt,
        })
        if (error) throw error
        await refreshBundle()
      },

      async closeTrip() {
        const { error } = await supabase
          .from('trips')
          .update({
            status: 'closed',
            closed_at: new Date().toISOString(),
          })
          .eq('id', tripId)
        if (error) throw error
        await refreshBundle()
      },

      async reopenTrip() {
        const { error } = await supabase
          .from('trips')
          .update({
            status: 'active',
            closed_at: null,
          })
          .eq('id', tripId)
        if (error) throw error
        await refreshBundle()
      },
    }),
    [supabase, tripId, refreshBundle]
  )

  return (
    <TripWorkspace
      bundle={bundle}
      currentMember={currentMember}
      actions={actions}
      summaryHref={`/trips/${tripId}/summary`}
    />
  )
}
