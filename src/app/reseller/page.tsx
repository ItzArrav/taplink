import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { ResellerLanding } from "./reseller-landing";
import { ResellerPanel } from "./reseller-panel";

export const metadata: Metadata = {
  title: "Reseller program",
  description:
    "Resell TapLink NFC cards, table standees and QR menus to cafes, restaurants and local businesses. Wholesale pricing, margin per unit and a partner panel for stock cards.",
};

export const dynamic = "force-dynamic";

export default async function ResellerPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const profile = await getCurrentProfile();

  if (profile?.role === "superadmin") {
    redirect("/admin/resellers");
  }

  if (profile?.role === "reseller") {
    return <ResellerPanel profile={profile} searchParams={searchParams} />;
  }

  return <ResellerLanding />;
}
