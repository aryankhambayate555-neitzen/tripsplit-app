import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { EmailOtpType } from '@supabase/supabase-js'

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext) return '/trips'
  return rawNext.startsWith('/') && !rawNext.startsWith('//')
    ? rawNext
    : '/trips'
}

function getRedirectBase(request: Request, fallbackOrigin: string): string {
  const forwardedHost = request.headers.get('x-forwarded-host')
  const isLocal = process.env.NODE_ENV === 'development'
  if (!isLocal && forwardedHost) {
    const protocol = request.headers.get('x-forwarded-proto') || 'https'
    return `${protocol}://${forwardedHost}`
  }
  return fallbackOrigin
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const authError =
    searchParams.get('error_description') || searchParams.get('error')
  const nextPath = getSafeNextPath(searchParams.get('next'))
  const base = getRedirectBase(request, origin)

  if (authError) {
    return NextResponse.redirect(
      `${base}/login?error=${encodeURIComponent(authError)}&next=${encodeURIComponent(nextPath)}`
    )
  }

  const supabase = await createClient()
  if (!supabase) {
    return NextResponse.redirect(`${base}/login?error=Supabase+is+not+configured`)
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${base}${nextPath}`)
    }
    return NextResponse.redirect(
      `${base}/login?error=${encodeURIComponent(error.message)}&next=${encodeURIComponent(nextPath)}`
    )
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    })
    if (!error) {
      return NextResponse.redirect(`${base}${nextPath}`)
    }
    return NextResponse.redirect(
      `${base}/login?error=${encodeURIComponent(error.message)}&next=${encodeURIComponent(nextPath)}`
    )
  }

  return NextResponse.redirect(
    `${base}/login?error=${encodeURIComponent('Authentication link was missing or expired.')}&next=${encodeURIComponent(nextPath)}`
  )
}
