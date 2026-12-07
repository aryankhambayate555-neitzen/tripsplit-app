import { createServerClient } from '@supabase/ssr'
import { io } from 'next/cache'
import { cookies } from 'next/headers'
import { getSupabaseConfig } from './config'

export async function createClient() {
  await io()
  const { url, anonKey, isConfigured } = getSupabaseConfig()
  if (!isConfigured) {
    return null
  }

  const cookieStore = await cookies()

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // Called from a Server Component where setting cookies is a no-op
        }
      },
    },
  })
}
