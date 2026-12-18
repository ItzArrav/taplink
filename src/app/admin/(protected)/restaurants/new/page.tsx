import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminProfile } from "@/lib/auth";
import { isMenuScanConfigured } from "@/lib/menu-scan";
import { NewRestaurantWizard } from "./new-restaurant-wizard";

export const metadata: Metadata = {
  title: "Add restaurant",
  robots: { index: false, follow: false },
};

export default async function NewRestaurantPage() {
  await requireAdminProfile();

  return (
    <div className="max-w-4xl py-2">
      <Link
        href="/admin/restaurants"
        className="inline-flex min-h-9 items-center text-xs font-medium text-ink/50 transition hover:text-ink"
      >
        ← Back to Menu Card
      </Link>
      <p className="mt-3 font-mono text-xs text-ink/40">Menu Card · New restaurant setup</p>
      <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl">
        Add a restaurant
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/50">
        Register the restaurant, add its menu and pick its category. We create
        the owner account, table QR codes and a ready-to-use restaurant panel in
        one step.
      </p>
      <div className="mt-6">
        <NewRestaurantWizard aiScanEnabled={isMenuScanConfigured()} />
      </div>
    </div>
  );
}
