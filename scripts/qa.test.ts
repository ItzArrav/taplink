import assert from "node:assert/strict";
import test from "node:test";
import { isPlanTier, PLAN_DEFINITIONS } from "../src/lib/billing/plans";
import { isReusableGuestSession } from "../src/lib/guest-session-reuse";
import {
  renewalReminderCopy,
  renewalReminderKind,
} from "../src/lib/billing/renewal-rules";
import {
  consumeRecoveryCode,
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCodes,
  totpCode,
  verifyTotpCode,
} from "../src/lib/totp";

test("isPlanTier accepts every configured plan including restaurant", () => {
  assert.equal(isPlanTier("starter"), true);
  assert.equal(isPlanTier("restaurant"), true);
  assert.equal(isPlanTier("business"), true);
  assert.equal(isPlanTier("enterprise"), false);
  assert.equal(isPlanTier(null), false);
  assert.equal(PLAN_DEFINITIONS.restaurant.monthlyPrice, 299);
  assert.equal(PLAN_DEFINITIONS.starter.monthlyPrice, 59);
});

test("TOTP codes verify within the allowed window and reject wrong codes", () => {
  const secret = generateTotpSecret();
  const now = 1_800_000_000_000;
  const code = totpCode(secret, now);
  assert.equal(/^\d{6}$/.test(code), true);
  assert.equal(verifyTotpCode(secret, code, { now }), true);
  assert.equal(
    verifyTotpCode(secret, totpCode(secret, now - 30_000), { now }),
    true,
  );
  assert.equal(
    verifyTotpCode(secret, totpCode(secret, now - 120_000), { now }),
    false,
  );
  assert.equal(verifyTotpCode(secret, "000000", { now }), code === "000000");
});

test("TOTP secrets round-trip through encryption and recovery codes are one-time", () => {
  process.env.TOTP_ENCRYPTION_KEY = "test-only-encryption-key";
  const encrypted = encryptTotpSecret("JBSWY3DPEHPK3PXP");
  assert.notEqual(encrypted, "JBSWY3DPEHPK3PXP");
  assert.equal(decryptTotpSecret(encrypted), "JBSWY3DPEHPK3PXP");

  const codes = generateRecoveryCodes(3);
  const hashes = hashRecoveryCodes(codes);
  const first = consumeRecoveryCode(codes[0], hashes);
  assert.equal(first.ok, true);
  assert.equal(first.remaining.length, 2);
  assert.equal(consumeRecoveryCode(codes[0], first.remaining).ok, false);
  assert.equal(consumeRecoveryCode("invalid-code", hashes).ok, false);
});

test("recovery codes use the documented display format", () => {
  for (const code of generateRecoveryCodes(8)) {
    assert.match(code, /^[0-9A-F]{5}-[0-9A-F]{5}$/);
  }
});

test("renewal reminders pick one bucket per expiry window", () => {
  assert.equal(renewalReminderKind(30), "pre_30");
  assert.equal(renewalReminderKind(8), "pre_30");
  assert.equal(renewalReminderKind(7), "pre_7");
  assert.equal(renewalReminderKind(2), "pre_7");
  assert.equal(renewalReminderKind(1), "pre_1");
  assert.equal(renewalReminderKind(0), "pre_1");
  assert.equal(renewalReminderKind(-1), "overdue_1");
  assert.equal(renewalReminderKind(-4), "overdue_3");
  assert.equal(renewalReminderKind(-8), "overdue_7");
  assert.equal(renewalReminderKind(-15), null);
  assert.equal(renewalReminderKind(31), null);
  const copy = renewalReminderCopy("pre_7", 7, "https://example.test/renew/abc");
  assert.match(copy.text, /https:\/\/example\.test\/renew\/abc/);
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
