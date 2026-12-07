export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? ''
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY?.trim() ||
    ''
  const isConfigured =
    url.startsWith('http') &&
    !url.includes('your-project-id') &&
    anonKey.length > 20 &&
    !anonKey.includes('your-supabase')

  return {
    url,
    anonKey,
    isConfigured,
  }
}
