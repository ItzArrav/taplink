import { Skeleton } from "@/components/ui/skeleton";

export default function VenueLoading() {
  return (
    <div className="container-page py-7 sm:py-9">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Skeleton className="h-10 w-72 max-w-full" />
          <Skeleton className="mt-3 h-4 w-56 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-9 w-28 rounded-full" />
          ))}
        </div>
      </div>

      <div className="mt-6 flex gap-1 overflow-hidden rounded-2xl border border-ink/10 bg-paper/60 p-1">
        {[0, 1, 2, 3, 4, 5, 6].map((item) => (
          <Skeleton
            key={item}
            className="h-9 w-[4.5rem] rounded-xl"
          />
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="rounded-[1.6rem] border border-ink/10 bg-paper/90 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-full">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="mt-3 h-3 w-32" />
              </div>
              <Skeleton className="h-8 w-20 rounded-full" />
            </div>
            <div className="mt-4 space-y-2">
              {[0, 1, 2].map((line) => (
                <Skeleton key={line} className="h-4 w-full" />
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-8 w-24 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
