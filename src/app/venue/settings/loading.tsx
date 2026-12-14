import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <div className="container-page py-7 sm:py-9">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="mt-3 h-11 w-72 max-w-full" />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-36 rounded-lg" />
        <Skeleton className="h-36 rounded-lg" />
      </div>
      <Skeleton className="mt-4 h-56 rounded-lg" />
      <Skeleton className="mt-4 h-80 rounded-lg" />
    </div>
  );
}
