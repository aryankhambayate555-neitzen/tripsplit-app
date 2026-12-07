'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertCircle, Compass, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { createClient } from '@/lib/supabase/client'
import { getSupabaseConfig } from '@/lib/supabase/config'

function LoginFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = searchParams.get('next') || '/trips'
  const { isConfigured } = getSupabaseConfig()

  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)

    if (!isConfigured) {
      setError(
        'Supabase keys are not set in .env.local yet. You can still test everything in the Live Demo Trip!'
      )
      return
    }

    setLoading(true)
    try {
      const supabase = createClient()
      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (signInError) throw signInError
        router.push(nextPath)
        router.refresh()
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: name.trim() || email.split('@')[0],
            },
          },
        })
        if (signUpError) throw signUpError
        if (data.session) {
          router.push(nextPath)
          router.refresh()
        } else {
          setInfo(
            'Account created! Check your inbox to confirm your email (or disable Confirm Email in Supabase Auth settings for instant sign-in).'
          )
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2 text-lg font-bold text-slate-900"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-teal-600 text-white">
          <Compass className="size-5" />
        </span>
        TripSplit
      </Link>

      <Card className="w-full max-w-md border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl">
            {mode === 'signin' ? 'Sign in to TripSplit' : 'Create your account'}
          </CardTitle>
          <CardDescription>
            {mode === 'signin'
              ? 'Access your collaborative trips and live expense splits.'
              : 'Join a friend’s trip link or create a new group itinerary.'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {!isConfigured && (
            <Alert>
              <AlertCircle className="size-4" />
              <AlertTitle>Supabase not connected yet</AlertTitle>
              <AlertDescription>
                Add your Supabase URL and Anon Key to <code>.env.local</code> to
                enable multi-user accounts, or explore the{' '}
                <Link href="/demo" className="font-semibold text-teal-700 underline">
                  Interactive Demo Trip
                </Link>{' '}
                right now.
              </AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {info && (
            <Alert>
              <AlertDescription>{info}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <Label htmlFor="name">Your Name (shown to trip friends)</Label>
                <Input
                  id="name"
                  placeholder="e.g. Aman"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="At least 6 characters"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-teal-600 text-white hover:bg-teal-700"
              disabled={loading}
            >
              {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
              {mode === 'signin' ? 'Sign In' : 'Create Account'}
            </Button>
          </form>

          <div className="flex items-center justify-between pt-2 text-sm">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin')
                setError(null)
                setInfo(null)
              }}
              className="font-medium text-teal-700 hover:underline"
            >
              {mode === 'signin'
                ? 'New here? Create an account'
                : 'Already have an account? Sign in'}
            </button>

            <Link
              href="/demo"
              className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
            >
              <Sparkles className="size-3.5 text-teal-600" />
              Try Demo
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <Loader2 className="size-6 animate-spin text-teal-600" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  )
}
