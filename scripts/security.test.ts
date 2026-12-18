import assert from "node:assert/strict";
import test from "node:test";
import { menuItemSchema } from "../src/lib/dine-validation";
import { inferDietaryFromName } from "../src/lib/menu-details";
import {
  canStaffAccessPath,
  hasProfileVenuePermission,
  normalizeStaffPermissions,
  staffLandingPath,
} from "../src/lib/staff";
import type { StaffPermission } from "../src/types/database";

const permissionMatrix: Array<{
  label: string;
  permissions: StaffPermission[];
  allowed: StaffPermission[];
  landing: string;
}> = [
  {
    label: "waiter",
    permissions: ["orders", "billing"],
    allowed: ["orders", "billing"],
    landing: "/venue",
  },
  {
    label: "chef",
    permissions: ["kitchen"],
    allowed: ["kitchen"],
    landing: "/venue/kitchen",
  },
  {
    label: "cashier",
    permissions: ["billing"],
    allowed: ["billing"],
    landing: "/venue",
  },
  {
    label: "manager",
    permissions: ["orders", "kitchen", "billing", "menu", "team"],
    allowed: ["orders", "kitchen", "billing", "menu", "team"],
    landing: "/venue",
  },
];

test("staff permission matrix and landing paths stay stable", () => {
  const routePermissions: Record<string, StaffPermission[]> = {
    "/venue": ["orders", "billing"],
    "/venue/kitchen": ["kitchen"],
    "/venue/menu": ["menu"],
    "/venue/team": ["team"],
  };

  for (const entry of permissionMatrix) {
    const profile = {
      role: "staff" as const,
      permissions: entry.permissions,
    };

    for (const permission of [
      "orders",
      "kitchen",
      "billing",
      "menu",
      "team",
    ] as const) {
      assert.equal(
        hasProfileVenuePermission(profile, permission),
        entry.allowed.includes(permission),
        `${entry.label} permission mismatch for ${permission}`,
      );
    }

    for (const [path, required] of Object.entries(routePermissions)) {
      assert.equal(
        canStaffAccessPath(entry.permissions, path),
        required.some((permission) => entry.allowed.includes(permission)),
        `${entry.label} route mismatch for ${path}`,
      );
    }

    assert.equal(staffLandingPath(entry.permissions), entry.landing);
  }
});

test("owner and superadmin bypass staff permission checks", () => {
  assert.equal(
    hasProfileVenuePermission(
      { role: "owner", permissions: [] },
      "team",
    ),
    true,
  );
  assert.equal(
    hasProfileVenuePermission(
      { role: "superadmin", permissions: [] },
      "menu",
    ),
    true,
  );
});

test("unknown or malformed permissions are discarded", () => {
  assert.deepEqual(
    normalizeStaffPermissions(["orders", "root", 42, "team"]),
    ["orders", "team"],
  );
  assert.deepEqual(normalizeStaffPermissions("orders"), []);
});

test("staff cannot reach owner-only or unknown routes", () => {
  assert.equal(canStaffAccessPath(["orders"], "/dashboard"), false);
  assert.equal(canStaffAccessPath(["orders"], "/admin"), false);
  assert.equal(canStaffAccessPath(["orders"], "/venue/unknown"), false);
});

test("menu image URLs reject script and arbitrary remote hosts", () => {
  const base = {
    name: "Test item",
    price: 100,
    categoryId: null,
    available: true,
    sortOrder: 0,
  };

  assert.equal(
    menuItemSchema.safeParse({
      ...base,
      imageUrl: "javascript:alert(1)",
    }).success,
    false,
  );
  assert.equal(
    menuItemSchema.safeParse({
      ...base,
      imageUrl: "https://evil.example/image.jpg",
    }).success,
    false,
  );
  assert.equal(
    menuItemSchema.safeParse({
      ...base,
      imageUrl: "https://images.unsplash.com/photo-123",
    }).success,
    true,
  );
  assert.equal(
    menuItemSchema.safeParse({
      ...base,
      imageUrl: "/uploads/item.jpg",
    }).success,
    true,
  );

  const withDetails = menuItemSchema.safeParse({
    ...base,
    dietary: "Non-veg",
    tags: ["Bestseller", "chef's special", "bogus", "<script>"],
  });
  assert.equal(withDetails.success, true);
  if (withDetails.success) {
    assert.equal(withDetails.data.dietary, "non_veg");
    assert.deepEqual(withDetails.data.tags, ["bestseller", "chef_special"]);
  }

  const withMoreDetails = menuItemSchema.safeParse({
    ...base,
    dietary: "unknown-value",
    tags: "spicy, new",
  });
  assert.equal(withMoreDetails.success, true);
  if (withMoreDetails.success) {
    assert.equal(withMoreDetails.data.dietary, null);
    assert.deepEqual(withMoreDetails.data.tags, ["spicy", "new"]);
  }

  assert.equal(inferDietaryFromName("Paneer Tikka Masala"), "veg");
  assert.equal(inferDietaryFromName("Butter Chicken"), "non_veg");
  assert.equal(inferDietaryFromName("Egg Curry"), "egg");
  assert.equal(inferDietaryFromName("Chef Special Surprise"), null);
});
