import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AlertCircle, Sparkles } from 'lucide-react'
import { Navbar } from '@/components/layout/navbar'
import { TripsDashboard } from '@/components/trip/trips-dashboard'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseConfig } from '@/lib/supabase/config'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Trip } from '@/types/database'

async function TripsContent() {
  const { isConfigured } = getSupabaseConfig()
  const supabase = await createClient()

  if (!isConfigured || !supabase) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar isSupabaseConfigured={false} />
        <div className="mx-auto max-w-xl px-4 py-12 space-y-4">
          <Alert>
            <AlertCircle className="size-4" />
            <AlertTitle>Supabase is not configured yet</AlertTitle>
            <AlertDescription>
              Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{' '}
              <code>.env.local</code> and run the SQL migration to save trips in
              Postgres.
            </AlertDescription>
          </Alert>
          <Link href="/demo">
            <Button className="gap-2 bg-teal-600 text-white hover:bg-teal-700">
              <Sparkles className="size-4" />
              Open Interactive Demo Trip Instead
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login?next=/trips')
  }

  const { data: memberships } = await supabase
    .from('trip_members')
    .select('trip_id, role, trips(*)')
    .eq('user_id', user.id)

  const tripsList: (Trip & {
    member_count?: number
    my_role?: 'admin' | 'member'
  })[] = []

  if (memberships) {
    for (const m of memberships) {
      const tripData = Array.isArray(m.trips) ? m.trips[0] : m.trips
      if (tripData) {
        const { count } = await supabase
          .from('trip_members')
          .select('*', { count: 'exact', head: true })
          .eq('trip_id', tripData.id)

        tripsList.push({
          ...(tripData as Trip),
          my_role: m.role as 'admin' | 'member',
          member_count: count ?? 1,
        })
      }
    }
  }

  tripsList.sort((a, b) => b.created_at.localeCompare(a.created_at))

  const defaultDisplayName =
    (user.user_metadata?.display_name as string | undefined) ||
    user.email?.split('@')[0] ||
    'Traveler'

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar userEmail={user.email} isSupabaseConfigured />
      <TripsDashboard
        initialTrips={tripsList}
        defaultDisplayName={defaultDisplayName}
      />
    </div>
  )
}

export default function TripsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50">
          <Navbar />
          <div className="mx-auto max-w-5xl space-y-4 px-4 py-8">
            <Skeleton className="h-12 w-64 rounded-lg" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-36 w-full rounded-xl" />
              <Skeleton className="h-36 w-full rounded-xl" />
            </div>
          </div>
        </div>
      }
    >
      <TripsContent />
    </Suspense>
  )
}
