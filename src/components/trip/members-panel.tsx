'use client'

import { useState } from 'react'
import {
  CalendarClock,
  Crown,
  Loader2,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toDateOnly } from '@/lib/money/split'
import type { TripActions } from '@/lib/trip-actions'
import type { TripMember } from '@/types/database'

interface MembersPanelProps {
  members: TripMember[]
  currentMember: TripMember | null
  tripStartDate: string
  isClosed: boolean
  actions: TripActions
  onError: (msg: string) => void
}

export function MembersPanel({
  members,
  currentMember,
  tripStartDate,
  isClosed,
  actions,
  onError,
}: MembersPanelProps) {
  const isAdmin = currentMember?.role === 'admin'
  const adminCount = members.filter((m) => m.role === 'admin').length

  const [busyId, setBusyId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [newJoinedDate, setNewJoinedDate] = useState(
    new Date().toISOString().slice(0, 10)
  )
  const [adding, setAdding] = useState(false)

  async function handleRoleToggle(member: TripMember) {
    if (member.role === 'admin' && adminCount <= 1) {
      onError('A trip must have at least one Admin.')
      return
    }
    setBusyId(member.id)
    try {
      await actions.updateMemberRole(
        member.id,
        member.role === 'admin' ? 'member' : 'admin'
      )
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update role.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleToggleLeft(member: TripMember) {
    setBusyId(member.id)
    try {
      const nextLeftAt = member.left_at ? null : new Date().toISOString()
      await actions.markMemberLeft(member.id, nextLeftAt)
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Failed to update member status.'
      )
    } finally {
      setBusyId(null)
    }
  }

  async function handleJoinDateChange(memberId: string, dateVal: string) {
    if (!dateVal) return
    setBusyId(memberId)
    try {
      await actions.updateMemberJoinedAt(memberId, `${dateVal}T09:00:00.000Z`)
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Failed to update join date.'
      )
    } finally {
      setBusyId(null)
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    setAdding(true)
    try {
      const dateStr = newJoinedDate || tripStartDate
      await actions.addCompanionMember(
        newName.trim(),
        `${dateStr}T09:00:00.000Z`
      )
      setNewName('')
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to add member.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="border-slate-200 bg-white">
        <CardHeader>
          <CardTitle className="text-lg">
            Trip Members ({members.length})
          </CardTitle>
          <CardDescription>
            Join dates control which expenses a member is automatically split
            into. Admins can mark someone as left or adjust roles.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {members.map((member) => {
            const isBusy = busyId === member.id
            const joinDate = toDateOnly(member.joined_at)
            const leftDate = member.left_at ? toDateOnly(member.left_at) : null

            return (
              <div
                key={member.id}
                className="flex flex-col justify-between gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {member.display_name}
                    </span>
                    {currentMember?.id === member.id && (
                      <Badge variant="outline" className="text-[10px]">
                        You
                      </Badge>
                    )}
                    <Badge
                      variant={member.role === 'admin' ? 'default' : 'secondary'}
                      className={
                        member.role === 'admin'
                          ? 'gap-1 bg-teal-600 text-white'
                          : ''
                      }
                    >
                      {member.role === 'admin' && <Crown className="size-3" />}
                      {member.role === 'admin' ? 'Admin' : 'Member'}
                    </Badge>
                    {leftDate ? (
                      <Badge
                        variant="outline"
                        className="border-rose-200 bg-rose-50 text-rose-700"
                      >
                        Left {leftDate}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-emerald-200 bg-emerald-50 text-emerald-700"
                      >
                        Active
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="size-3.5" />
                      Joined: {joinDate}
                    </span>
                    {isAdmin && !isClosed && (
                      <label className="inline-flex items-center gap-1">
                        <span className="text-slate-400">· Edit join date:</span>
                        <input
                          type="date"
                          value={joinDate}
                          disabled={isBusy}
                          onChange={(e) =>
                            handleJoinDateChange(member.id, e.target.value)
                          }
                          className="rounded border border-slate-200 px-1.5 py-0.5 text-xs text-slate-700"
                        />
                      </label>
                    )}
                  </div>
                </div>

                {isAdmin && !isClosed && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={isBusy}
                      onClick={() => handleRoleToggle(member)}
                    >
                      {member.role === 'admin' ? 'Make Member' : 'Make Admin'}
                    </Button>

                    <Button
                      variant={leftDate ? 'outline' : 'destructive'}
                      size="xs"
                      disabled={isBusy}
                      onClick={() => handleToggleLeft(member)}
                      className="gap-1"
                    >
                      {isBusy ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : leftDate ? (
                        <UserCheck className="size-3" />
                      ) : (
                        <UserMinus className="size-3" />
                      )}
                      {leftDate ? 'Reactivate' : 'Mark Left'}
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Admin quick-add companion (useful for offline friends or quick testing) */}
      {isAdmin && !isClosed && (
        <Card className="border-slate-200 bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="size-4 text-teal-600" />
              Add Friend Directly
            </CardTitle>
            <CardDescription>
              Friends can join via invite link/code, or as Admin you can add a
              friend with a specific join date right here.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleAddMember}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="companion-name">Friend&apos;s Name</Label>
                <Input
                  id="companion-name"
                  placeholder="e.g. Kabir"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />
              </div>

              <div className="sm:w-44 space-y-1.5">
                <Label htmlFor="companion-joined">Joined Date</Label>
                <Input
                  id="companion-joined"
                  type="date"
                  value={newJoinedDate}
                  onChange={(e) => setNewJoinedDate(e.target.value)}
                  required
                />
              </div>

              <Button
                type="submit"
                disabled={adding}
                className="bg-teal-600 text-white hover:bg-teal-700"
              >
                {adding && <Loader2 className="mr-2 size-4 animate-spin" />}
                Add Member
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
