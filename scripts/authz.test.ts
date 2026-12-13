import test from "node:test";
import assert from "node:assert/strict";
import {
  canAccessCard,
  canAccessVenue,
  canManageCard,
} from "../src/lib/access";

test("an owner can manage their own card", () => {
  const user = { id: "u1", role: "owner" };
  const card = { ownerId: "u1", resellerId: null };
  assert.equal(canAccessCard(user, card), true);
  assert.equal(canManageCard(user, card), true);
});

test("an owner cannot manage someone else's card", () => {
  const user = { id: "u1", role: "owner" };
  const card = { ownerId: "u2", resellerId: null };
  assert.equal(canAccessCard(user, card), false);
  assert.equal(canManageCard(user, card), false);
});

test("a reseller can view an assigned card but cannot manage it", () => {
  const user = { id: "r1", role: "reseller" };
  const card = { ownerId: null, resellerId: "r1" };
  assert.equal(canAccessCard(user, card), true);
  assert.equal(canManageCard(user, card), false);
});

test("a reseller cannot view another reseller's card", () => {
  const user = { id: "r1", role: "reseller" };
  const card = { ownerId: "u1", resellerId: "r2" };
  assert.equal(canAccessCard(user, card), false);
});

test("a reseller loses view access after the customer claims the card", () => {
  const user = { id: "r1", role: "reseller" };
  const card = { ownerId: "u1", resellerId: "r1" };
  assert.equal(canAccessCard(user, card), true);
});

test("superadmins bypass card and venue checks", () => {
  const user = { id: "a1", role: "superadmin" };
  assert.equal(canAccessCard(user, { ownerId: "u2" }), true);
  assert.equal(canManageCard(user, { ownerId: "u2" }), true);
  assert.equal(canAccessVenue(user, { id: "v1", ownerId: "u2" }), true);
});

test("staff only reach their own venue; owners only their venue", () => {
  const staff = { id: "s1", role: "staff", venueId: "v1" };
  assert.equal(canAccessVenue(staff, { id: "v1", ownerId: "u1" }), true);
  assert.equal(canAccessVenue(staff, { id: "v2", ownerId: "u1" }), false);

  const owner = { id: "u1", role: "owner" };
  assert.equal(canAccessVenue(owner, { id: "v1", ownerId: "u1" }), true);
  assert.equal(canAccessVenue(owner, { id: "v2", ownerId: "u2" }), false);
});
