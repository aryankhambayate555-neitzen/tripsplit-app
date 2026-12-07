'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertCircle, CheckCircle2, Compass, Loader2, Mail, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { createClient } from '@/lib/supabase/client'
import { getSupabaseConfig } from '@/lib/supabase/config'

type AuthMode = 'magic' | 'signin' | 'signup'

function getCallbackUrl(nextPath: string): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
}

function LoginFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = searchParams.get('next') || '/trips'
  const urlError = searchParams.get('error')
  const { isConfigured } = getSupabaseConfig()

  const [mode, setMode] = useState<AuthMode>('magic')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState<string | null>(urlError)
  const [info, setInfo] = useState<string | null>(null)

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode)
    setError(null)
    setInfo(null)
  }

  async function handleGoogleLogin() {
    setError(null)
    setInfo(null)

    if (!isConfigured) {
      setError(
        'Supabase keys are not set yet. You can still test everything in the Live Demo Trip!'
      )
      return
    }

    setGoogleLoading(true)
    try {
      const supabase = createClient()
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getCallbackUrl(nextPath),
        },
      })
      if (oauthError) throw oauthError
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not start Google sign-in.'
      )
      setGoogleLoading(false)
    }
  }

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
      const trimmedEmail = email.trim()

      if (mode === 'magic') {
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: trimmedEmail,
          options: {
            emailRedirectTo: getCallbackUrl(nextPath),
            data: name.trim() ? { display_name: name.trim() } : undefined,
          },
        })
        if (otpError) throw otpError
        setInfo(
          `Magic link sent to ${trimmedEmail}! Open your inbox and click the link to sign in.`
        )
      } else if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        })
        if (signInError) throw signInError
        router.push(nextPath)
        router.refresh()
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: getCallbackUrl(nextPath),
            data: {
              display_name: name.trim() || trimmedEmail.split('@')[0],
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

  const busy = loading || googleLoading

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
            {mode === 'signup' ? 'Create your account' : 'Sign in to TripSplit'}
          </CardTitle>
          <CardDescription>
            {mode === 'magic'
              ? 'Use Google or get a one-click magic link sent to your email.'
              : mode === 'signin'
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
            <Alert className="border-teal-200 bg-teal-50 text-teal-900">
              <CheckCircle2 className="size-4 text-teal-700" />
              <AlertDescription>{info}</AlertDescription>
            </Alert>
          )}

          <Button
            type="button"
            variant="outline"
            className="w-full gap-2"
            onClick={handleGoogleLogin}
            disabled={busy}
          >
            {googleLoading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            Continue with Google
          </Button>

          <div className="relative flex items-center py-1">
            <Separator className="flex-1" />
            <span className="px-3 text-xs uppercase text-slate-400">or with email</span>
            <Separator className="flex-1" />
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => switchMode('magic')}
              className={`rounded-md px-2 py-1.5 transition-colors ${
                mode === 'magic'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Magic Link
            </button>
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`rounded-md px-2 py-1.5 transition-colors ${
                mode === 'signin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`rounded-md px-2 py-1.5 transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {(mode === 'signup' || mode === 'magic') && (
              <div className="space-y-1.5">
                <Label htmlFor="name">
                  Your Name {mode === 'magic' ? '(optional)' : '(shown to trip friends)'}
                </Label>
                <Input
                  id="name"
                  placeholder="e.g. Aman"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required={mode === 'signup'}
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

            {mode !== 'magic' && (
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
            )}

            <Button
              type="submit"
              className="w-full gap-2 bg-teal-600 text-white hover:bg-teal-700"
              disabled={busy}
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                mode === 'magic' && <Mail className="size-4" />
              )}
              {mode === 'magic'
                ? 'Send Magic Link'
                : mode === 'signin'
                  ? 'Sign In'
                  : 'Create Account'}
            </Button>
          </form>

          <div className="flex items-center justify-end pt-1 text-sm">
            <Link
              href="/demo"
              className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
            >
              <Sparkles className="size-3.5 text-teal-600" />
              Try Demo Without Login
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
