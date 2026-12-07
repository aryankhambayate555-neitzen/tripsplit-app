'use client'

import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Bike,
  Bus,
  Car,
  Clock,
  Edit3,
  Footprints,
  Loader2,
  MapPin,
  Plane,
  Plus,
  Train,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { TRAVEL_MODES, type StopInput, type TripActions } from '@/lib/trip-actions'
import type { TravelMode, TripStop } from '@/types/database'

interface RoutePlannerProps {
  stops: TripStop[]
  isClosed: boolean
  actions: TripActions
  onError: (msg: string) => void
}

function ModeIcon({ mode }: { mode: TravelMode }) {
  switch (mode) {
    case 'train':
      return <Train className="size-3.5" />
    case 'bus':
      return <Bus className="size-3.5" />
    case 'flight':
      return <Plane className="size-3.5" />
    case 'bike':
      return <Bike className="size-3.5" />
    case 'walking':
      return <Footprints className="size-3.5" />
    case 'car':
    default:
      return <Car className="size-3.5" />
  }
}

function formatDuration(minutes: number | null): string | null {
  if (minutes === null || minutes <= 0) return null
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0) parts.push(`${hours}h`)
  if (mins > 0) parts.push(`${mins}m`)
  return parts.join(' ') || null
}

function toDatetimeLocalValue(isoOrLocal: string | null): string {
  if (!isoOrLocal) return ''
  // Already YYYY-MM-DDTHH:mm
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(isoOrLocal)) return isoOrLocal
  const d = new Date(isoOrLocal)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`
}

function formatDisplayDateTime(value: string | null): string | null {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function RoutePlanner({
  stops,
  isClosed,
  actions,
  onError,
}: RoutePlannerProps) {
  const sortedStops = [...stops].sort((a, b) => a.stop_order - b.stop_order)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingStop, setEditingStop] = useState<TripStop | null>(null)
  const [insertPosition, setInsertPosition] = useState<number>(1)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Form state
  const [name, setName] = useState('')
  const [arrivalAt, setArrivalAt] = useState('')
  const [departureAt, setDepartureAt] = useState('')
  const [stayHours, setStayHours] = useState('')
  const [notes, setNotes] = useState('')
  const [modeToNext, setModeToNext] = useState<TravelMode>('car')

  function openAddModal(position: number) {
    setEditingStop(null)
    setInsertPosition(position)
    setName('')
    setArrivalAt('')
    setDepartureAt('')
    setStayHours('')
    setNotes('')
    setModeToNext('car')
    setDialogOpen(true)
  }

  function openEditModal(stop: TripStop) {
    setEditingStop(stop)
    setName(stop.name)
    setArrivalAt(toDatetimeLocalValue(stop.arrival_at))
    setDepartureAt(toDatetimeLocalValue(stop.departure_at))
    setStayHours(
      stop.stay_duration_minutes !== null
        ? String(Math.round((stop.stay_duration_minutes / 60) * 10) / 10)
        : ''
    )
    setNotes(stop.notes || '')
    setModeToNext(stop.travel_mode_to_next ?? 'car')
    setDialogOpen(true)
  }

  function computeMinutes(): number | null {
    if (stayHours.trim() !== '') {
      const hrs = Number(stayHours)
      if (!Number.isNaN(hrs) && hrs >= 0) return Math.round(hrs * 60)
    }
    if (arrivalAt && departureAt) {
      const diff = Date.parse(departureAt) - Date.parse(arrivalAt)
      if (diff > 0) return Math.round(diff / 60000)
    }
    return null
  }

  async function handleSaveStop(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      const payload: StopInput = {
        name: name.trim(),
        arrival_at: arrivalAt || null,
        departure_at: departureAt || null,
        stay_duration_minutes: computeMinutes(),
        notes: notes.trim(),
        travel_mode_to_next:
          editingStop &&
          editingStop.stop_order === sortedStops[sortedStops.length - 1]?.stop_order
            ? null
            : modeToNext,
      }

      if (editingStop) {
        await actions.updateStop(editingStop.id, payload)
      } else {
        await actions.insertStopAt(insertPosition, payload)
      }
      setDialogOpen(false)
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save stop.')
    } finally {
      setSaving(false)
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= sortedStops.length) return
    const nextOrder = [...sortedStops]
    const [moved] = nextOrder.splice(index, 1)
    nextOrder.splice(target, 0, moved)

    setBusyId(moved.id)
    try {
      await actions.reorderStops(nextOrder.map((s) => s.id))
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to reorder stops.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(stop: TripStop) {
    if (sortedStops.length <= 2) {
      onError('A trip needs at least an origin and a destination.')
      return
    }
    setBusyId(stop.id)
    try {
      await actions.deleteStop(stop.id)
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete stop.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleModeChange(stopId: string, mode: TravelMode) {
    setBusyId(stopId)
    try {
      await actions.updateTravelMode(stopId, mode)
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update travel mode.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Multi-Stop Route ({sortedStops.length} stops)
          </h2>
          <p className="text-sm text-slate-600">
            Edit stops, insert new places between any two cities, or switch
            travel modes per leg.
          </p>
        </div>

        {!isClosed && (
          <Button
            size="sm"
            onClick={() => openAddModal(Math.max(1, sortedStops.length - 1))}
            className="gap-1.5 bg-teal-600 text-white hover:bg-teal-700"
          >
            <Plus className="size-4" />
            Add Stop
          </Button>
        )}
      </div>

      {sortedStops.length === 0 ? (
        <Card className="border-dashed border-slate-300 bg-white">
          <CardContent className="py-10 text-center text-sm text-slate-500">
            No stops yet. Click <strong>Add Stop</strong> to start planning your
            route.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {sortedStops.map((stop, idx) => {
            const isFirst = idx === 0
            const isLast = idx === sortedStops.length - 1
            const durationText = formatDuration(stop.stay_duration_minutes)
            const arrText = formatDisplayDateTime(stop.arrival_at)
            const depText = formatDisplayDateTime(stop.departure_at)
            const isBusy = busyId === stop.id

            return (
              <div key={stop.id} className="space-y-2">
                <Card className="border-slate-200 bg-white">
                  <CardContent className="py-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            isFirst
                              ? 'bg-teal-600 text-white'
                              : isLast
                                ? 'bg-slate-900 text-white'
                                : 'bg-teal-50 text-teal-700 ring-1 ring-teal-200'
                          }`}
                        >
                          {isFirst ? 'A' : isLast ? 'B' : idx}
                        </div>

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-slate-900">
                              {stop.name}
                            </h3>
                            <Badge variant="outline" className="text-[11px]">
                              {isFirst
                                ? 'Origin'
                                : isLast
                                  ? 'Destination'
                                  : `Stop ${idx}`}
                            </Badge>
                            {durationText && (
                              <Badge
                                variant="secondary"
                                className="gap-1 bg-amber-50 text-amber-800"
                              >
                                <Clock className="size-3" />
                                Stay {durationText}
                              </Badge>
                            )}
                          </div>

                          {(arrText || depText) && (
                            <p className="text-xs text-slate-500">
                              {arrText && <span>Arrive: {arrText}</span>}
                              {arrText && depText && <span> · </span>}
                              {depText && <span>Depart: {depText}</span>}
                            </p>
                          )}

                          {stop.notes && (
                            <p className="text-sm text-slate-600">{stop.notes}</p>
                          )}
                        </div>
                      </div>

                      {!isClosed && (
                        <div className="flex items-center gap-1 self-end sm:self-start">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleMove(idx, -1)}
                            disabled={isFirst || isBusy}
                            title="Move earlier"
                            aria-label="Move stop earlier"
                          >
                            <ArrowUp className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleMove(idx, 1)}
                            disabled={isLast || isBusy}
                            title="Move later"
                            aria-label="Move stop later"
                          >
                            <ArrowDown className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditModal(stop)}
                            disabled={isBusy}
                            title="Edit stop"
                            aria-label="Edit stop"
                          >
                            <Edit3 className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleDelete(stop)}
                            disabled={sortedStops.length <= 2 || isBusy}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            title="Remove stop"
                            aria-label="Remove stop"
                          >
                            {isBusy ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <Trash2 className="size-4" />
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Connector & Travel Mode between consecutive stops */}
                {!isLast && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pl-4 sm:pl-6">
                    <div className="flex items-center gap-2 border-l-2 border-dashed border-teal-300 py-1.5 pl-4">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <MapPin className="size-3 text-teal-600" />
                        To {sortedStops[idx + 1].name}:
                      </span>

                      {isClosed ? (
                        <Badge variant="secondary" className="gap-1">
                          <ModeIcon mode={stop.travel_mode_to_next ?? 'car'} />
                          {TRAVEL_MODES.find(
                            (m) => m.value === (stop.travel_mode_to_next ?? 'car')
                          )?.label ?? 'Car / Cab'}
                        </Badge>
                      ) : (
                        <Select
                          value={stop.travel_mode_to_next ?? 'car'}
                          onValueChange={(val) =>
                            val && handleModeChange(stop.id, val as TravelMode)
                          }
                          disabled={isBusy}
                        >
                          <SelectTrigger
                            size="sm"
                            className="h-7 bg-white text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {TRAVEL_MODES.map((m) => (
                              <SelectItem key={m.value} value={m.value}>
                                <span className="inline-flex items-center gap-1.5">
                                  <ModeIcon mode={m.value} />
                                  {m.label}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>

                    {!isClosed && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => openAddModal(idx + 1)}
                        className="gap-1 text-teal-700 hover:bg-teal-50"
                      >
                        <Plus className="size-3" />
                        Insert stop here
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Stop Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingStop ? `Edit ${editingStop.name}` : 'Add Route Stop'}
            </DialogTitle>
            <DialogDescription>
              {editingStop
                ? 'Update timings, stay duration, or notes for this stop.'
                : 'Insert a new destination into your shared route.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveStop} className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="stop-name">City / Stop Name</Label>
              <Input
                id="stop-name"
                placeholder="e.g. Ajmer"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="arrival">Arrival (optional)</Label>
                <Input
                  id="arrival"
                  type="datetime-local"
                  value={arrivalAt}
                  onChange={(e) => setArrivalAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="departure">Departure (optional)</Label>
                <Input
                  id="departure"
                  type="datetime-local"
                  value={departureAt}
                  onChange={(e) => setDepartureAt(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="stay-hours">Stay Duration (hours)</Label>
                <Input
                  id="stay-hours"
                  type="number"
                  step="0.5"
                  min="0"
                  placeholder="Auto or e.g. 5"
                  value={stayHours}
                  onChange={(e) => setStayHours(e.target.value)}
                />
              </div>

              {(!editingStop ||
                editingStop.stop_order !==
                  sortedStops[sortedStops.length - 1]?.stop_order) && (
                <div className="space-y-1.5">
                  <Label>Travel Mode to Next Stop</Label>
                  <Select
                    value={modeToNext}
                    onValueChange={(val) => val && setModeToNext(val as TravelMode)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TRAVEL_MODES.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="stop-notes">Notes (places, stays, tips)</Label>
              <Textarea
                id="stop-notes"
                rows={2}
                placeholder="e.g. Quick lunch stop & Ana Sagar Lake"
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
              {editingStop ? 'Save Changes' : 'Add Stop to Route'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
