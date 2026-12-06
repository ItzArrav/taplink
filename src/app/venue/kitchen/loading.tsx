import { Skeleton } from "@/components/ui/skeleton";

export default function KitchenLoading() {
  return (
    <div className="container-page py-7 sm:py-9">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-3 h-11 w-64 max-w-full" />
          <Skeleton className="mt-3 h-4 w-52 max-w-full" />
        </div>
        <Skeleton className="h-9 w-32 rounded-full" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((lane) => (
          <div
            key={lane}
            className="rounded-[1.6rem] border border-ink/10 bg-paper/60 p-3.5"
          >
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-2 h-3 w-40" />
            <div className="mt-4 space-y-3">
              {[0, 1].map((card) => (
                <Skeleton key={card} className="h-40 rounded-2xl" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
