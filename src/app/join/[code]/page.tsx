import { Suspense } from 'react'
import { Navbar } from '@/components/layout/navbar'
import { JoinTripCard, type TripPreview } from '@/components/trip/join-trip-card'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseConfig } from '@/lib/supabase/config'
import { Skeleton } from '@/components/ui/skeleton'

async function JoinByCodeContent({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = await params
  const cleanCode = decodeURIComponent(code).trim().toUpperCase()
  const { isConfigured } = getSupabaseConfig()
  const supabase = await createClient()

  if (!isConfigured || !supabase) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar isSupabaseConfigured={false} />
        <div className="px-4 py-12">
          <JoinTripCard
            code={cleanCode}
            preview={null}
            isAuthenticated={false}
            defaultName=""
          />
        </div>
      </div>
    )
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: previewRows } = await supabase.rpc('get_trip_preview_by_code', {
    p_join_code: cleanCode,
  })

  const preview: TripPreview | null =
    Array.isArray(previewRows) && previewRows.length > 0
      ? (previewRows[0] as TripPreview)
      : null

  const defaultName =
    (user?.user_metadata?.display_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    ''

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar userEmail={user?.email} isSupabaseConfigured />
      <div className="px-4 py-10">
        <JoinTripCard
          code={cleanCode}
          preview={preview}
          isAuthenticated={Boolean(user)}
          defaultName={defaultName}
        />
      </div>
    </div>
  )
}

export default function JoinByCodePage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50">
          <Navbar />
          <div className="mx-auto max-w-md px-4 py-12">
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <JoinByCodeContent params={params} />
    </Suspense>
  )
}
