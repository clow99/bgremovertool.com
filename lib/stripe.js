import Stripe from "stripe";

export function hasStripeSecretKey(env = process.env) {
  return Boolean(env.STRIPE_SECRET_KEY);
}

export function hasStripeWebhookConfig(env = process.env) {
  return Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);
}

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: "2024-06-20",
    })
  : null;

export default stripe;
