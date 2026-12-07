import { Suspense } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  MapPin,
  ReceiptIndianRupee,
  Sparkles,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Navbar } from '@/components/layout/navbar'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseConfig } from '@/lib/supabase/config'

async function NavbarWithAuth() {
  const { isConfigured } = getSupabaseConfig()
  const supabase = await createClient()
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } }

  return <Navbar userEmail={user?.email} isSupabaseConfigured={isConfigured} />
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<Navbar />}>
        <NavbarWithAuth />
      </Suspense>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-5xl px-4 pt-10 pb-12 sm:pt-16">
          <div className="mx-auto max-w-3xl text-center">
            <Badge
              variant="secondary"
              className="mb-4 border border-teal-200 bg-teal-50 px-3 py-1 text-teal-800"
            >
              TripSplit • Collaborative Multi-Stop Trip Planner &amp; Settlement
            </Badge>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Plan every stop together.{' '}
              <span className="text-teal-600">Settle every rupee fairly.</span>
            </h1>

            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              Build a shared multi-stop route with travel modes, handle friends
              who join mid-trip or leave early, track expenses in exact paise,
              and close the trip with the fewest possible transfers.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/trips" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="h-11 w-full gap-2 bg-teal-600 px-6 text-base text-white hover:bg-teal-700 sm:w-auto"
                >
                  Create a trip
                  <ArrowRight className="size-4" />
                </Button>
              </Link>

              <Link href="/demo" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 w-full gap-2 px-6 text-base sm:w-auto"
                >
                  <Sparkles className="size-4" />
                  Try Interactive Rajasthan Demo
                </Button>
              </Link>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Demo Trip loads instantly with no sign-up required. Create an account
              anytime for live multi-user sync.
            </p>
          </div>

          {/* Feature Grid */}
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-slate-200 bg-white">
              <CardContent className="pt-5">
                <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <MapPin className="size-5" />
                </div>
                <h2 className="font-semibold text-slate-900">
                  Unlimited Stops & Modes
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Insert stops between existing cities, reorder anytime, and pick
                  train, cab, bus, flight, bike, or walk per leg.
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white">
              <CardContent className="pt-5">
                <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <Users className="size-5" />
                </div>
                <h2 className="font-semibold text-slate-900">
                  Late Joiners & Early Exits
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Day 4 joiners are never auto-charged for Day 1–3 bills unless
                  an Admin explicitly overrides it.
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white">
              <CardContent className="pt-5">
                <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <ReceiptIndianRupee className="size-5" />
                </div>
                <h2 className="font-semibold text-slate-900">
                  Exact Paise Math
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Equal or exact splits stored as integer paise so odd totals
                  like ₹100 ÷ 3 never lose a single paisa.
                </p>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white">
              <CardContent className="pt-5">
                <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                  <BarChart3 className="size-5" />
                </div>
                <h2 className="font-semibold text-slate-900">
                  Charts & Smart Settlement
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Close the trip for category & day-wise charts, paid vs.
                  consumed totals, and simplified transfers.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Sample Checkpoints */}
          <Card className="mt-8 border-slate-200 bg-white">
            <CardContent className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <CheckCircle2 className="size-4 text-teal-600" />
                  Ready for live group collaboration
                </div>
                <p className="text-sm text-slate-600">
                  Share a 6-character join code or link. Updates sync across
                  everyone&apos;s phone in real time.
                </p>
              </div>
              <Link href="/demo" className="shrink-0">
                <Button variant="outline" size="sm" className="gap-1.5">
                  Explore Demo Trip
                  <ArrowRight className="size-3.5" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}
