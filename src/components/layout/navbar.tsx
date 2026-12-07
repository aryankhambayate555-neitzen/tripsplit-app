'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Compass, LogOut, Sparkles, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'

interface NavbarProps {
  userEmail?: string | null
  isSupabaseConfigured?: boolean
}

export function Navbar({ userEmail, isSupabaseConfigured = true }: NavbarProps) {
  const router = useRouter()

  async function handleSignOut() {
    if (!isSupabaseConfigured) return
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold tracking-tight text-slate-900"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs">
            <Compass className="size-4" />
          </span>
          <span className="text-base font-bold">TripSplit</span>
        </Link>

        <nav className="flex items-center gap-2">
          <Link href="/demo">
            <Button variant="ghost" size="sm" className="gap-1.5 text-teal-700">
              <Sparkles className="size-3.5" />
              <span className="hidden sm:inline">Live Demo</span>
              <span className="sm:hidden">Demo</span>
            </Button>
          </Link>

          {userEmail ? (
            <>
              <Link href="/trips">
                <Button variant="outline" size="sm">
                  My Trips
                </Button>
              </Link>
              <span className="hidden items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs text-slate-600 md:inline-flex">
                <User className="size-3" />
                {userEmail}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="size-4" />
              </Button>
            </>
          ) : (
            <Link href="/login">
              <Button size="sm" className="bg-teal-600 text-white hover:bg-teal-700">
                Sign In
              </Button>
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
