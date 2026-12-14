"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { switchBranch } from "@/app/venue/branch-actions";
import type { BranchOption } from "@/lib/auth";

export function BranchSwitcher({
  branches,
  activeBranchId,
}: {
  branches: BranchOption[];
  activeBranchId: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (branches.length === 0) return null;
  const active = activeBranchId ?? branches[0]?.id ?? "";

  async function onChange(branchId: string) {
    if (!branchId || branchId === active || busy) return;
    setBusy(true);
    const result = await switchBranch(branchId);
    setBusy(false);
    if (result.ok) {
      router.refresh();
    }
  }

  if (branches.length === 1) {
    return (
      <span className="hidden h-10 max-w-[9rem] items-center truncate rounded-lg border border-ink/10 bg-paper px-3 text-[0.7rem] font-semibold text-ink/45 lg:inline-flex">
        {branches[0].name}
      </span>
    );
  }

  return (
    <label className="relative inline-flex min-w-0 shrink-0 items-center">
      <span className="sr-only">Switch branch</span>
      <select
        value={active}
        disabled={busy}
        onChange={(event) => void onChange(event.target.value)}
        className="h-10 w-[8.5rem] appearance-none truncate rounded-lg border border-ink/15 bg-paper py-1.5 pl-3 pr-8 text-xs font-semibold text-ink/65 outline-none transition focus:border-forest/45 disabled:opacity-60 sm:w-[9.5rem] lg:w-[10.5rem]"
      >
        {branches.map((branch) => (
          <option key={branch.id} value={branch.id}>
            {branch.name}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2.5 text-[0.68rem] text-ink/40">
        ▾
      </span>
    </label>
  );
}
