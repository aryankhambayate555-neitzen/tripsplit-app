import { Skeleton } from '@/components/ui/skeleton'

export default function TripLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-11 w-full rounded-lg" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  )
}
