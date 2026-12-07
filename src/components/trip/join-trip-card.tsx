'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowRight, Calendar, Loader2, MapPin, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'

export interface TripPreview {
  id: string
  name: string
  origin: string
  destination: string
  start_date: string
  end_date: string
  base_currency: string
  status: string
  member_count: number
}

interface JoinTripCardProps {
  code: string
  preview: TripPreview | null
  isAuthenticated: boolean
  defaultName: string
}

export function JoinTripCard({
  code,
  preview,
  isAuthenticated,
  defaultName,
}: JoinTripCardProps) {
  const router = useRouter()
  const [displayName, setDisplayName] = useState(defaultName)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const supabase = createClient()
      const { data: tripId, error: rpcError } = await supabase.rpc(
        'join_trip_by_code',
        {
          p_join_code: code,
          p_display_name: displayName.trim() || defaultName || 'Traveler',
        }
      )
      if (rpcError) throw rpcError
      router.push(`/trips/${tripId}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join trip.')
    } finally {
      setLoading(false)
    }
  }

  if (!preview) {
    return (
      <Card className="mx-auto max-w-md border-slate-200 bg-white">
        <CardHeader>
          <CardTitle>Trip Not Found</CardTitle>
          <CardDescription>
            We couldn&apos;t find an active trip for code{' '}
            <strong className="font-mono">{code}</strong>. Double-check the
            invite link with your Trip Admin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/trips">
            <Button variant="outline" className="w-full">
              Back to My Trips
            </Button>
          </Link>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="mx-auto max-w-md border-slate-200 bg-white shadow-sm">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <Badge variant="secondary">Join Code: {code}</Badge>
          <Badge
            className={
              preview.status === 'active'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 text-slate-700'
            }
          >
            {preview.status === 'active' ? 'Ongoing' : 'Closed'}
          </Badge>
        </div>
        <CardTitle className="pt-2 text-xl">{preview.name}</CardTitle>
        <CardDescription className="flex items-center gap-1.5">
          <MapPin className="size-3.5 text-teal-600" />
          {preview.origin} <ArrowRight className="size-3" /> {preview.destination}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Calendar className="size-3.5" />
            {preview.start_date} – {preview.end_date}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-slate-800">
            <Users className="size-3.5" />
            {preview.member_count} members
          </span>
        </div>

        <p className="text-xs text-slate-600">
          Your join date & time will be recorded automatically so you aren&apos;t
          charged for earlier expenses unless an Admin explicitly includes you.
        </p>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {isAuthenticated ? (
          <form onSubmit={handleJoin} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="member-name">Your Name on This Trip</Label>
              <Input
                id="member-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Neha"
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-teal-600 text-white hover:bg-teal-700"
              disabled={loading}
            >
              {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
              Join This Trip
            </Button>
          </form>
        ) : (
          <Link href={`/login?next=/join/${encodeURIComponent(code)}`}>
            <Button className="w-full bg-teal-600 text-white hover:bg-teal-700">
              Sign In / Sign Up to Join Trip
            </Button>
          </Link>
        )}
      </CardContent>
    </Card>
  )
}
