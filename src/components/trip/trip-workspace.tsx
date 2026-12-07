'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  Copy,
  Lock,
  LockOpen,
  MapPin,
  ReceiptIndianRupee,
  RotateCcw,
  Share2,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RoutePlanner } from '@/components/route/route-planner'
import { ExpensesPanel } from '@/components/expenses/expenses-panel'
import { MembersPanel } from '@/components/trip/members-panel'
import { TripSummaryView } from '@/components/summary/trip-summary-view'
import type { TripActions } from '@/lib/trip-actions'
import type { TripBundle, TripMember } from '@/types/database'

interface TripWorkspaceProps {
  bundle: TripBundle
  currentMember: TripMember | null
  actions: TripActions
  isDemo?: boolean
  onResetDemo?: () => void
  onSwitchDemoMember?: (memberId: string) => void
  summaryHref?: string
}

export function TripWorkspace({
  bundle,
  currentMember,
  actions,
  isDemo = false,
  onResetDemo,
  onSwitchDemoMember,
  summaryHref,
}: TripWorkspaceProps) {
  const { trip, members, stops, expenses } = bundle
  const isClosed = trip.status === 'closed'
  const isAdmin = currentMember?.role === 'admin'

  const [activeTab, setActiveTab] = useState<string>(
    isClosed ? 'summary' : 'route'
  )
  const [error, setError] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [togglingStatus, setTogglingStatus] = useState(false)

  async function handleCopyInvite() {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : ''
    const url = `${origin}/join/${trip.join_code}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      setError(`Share this invite code with friends: ${trip.join_code}`)
    }
  }

  async function handleToggleTripStatus() {
    setError(null)
    setTogglingStatus(true)
    try {
      if (isClosed) {
        await actions.reopenTrip()
      } else {
        await actions.closeTrip()
        setActiveTab('summary')
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not update trip status.'
      )
    } finally {
      setTogglingStatus(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:py-7">
      {/* Top Demo Banner if in /demo */}
      {isDemo && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/90 p-3.5 text-sm text-teal-950 sm:flex-row sm:items-center">
          <div>
            <strong>Interactive Demo Mode (Rajasthan Trip):</strong> Try adding
            a stop between cities, adding a Day 4 expense, or clicking{' '}
            <strong>Close Trip</strong> to see the minimized settlement!
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onSwitchDemoMember && (
              <select
                aria-label="Act as demo member"
                value={currentMember?.id ?? ''}
                onChange={(e) => onSwitchDemoMember(e.target.value)}
                className="h-8 rounded-md border border-teal-300 bg-white px-2 text-xs font-medium text-slate-800"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    Acting as: {m.display_name} ({m.role})
                  </option>
                ))}
              </select>
            )}
            {onResetDemo && (
              <Button
                variant="outline"
                size="xs"
                onClick={onResetDemo}
                className="gap-1 bg-white"
              >
                <RotateCcw className="size-3" />
                Reset Demo
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Trip Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={isDemo ? '/' : '/trips'}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                <ArrowLeft className="size-3.5" />
                {isDemo ? 'Home' : 'All Trips'}
              </Link>
              <span className="text-slate-300">·</span>
              <Badge
                className={
                  isClosed
                    ? 'bg-slate-200 text-slate-800'
                    : 'bg-emerald-600 text-white'
                }
              >
                {isClosed ? 'Closed' : 'Active Trip'}
              </Badge>
              <Badge variant="outline" className="font-mono text-xs">
                {trip.base_currency}
              </Badge>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {trip.name}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4 text-teal-600" />
                {trip.origin} <ArrowRight className="size-3.5" />{' '}
                {trip.destination}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-4 text-slate-400" />
                {trip.start_date} to {trip.end_date}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isDemo && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyInvite}
                className="gap-1.5"
              >
                {copiedLink ? (
                  <Check className="size-4 text-emerald-600" />
                ) : (
                  <Share2 className="size-4 text-teal-600" />
                )}
                {copiedLink
                  ? 'Invite Link Copied!'
                  : `Invite (${trip.join_code})`}
                {!copiedLink && <Copy className="size-3 text-slate-400" />}
              </Button>
            )}

            {summaryHref && (
              <Link href={summaryHref}>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <BarChart3 className="size-4" />
                  Full Report
                </Button>
              </Link>
            )}

            {isAdmin && (
              <Button
                size="sm"
                variant={isClosed ? 'outline' : 'default'}
                disabled={togglingStatus}
                onClick={handleToggleTripStatus}
                className={
                  isClosed
                    ? 'gap-1.5'
                    : 'gap-1.5 bg-slate-900 text-white hover:bg-slate-800'
                }
              >
                {isClosed ? (
                  <LockOpen className="size-4" />
                ) : (
                  <Lock className="size-4" />
                )}
                {isClosed ? 'Reopen Trip' : 'Close Trip & Settle'}
              </Button>
            )}
          </div>
        </div>
      </div>

      {isClosed && (
        <Alert>
          <Lock className="size-4" />
          <AlertTitle>This trip is closed</AlertTitle>
          <AlertDescription>
            Route and expense editing are locked so settlement numbers stay
            consistent.{' '}
            {isAdmin
              ? 'As Admin, you can click Reopen Trip anytime if you need to make an adjustment.'
              : 'Ask your Trip Admin to reopen if anything needs changing.'}
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription className="flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs underline"
            >
              Dismiss
            </button>
          </AlertDescription>
        </Alert>
      )}

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4 bg-slate-200/70 p-1 h-auto">
          <TabsTrigger value="route" className="gap-1.5 py-2 text-xs sm:text-sm">
            <MapPin className="size-3.5" />
            <span>Route</span>
          </TabsTrigger>
          <TabsTrigger
            value="expenses"
            className="gap-1.5 py-2 text-xs sm:text-sm"
          >
            <ReceiptIndianRupee className="size-3.5" />
            <span>Expenses</span>
          </TabsTrigger>
          <TabsTrigger
            value="members"
            className="gap-1.5 py-2 text-xs sm:text-sm"
          >
            <Users className="size-3.5" />
            <span>Members</span>
          </TabsTrigger>
          <TabsTrigger
            value="summary"
            className="gap-1.5 py-2 text-xs sm:text-sm"
          >
            <BarChart3 className="size-3.5" />
            <span>Settle</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="route">
          <RoutePlanner
            stops={stops}
            isClosed={isClosed}
            actions={actions}
            onError={setError}
          />
        </TabsContent>

        <TabsContent value="expenses">
          <ExpensesPanel
            currency={trip.base_currency}
            tripStartDate={trip.start_date}
            tripEndDate={trip.end_date}
            members={members}
            currentMember={currentMember}
            expenses={expenses}
            isClosed={isClosed}
            actions={actions}
            onError={setError}
          />
        </TabsContent>

        <TabsContent value="members">
          <MembersPanel
            members={members}
            currentMember={currentMember}
            tripStartDate={trip.start_date}
            isClosed={isClosed}
            actions={actions}
            onError={setError}
          />
        </TabsContent>

        <TabsContent value="summary">
          <TripSummaryView
            tripName={trip.name}
            currency={trip.base_currency}
            status={trip.status}
            members={members}
            expenses={expenses}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
