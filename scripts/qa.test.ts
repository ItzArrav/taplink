import assert from "node:assert/strict";
import test from "node:test";
import { isPlanTier, PLAN_DEFINITIONS } from "../src/lib/billing/plans";
import { isReusableGuestSession } from "../src/lib/guest-session-reuse";

test("isPlanTier accepts every configured plan including restaurant", () => {
  assert.equal(isPlanTier("starter"), true);
  assert.equal(isPlanTier("restaurant"), true);
  assert.equal(isPlanTier("business"), true);
  assert.equal(isPlanTier("enterprise"), false);
  assert.equal(isPlanTier(null), false);
  assert.equal(PLAN_DEFINITIONS.restaurant.monthlyPrice, 299);
  assert.equal(PLAN_DEFINITIONS.starter.monthlyPrice, 59);
});

test("guest session reuse only matches an open session on the same table", () => {
  assert.equal(
    isReusableGuestSession({ status: "open", tableId: "table-1" }, "table-1"),
    true,
  );
  assert.equal(
    isReusableGuestSession({ status: "open", tableId: "table-1" }, "table-2"),
    false,
  );
  assert.equal(
    isReusableGuestSession({ status: "closed", tableId: "table-1" }, "table-1"),
    false,
  );
  assert.equal(isReusableGuestSession(null, "table-1"), false);
});
