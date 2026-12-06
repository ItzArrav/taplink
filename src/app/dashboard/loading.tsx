import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="container-page pb-16 pt-8 sm:pt-10">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="mt-3 h-11 w-80 max-w-full" />
      <Skeleton className="mt-3 h-4 w-64 max-w-full" />
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-32 rounded-3xl" />
        ))}
      </div>
      <div className="mt-8 grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <Skeleton className="h-72 rounded-3xl" />
        <Skeleton className="h-72 rounded-3xl" />
      </div>
      <div className="mt-8 space-y-2.5">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-24 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
