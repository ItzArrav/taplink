import assert from "node:assert/strict";
import test from "node:test";
import { createDemoConfig } from "../src/lib/demo/presets";
import { resolveDemoDestination } from "../src/lib/demo/rules";
import { demoConfigSchema } from "../src/lib/demo/schema";
import {
  demoConfigFromQuery,
  serializeDemoConfigToQuery,
} from "../src/lib/demo/state";

test("café time windows resolve breakfast, all-day and after-hours fallback", () => {
  const config = createDemoConfig("cafe");

  assert.equal(
    resolveDemoDestination(config, new Date(), 9 * 60).url,
    "https://brewandbite.example.com/breakfast",
  );
  assert.equal(
    resolveDemoDestination(config, new Date(), 14 * 60).url,
    "https://brewandbite.example.com/menu",
  );
  assert.equal(
    resolveDemoDestination(config, new Date(), 23 * 60 + 30).url,
    config.fallbackUrl,
  );
});

test("review mode overrides time and campaign routing", () => {
  const config = createDemoConfig("cafe");
  config.review.enabled = true;

  assert.equal(
    resolveDemoDestination(config, new Date(), 9 * 60).reason,
    "review",
  );
  assert.equal(
    resolveDemoDestination(config, new Date(), 9 * 60).url,
    config.review.url,
  );
});

test("retail campaign falls back to the catalogue when it is not live", () => {
  const config = createDemoConfig("retail");

  assert.equal(
    resolveDemoDestination(config, new Date()).url,
    "https://urbanthread.example.com/weekend-sale",
  );

  config.campaign.live = false;
  const fallback = resolveDemoDestination(config, new Date());
  assert.equal(fallback.url, "https://urbanthread.example.com/catalog");
  assert.equal(fallback.reason, "campaign_fallback");
});

test("demo query hand-off round-trips preset, target, rule and review", () => {
  const config = createDemoConfig("clinic");
  config.targetUrl = "https://instagram.com/auraclinic";
  config.ruleMode = "static";
  config.review.enabled = true;

  const params = serializeDemoConfigToQuery(config);
  const restored = demoConfigFromQuery(params);

  assert.ok(restored);
  assert.equal(restored.preset, "clinic");
  assert.equal(restored.targetUrl, "https://instagram.com/auraclinic");
  assert.equal(restored.ruleMode, "static");
  assert.equal(restored.review.enabled, true);
});

test("demo schema rejects unsafe destination schemes", () => {
  const config = createDemoConfig("retail");
  config.targetUrl = "javascript:alert(1)";

  assert.equal(demoConfigSchema.safeParse(config).success, false);
});
