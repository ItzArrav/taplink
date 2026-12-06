"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  buttonClass,
  inputClass,
  labelClass,
  selectClass,
} from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import {
  STAFF_PERMISSION_LABELS,
  STAFF_PERMISSIONS,
  STAFF_ROLE_LABELS,
} from "@/lib/staff";
import type { StaffPermission, StaffRole } from "@/types/database";
import {
  deleteStaffMember,
  saveStaffMember,
  setStaffActive,
} from "./actions";

export type ManagedStaff = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: StaffRole;
  permissions: StaffPermission[];
  active: boolean;
};

const ROLE_LABELS = STAFF_ROLE_LABELS;

const ROLE_CLASSES: Record<StaffRole, string> = {
  manager: "bg-forest text-cream",
  waiter: "bg-coral/[0.09] text-coral-deep",
  chef: "bg-[#fff4d6] text-[#8a6100]",
  cashier: "bg-ink/[0.06] text-ink/55",
};

const PERMISSION_OPTIONS = STAFF_PERMISSIONS.map((value) => ({
  value,
  label: STAFF_PERMISSION_LABELS[value],
}));

const PERMISSION_LABELS = STAFF_PERMISSION_LABELS;

type Toast = { message: string; tone: "success" | "error" };

export function TeamManager({
  venueName,
  members,
}: {
  venueName: string;
  members: ManagedStaff[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<ManagedStaff | "new" | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const activeCount = members.filter((member) => member.active).length;
  const roleCounts = useMemo(() => {
    const counts: Record<StaffRole, number> = {
      manager: 0,
      waiter: 0,
      chef: 0,
      cashier: 0,
    };
    for (const member of members) {
      counts[member.role] += 1;
    }
    return counts;
  }, [members]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function showToast(message: string, tone: Toast["tone"] = "success") {
    setToast({ message, tone });
  }

  async function toggleActive(member: ManagedStaff) {
    setBusyKey(`active:${member.id}`);
    const result = await setStaffActive(member.id, !member.active);
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    showToast(member.active ? "Staff member deactivated." : "Staff member activated.");
    router.refresh();
  }

  async function remove(member: ManagedStaff) {
    if (!window.confirm(`Remove ${member.name} from the team?`)) return;

    setBusyKey(`delete:${member.id}`);
    const result = await deleteStaffMember(member.id);
    setBusyKey(null);
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }
    showToast("Staff member removed.");
    router.refresh();
  }

  return (
    <main className="container-page animate-rise py-7 sm:py-9">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link
            href="/venue"
            className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-coral transition hover:text-coral-deep"
          >
            ← Back to orders
          </Link>
          <h1 className="mt-2 font-display text-4xl leading-none text-ink sm:text-5xl">
            Team & permissions.
          </h1>
          <p className="mt-2 text-sm text-ink/45">
            {venueName} · {activeCount} active of {members.length} people
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDraft("new")}
          className={buttonClass("lime", "sm")}
        >
          + Add staff member
        </button>
      </div>

      <div className="mt-6 grid gap-2 sm:grid-cols-4">
        {(Object.keys(ROLE_LABELS) as StaffRole[]).map((role) => (
          <div
            key={role}
            className="rounded-2xl border border-ink/10 bg-paper/70 px-4 py-3"
          >
            <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-ink/35">
              {ROLE_LABELS[role]}
            </p>
            <p className="mt-1 font-display text-2xl text-ink">
              {roleCounts[role]}
            </p>
          </div>
        ))}
      </div>

      <section className="mt-4 rounded-[1.6rem] border border-ink/10 bg-paper/70 p-4">
        <div className="grid gap-2">
          {members.length === 0 && (
            <p className="rounded-2xl border border-dashed border-ink/15 px-4 py-10 text-center text-xs text-ink/35">
              No staff yet. Add your first team member above.
            </p>
          )}

          {members.map((member) => {
            const activeKey = `active:${member.id}`;
            const deleteKey = `delete:${member.id}`;
            return (
              <div
                key={member.id}
                className={cn(
                  "flex flex-col gap-3 rounded-2xl border bg-paper/90 p-3.5 sm:flex-row sm:items-center sm:justify-between",
                  member.active ? "border-ink/10" : "border-ink/10 opacity-60",
                )}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-ink">{member.name}</p>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.08em]",
                        ROLE_CLASSES[member.role],
                      )}
                    >
                      {ROLE_LABELS[member.role]}
                    </span>
                    {!member.active && (
                      <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.08em] text-ink/40">
                        Inactive
                      </span>
                    )}
                  </div>
                  {(member.email || member.phone) && (
                    <p className="mt-0.5 text-[0.65rem] text-ink/40">
                      {[member.email, member.phone].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {member.permissions.length === 0 && (
                      <span className="text-[0.6rem] text-ink/30">
                        No permissions set
                      </span>
                    )}
                    {member.permissions.map((permission) => (
                      <span
                        key={permission}
                        className="rounded-full border border-ink/10 bg-white/55 px-2 py-0.5 text-[0.55rem] font-semibold text-ink/45"
                      >
                        {PERMISSION_LABELS[permission]}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void toggleActive(member)}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    {busyKey === activeKey
                      ? "…"
                      : member.active
                        ? "Deactivate"
                        : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft(member)}
                    className={buttonClass("secondary", "sm", "px-3")}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void remove(member)}
                    className={buttonClass("danger", "sm", "px-3")}
                  >
                    {busyKey === deleteKey ? "…" : "Remove"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {toast && (
        <div
          className={cn(
            "fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-lg",
            toast.tone === "success"
              ? "border-forest/20 bg-forest text-cream"
              : "border-coral/30 bg-coral text-white",
          )}
          role="status"
        >
          {toast.message}
        </div>
      )}

      {draft && (
        <StaffModal
          member={draft === "new" ? null : draft}
          onClose={() => setDraft(null)}
          onSaved={() => {
            setDraft(null);
            showToast("Team member saved.");
            router.refresh();
          }}
        />
      )}
    </main>
  );
}

function StaffModal({
  member,
  onClose,
  onSaved,
}: {
  member: ManagedStaff | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [phone, setPhone] = useState(member?.phone ?? "");
  const [role, setRole] = useState<StaffRole>(member?.role ?? "waiter");
  const [permissions, setPermissions] = useState<StaffPermission[]>(
    member?.permissions ?? [],
  );
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [active, setActive] = useState(member?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function togglePermission(permission: StaffPermission) {
    setPermissions((previous) =>
      previous.includes(permission)
        ? previous.filter((entry) => entry !== permission)
        : [...previous, permission],
    );
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await saveStaffMember({
      id: member?.id,
      name,
      email,
      phone,
      role,
      permissions,
      password,
      pin,
      active,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/55 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-y-auto overscroll-contain rounded-[2rem] border border-ink/10 bg-cream p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-coral">
              Staff
            </p>
            <h2 className="mt-1 font-display text-2xl text-ink">
              {member ? "Edit staff member" : "New staff member"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full border border-ink/10 bg-paper text-lg text-ink/50"
            aria-label="Close staff member"
          >
            ×
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="staff-name" className={labelClass}>
              Name
            </label>
            <input
              id="staff-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
              maxLength={80}
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="staff-email" className={labelClass}>
              Email <span className="font-normal normal-case">(optional)</span>
            </label>
            <input
              id="staff-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
              maxLength={160}
              placeholder="name@venue.com"
            />
          </div>

          <div>
            <label htmlFor="staff-phone" className={labelClass}>
              Phone <span className="font-normal normal-case">(optional)</span>
            </label>
            <input
              id="staff-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className={inputClass}
              maxLength={25}
              placeholder="Mobile number"
            />
          </div>

          <div>
            <label htmlFor="staff-role" className={labelClass}>
              Role
            </label>
            <select
              id="staff-role"
              value={role}
              onChange={(event) => setRole(event.target.value as StaffRole)}
              className={selectClass}
            >
              {(Object.keys(ROLE_LABELS) as StaffRole[]).map((entry) => (
                <option key={entry} value={entry}>
                  {ROLE_LABELS[entry]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="staff-password" className={labelClass}>
              Password{" "}
              <span className="font-normal normal-case">
                {member ? "(leave blank to keep)" : "(or PIN)"}
              </span>
            </label>
            <input
              id="staff-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputClass}
              maxLength={128}
              autoComplete="new-password"
              placeholder={member ? "Unchanged" : "Minimum 8 characters"}
            />
          </div>

          <div>
            <label htmlFor="staff-pin" className={labelClass}>
              PIN{" "}
              <span className="font-normal normal-case">
                {member ? "(leave blank to keep)" : "(4–8 digits)"}
              </span>
            </label>
            <input
              id="staff-pin"
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              className={inputClass}
              maxLength={8}
              autoComplete="off"
              placeholder={member ? "Unchanged" : "e.g. 4821"}
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-2xl border border-ink/10 bg-paper/70 px-4 py-3 text-sm font-semibold text-ink/60 sm:col-span-2">
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
              className="h-4 w-4 accent-[#1f4d36]"
            />
            Active — can sign in at /staff/login
          </label>

          <p className="rounded-2xl border border-ink/10 bg-white/40 px-4 py-3 text-xs leading-relaxed text-ink/40 sm:col-span-2">
            {member
              ? "Leave both fields blank to keep the current password and PIN."
              : "Set a password or a 4–8 digit PIN. The staff member can sign in with their email/mobile and either credential."}
          </p>

          <div className="sm:col-span-2">
            <p className={labelClass}>Permissions</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {PERMISSION_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                    permissions.includes(option.value)
                      ? "border-forest/30 bg-forest/[0.06] text-forest"
                      : "border-ink/10 bg-paper/70 text-ink/55",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={permissions.includes(option.value)}
                    onChange={() => togglePermission(option.value)}
                    className="h-4 w-4 accent-[#1f4d36]"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-2xl border border-coral/25 bg-coral/[0.07] px-4 py-3 text-sm font-semibold text-coral-deep">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={
            saving ||
            !name.trim() ||
            (!member && !password.trim() && !pin.trim())
          }
          onClick={() => void save()}
          className={buttonClass("primary", "lg", "mt-5 w-full")}
        >
          {saving ? "Saving…" : "Save staff member"}
        </button>
      </div>
    </div>
  );
}
