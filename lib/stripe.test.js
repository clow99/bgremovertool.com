import test from "node:test";
import assert from "node:assert/strict";
import { hasStripeWebhookConfig } from "./stripe.js";

test("hasStripeWebhookConfig returns false when secret key is missing", () => {
  const env = { STRIPE_WEBHOOK_SECRET: "whsec_test" };
  assert.equal(hasStripeWebhookConfig(env), false);
});

test("hasStripeWebhookConfig returns false when webhook secret is missing", () => {
  const env = { STRIPE_SECRET_KEY: "sk_test_123" };
  assert.equal(hasStripeWebhookConfig(env), false);
});

test("hasStripeWebhookConfig returns true when both values are present", () => {
  const env = {
    STRIPE_SECRET_KEY: "sk_test_123",
    STRIPE_WEBHOOK_SECRET: "whsec_test",
  };
  assert.equal(hasStripeWebhookConfig(env), true);
});
