import { Skeleton } from "@/components/ui/skeleton";

export default function ResellerLoading() {
  return (
    <div className="container-page pb-16 pt-8 sm:pt-10">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="mt-3 h-10 w-72 max-w-full" />
      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="mt-6 h-11 w-full max-w-xl rounded-xl" />
      <div className="mt-4 space-y-2.5">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-24 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
