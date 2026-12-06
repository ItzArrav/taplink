import type {
  ProfileRow,
  StaffPermission,
  StaffRole,
} from "@/types/database";

export const STAFF_ROLES = [
  "manager",
  "waiter",
  "chef",
  "cashier",
] as const satisfies readonly StaffRole[];

export const STAFF_PERMISSIONS = [
  "orders",
  "kitchen",
  "billing",
  "menu",
  "team",
] as const satisfies readonly StaffPermission[];

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  manager: "Manager",
  waiter: "Waiter",
  chef: "Chef",
  cashier: "Cashier",
};

export const STAFF_PERMISSION_LABELS: Record<StaffPermission, string> = {
  orders: "Orders board",
  kitchen: "Kitchen display",
  billing: "Billing & receipts",
  menu: "Menu management",
  team: "Team management",
};

export function isStaffRole(value: string): value is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(value);
}

export function normalizeStaffPermissions(value: unknown): StaffPermission[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set<string>(STAFF_PERMISSIONS);
  return value.filter(
    (entry): entry is StaffPermission =>
      typeof entry === "string" && allowed.has(entry),
  );
}

export function hasStaffPermission(
  permissions: readonly StaffPermission[],
  permission: StaffPermission,
) {
  return permissions.includes(permission);
}

export function hasProfileVenuePermission(
  profile: Pick<ProfileRow, "role" | "permissions">,
  permission: StaffPermission,
) {
  if (profile.role === "owner" || profile.role === "superadmin") return true;
  return hasStaffPermission(profile.permissions, permission);
}

export function staffLandingPath(permissions: readonly StaffPermission[]) {
  if (
    hasStaffPermission(permissions, "orders") ||
    hasStaffPermission(permissions, "billing")
  ) {
    return "/venue";
  }
  if (hasStaffPermission(permissions, "kitchen")) return "/venue/kitchen";
  if (hasStaffPermission(permissions, "menu")) return "/venue/menu";
  if (hasStaffPermission(permissions, "team")) return "/venue/team";
  return "/venue";
}

export function canStaffAccessPath(
  permissions: readonly StaffPermission[],
  path: string,
) {
  const pathname = path.split(/[?#]/, 1)[0] || "/venue";
  if (pathname === "/venue") {
    return (
      hasStaffPermission(permissions, "orders") ||
      hasStaffPermission(permissions, "billing")
    );
  }
  if (pathname === "/venue/kitchen" || pathname.startsWith("/venue/kitchen/")) {
    return hasStaffPermission(permissions, "kitchen");
  }
  if (pathname === "/venue/menu" || pathname.startsWith("/venue/menu/")) {
    return hasStaffPermission(permissions, "menu");
  }
  if (pathname === "/venue/team" || pathname.startsWith("/venue/team/")) {
    return hasStaffPermission(permissions, "team");
  }
  return false;
}
