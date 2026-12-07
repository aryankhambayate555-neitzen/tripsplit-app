'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { createClient } from '@/lib/supabase/client'
import { SUPPORTED_CURRENCIES } from '@/lib/money/format'
import type { TravelMode, Trip } from '@/types/database'

interface TripSummaryItem extends Trip {
  member_count?: number
  my_role?: 'admin' | 'member'
}

interface TripsDashboardProps {
  initialTrips: TripSummaryItem[]
  defaultDisplayName: string
}

export function TripsDashboard({
  initialTrips,
  defaultDisplayName,
}: TripsDashboardProps) {
  const router = useRouter()
  const [trips] = useState<TripSummaryItem[]>(initialTrips)
  const [createOpen, setCreateOpen] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [joinName, setJoinName] = useState(defaultDisplayName)
  const [joining, setJoining] = useState(false)
  const [creating, setCreating] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)

  // Create form state
  const [name, setName] = useState('')
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [startDate, setStartDate] = useState('2026-12-08')
  const [endDate, setEndDate] = useState('2026-12-12')
  const [currency, setCurrency] = useState('INR')
  const [initialMode, setInitialMode] = useState<TravelMode>('train')
  const [creatorName, setCreatorName] = useState(defaultDisplayName)

  async function handleCreateTrip(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setCreateError(null)

    if (endDate < startDate) {
      setCreateError('End date must be on or after the start date.')
      return
    }

    setCreating(true)
    try {
      const supabase = createClient()
      const { data: tripId, error: rpcError } = await supabase.rpc(
        'create_trip_with_defaults',
        {
          p_name: name,
          p_origin: origin,
          p_destination: destination,
          p_start_date: startDate,
          p_end_date: endDate,
          p_base_currency: currency,
          p_creator_name: creatorName,
          p_initial_mode: initialMode,
        }
      )
      if (rpcError) throw rpcError
      setCreateOpen(false)
      router.push(`/trips/${tripId}`)
      router.refresh()
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Could not create trip.')
    } finally {
      setCreating(false)
    }
  }

  async function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault()
    if (!joinCode.trim()) return
    setError(null)
    setJoining(true)

    try {
      const supabase = createClient()
      const { data: tripId, error: rpcError } = await supabase.rpc(
        'join_trip_by_code',
        {
          p_join_code: joinCode.trim().toUpperCase(),
          p_display_name: joinName.trim() || defaultDisplayName,
        }
      )
      if (rpcError) throw rpcError
      router.push(`/trips/${tripId}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join trip.')
    } finally {
      setJoining(false)
    }
  }

  async function handleSeedSampleTrip() {
    setError(null)
    setSeeding(true)
    try {
      const supabase = createClient()
      const { data: tripId, error: createErr } = await supabase.rpc(
        'create_trip_with_defaults',
        {
          p_name: 'Rajasthan Sample Trip',
          p_origin: 'Delhi',
          p_destination: 'Udaipur',
          p_start_date: '2026-12-01',
          p_end_date: '2026-12-06',
          p_base_currency: 'INR',
          p_creator_name: defaultDisplayName || 'Aman',
          p_initial_mode: 'train',
        }
      )
      if (createErr) throw createErr

      // Insert Jaipur & Pushkar intermediate stops
      await supabase.rpc('insert_trip_stop_at', {
        p_trip_id: tripId,
        p_name: 'Jaipur',
        p_position: 1,
        p_stay_duration_minutes: 2760,
        p_notes: 'Amber Fort & Chokhi Dhani',
        p_travel_mode_to_next: 'car',
      })
      await supabase.rpc('insert_trip_stop_at', {
        p_trip_id: tripId,
        p_name: 'Pushkar',
        p_position: 2,
        p_stay_duration_minutes: 2355,
        p_notes: 'Sunset at Savitri Hill',
        p_travel_mode_to_next: 'bus',
      })

      router.push(`/trips/${tripId}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create sample trip.')
    } finally {
      setSeeding(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-8">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Your Trips
          </h1>
          <p className="text-sm text-slate-600">
            Create a trip to invite friends, or join an ongoing trip with a code.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSeedSampleTrip}
            disabled={seeding}
            className="gap-1.5"
          >
            {seeding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Sparkles className="size-4 text-teal-600" />
            )}
            Seed Rajasthan Trip
          </Button>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger
              render={
                <Button
                  size="sm"
                  className="gap-1.5 bg-teal-600 text-white hover:bg-teal-700"
                />
              }
            >
              <Plus className="size-4" />
              New Trip
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create a New Trip</DialogTitle>
                <DialogDescription>
                  You will be the Trip Admin and get a shareable join code right
                  away.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreateTrip} className="space-y-3 pt-2">
                {createError && (
                  <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{createError}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="trip-name">Trip Name</Label>
                  <Input
                    id="trip-name"
                    placeholder="e.g. Rajasthan Winter Trip"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="origin">Origin</Label>
                    <Input
                      id="origin"
                      placeholder="e.g. Delhi"
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="destination">Destination</Label>
                    <Input
                      id="destination"
                      placeholder="e.g. Udaipur"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="start-date">Start Date</Label>
                    <Input
                      id="start-date"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="end-date">End Date</Label>
                    <Input
                      id="end-date"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Base Currency</Label>
                    <Select
                      value={currency}
                      onValueChange={(val) => val && setCurrency(val)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SUPPORTED_CURRENCIES.map((c) => (
                          <SelectItem key={c.code} value={c.code}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Initial Travel Mode</Label>
                    <Select
                      value={initialMode}
                      onValueChange={(val) =>
                        val && setInitialMode(val as TravelMode)
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="car">Car / Cab</SelectItem>
                        <SelectItem value="train">Train</SelectItem>
                        <SelectItem value="bus">Bus</SelectItem>
                        <SelectItem value="flight">Flight</SelectItem>
                        <SelectItem value="bike">Bike / Two-wheeler</SelectItem>
                        <SelectItem value="walking">Walking</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="creator-name">Your Display Name</Label>
                  <Input
                    id="creator-name"
                    placeholder="e.g. Aman"
                    value={creatorName}
                    onChange={(e) => setCreatorName(e.target.value)}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full bg-teal-600 text-white hover:bg-teal-700"
                  disabled={creating}
                >
                  {creating && <Loader2 className="mr-2 size-4 animate-spin" />}
                  Create Trip
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Join via code card */}
      <Card className="border-slate-200 bg-white">
        <CardContent className="pt-5">
          <form
            onSubmit={handleJoinByCode}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="join-code" className="flex items-center gap-1.5">
                <Ticket className="size-3.5 text-teal-600" />
                Join an existing trip with a code
              </Label>
              <Input
                id="join-code"
                placeholder="Enter 6-character code (e.g. A7K9P2)"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="uppercase tracking-wider"
              />
            </div>

            <div className="sm:w-48 space-y-1.5">
              <Label htmlFor="join-name">Your Name</Label>
              <Input
                id="join-name"
                placeholder="Your name"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              variant="outline"
              disabled={joining || !joinCode.trim()}
              className="sm:w-auto"
            >
              {joining && <Loader2 className="mr-2 size-4 animate-spin" />}
              Join Trip
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Trips list */}
      {trips.length === 0 ? (
        <Card className="border-dashed border-slate-300 bg-white/80">
          <CardHeader className="text-center">
            <CardTitle className="text-lg">No trips yet</CardTitle>
            <CardDescription>
              Create your first group trip, join one with a friend&apos;s code,
              or click <strong>Seed Rajasthan Trip</strong> above to test with
              sample stops right away.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center pb-6">
            <Link href="/demo">
              <Button variant="outline" size="sm" className="gap-1.5">
                <Sparkles className="size-3.5 text-teal-600" />
                Or open the No-Login Demo Trip
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {trips.map((trip) => (
            <Link key={trip.id} href={`/trips/${trip.id}`}>
              <Card className="h-full border-slate-200 bg-white transition-all hover:border-teal-300 hover:shadow-sm">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg text-slate-900">
                      {trip.name}
                    </CardTitle>
                    <div className="flex items-center gap-1.5">
                      {trip.my_role === 'admin' && (
                        <Badge variant="secondary" className="text-xs">
                          Admin
                        </Badge>
                      )}
                      <Badge
                        variant={
                          trip.status === 'closed' ? 'outline' : 'default'
                        }
                        className={
                          trip.status === 'active'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600'
                        }
                      >
                        {trip.status === 'active' ? 'Active' : 'Closed'}
                      </Badge>
                    </div>
                  </div>
                  <CardDescription className="flex items-center gap-1.5 text-slate-600">
                    <MapPin className="size-3.5 text-teal-600" />
                    {trip.origin} <ArrowRight className="size-3" />{' '}
                    {trip.destination}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="size-3.5" />
                    {trip.start_date} to {trip.end_date}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Users className="size-3.5" />
                    {trip.member_count ?? 1} · Code: {trip.join_code}
                  </span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
