import { Skeleton } from "@/components/ui/skeleton";

export default function AccountLoading() {
  return (
    <div className="container-page pb-16 pt-8 sm:pt-10">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="mt-3 h-10 w-72 max-w-full" />
      <div className="mt-7 grid gap-4 lg:grid-cols-2">
        {[0, 1].map((item) => (
          <Skeleton key={item} className="h-44 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
