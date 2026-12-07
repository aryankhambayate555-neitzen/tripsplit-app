import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Navbar } from '@/components/layout/navbar'
import { TripSummaryView } from '@/components/summary/trip-summary-view'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseConfig } from '@/lib/supabase/config'
import type { ExpenseRow, Trip, TripMember } from '@/types/database'

async function TripSummaryContent({
  params,
}: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const { isConfigured } = getSupabaseConfig()
  const supabase = await createClient()

  if (!isConfigured || !supabase) {
    redirect('/demo')
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/login?next=/trips/${tripId}/summary`)
  }

  const [tripRes, membersRes, expensesRes] = await Promise.all([
    supabase.from('trips').select('*').eq('id', tripId).single(),
    supabase
      .from('trip_members')
      .select('*')
      .eq('trip_id', tripId)
      .order('joined_at', { ascending: true }),
    supabase
      .from('expenses')
      .select('*, expense_splits(*)')
      .eq('trip_id', tripId)
      .order('expense_date', { ascending: false }),
  ])

  if (!tripRes.data) {
    redirect('/trips')
  }

  const trip = tripRes.data as Trip

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar userEmail={user.email} isSupabaseConfigured />
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href={`/trips/${tripId}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="size-3.5" />
              Back to Trip Workspace
            </Link>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {trip.name} — End-of-Trip Report
            </h1>
          </div>

          <Link href={`/trips/${tripId}`}>
            <Button variant="outline" size="sm">
              Open Workspace
            </Button>
          </Link>
        </div>

        <TripSummaryView
          tripName={trip.name}
          currency={trip.base_currency}
          status={trip.status}
          members={(membersRes.data ?? []) as TripMember[]}
          expenses={(expensesRes.data ?? []) as ExpenseRow[]}
        />
      </div>
    </div>
  )
}

export default function TripSummaryPage({
  params,
}: {
  params: Promise<{ tripId: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50">
          <Navbar />
          <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <TripSummaryContent params={params} />
    </Suspense>
  )
}
