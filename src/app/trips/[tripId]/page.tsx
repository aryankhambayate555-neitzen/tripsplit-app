import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Navbar } from '@/components/layout/navbar'
import { LiveTripClient } from '@/components/trip/live-trip-client'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseConfig } from '@/lib/supabase/config'
import type { ExpenseRow, Trip, TripMember, TripStop } from '@/types/database'

async function TripDetailContent({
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
    redirect(`/login?next=/trips/${tripId}`)
  }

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

  if (!tripRes.data) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar userEmail={user.email} isSupabaseConfigured />
        <div className="mx-auto max-w-md px-4 py-12">
          <Card className="border-slate-200 bg-white">
            <CardHeader>
              <CardTitle>Trip Not Accessible</CardTitle>
              <CardDescription>
                This trip does not exist or you are not a member yet. Ask the
                Trip Admin for the invite link or join code.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/trips">
                <Button className="w-full">Back to My Trips</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar userEmail={user.email} isSupabaseConfigured />
      <LiveTripClient
        initialBundle={{
          trip: tripRes.data as Trip,
          members: (membersRes.data ?? []) as TripMember[],
          stops: (stopsRes.data ?? []) as TripStop[],
          expenses: (expensesRes.data ?? []) as ExpenseRow[],
        }}
        currentUserId={user.id}
      />
    </div>
  )
}

export default function TripDetailPage({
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
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <TripDetailContent params={params} />
    </Suspense>
  )
}
