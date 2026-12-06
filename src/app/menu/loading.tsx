import { Skeleton } from "@/components/ui/skeleton";

export default function MenuLoading() {
  return (
    <div className="min-h-screen bg-cream">
      <div className="mx-auto w-full max-w-3xl">
        <Skeleton className="h-52 w-full rounded-none sm:h-64" />
        <div className="px-4 pt-5 sm:px-6">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-11 rounded-2xl" />
            ))}
          </div>

          <Skeleton className="mt-6 h-11 rounded-full" />

          <div className="mt-3 flex gap-2">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-9 w-24 rounded-full" />
            ))}
          </div>

          <div className="mt-5 space-y-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="flex gap-3 rounded-[1.5rem] border border-ink/10 bg-paper/85 p-3.5 sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="mt-2 h-3 w-full" />
                  <Skeleton className="mt-2 h-3 w-24" />
                </div>
                <Skeleton className="h-28 w-28 rounded-2xl" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
