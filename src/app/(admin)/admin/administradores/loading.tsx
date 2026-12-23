import { Skeleton } from '@/components/ui/primitives/skeleton';

const ROWS = ['first', 'second'];

export default function Loading() {
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-2 h-4 w-full max-w-md" />
      </div>
      <div className="space-y-3">
        {ROWS.map((row) => (
          <Skeleton key={row} className="h-20 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-60 rounded-xl" />
    </div>
  );
}
