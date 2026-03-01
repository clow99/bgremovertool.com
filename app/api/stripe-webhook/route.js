import pool from "@/lib/db";
import stripe, { hasStripeWebhookConfig } from "@/lib/stripe";
import { getCheckoutPlan, getCheckoutPlanByPriceId } from "@/lib/checkoutPlans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!stripe || !hasStripeWebhookConfig()) {
    return new Response("Stripe is not configured", { status: 500 });
  }

  const sig = request.headers.get("stripe-signature");
  const body = await request.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const customerId = session.customer;
        let userId = session.metadata?.userId || null;
        const planKey = session.metadata?.priceKey;
        const plan = planKey ? getCheckoutPlan(planKey) : null;
        if (!userId && customerId) {
          const customer = await stripe.customers.retrieve(customerId);
          userId = customer.metadata?.userId || null;
        }
        if (!userId) break;

        if (session.mode === "subscription") {
          if (plan?.key === "concurrency-addon") {
            await pool.query(
              "UPDATE users SET concurrency_enabled = 1 WHERE id=?",
              [userId],
            );
          } else {
            const subscriptionId = session.subscription;
            const creditsRaw = plan?.credits;
            const fallbackCredits = Number(session.metadata?.credits ?? 0);
            const creditsToAdd = Number(creditsRaw ?? fallbackCredits) || 0;
            const [rows] = await pool.query(
              "SELECT id FROM subscriptions WHERE user_id=? LIMIT 1",
              [userId],
            );
            if (rows[0]) {
              await pool.query(
                "UPDATE subscriptions SET stripe_customer_id=?, stripe_subscription_id=?, status=? WHERE user_id=?",
                [customerId, subscriptionId, "active", userId],
              );
            } else {
              await pool.query(
                "INSERT INTO subscriptions (user_id, stripe_customer_id, stripe_subscription_id, status) VALUES (?, ?, ?, ?)",
                [userId, customerId, subscriptionId, "active"],
              );
            }
            if (creditsToAdd > 0) {
              await pool.query(
                "INSERT INTO credits (user_id, balance) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance = balance + VALUES(balance)",
                [userId, creditsToAdd],
              );
            }
          }
        } else if (session.mode === "payment") {
          const creditsRaw = plan?.credits;
          const fallbackCredits = Number(session.metadata?.credits ?? 0);
          const creditsToAdd = Number(creditsRaw ?? fallbackCredits) || 0;
          if (creditsToAdd > 0) {
            await pool.query(
              "INSERT INTO credits (user_id, balance) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance = balance + VALUES(balance)",
              [userId, creditsToAdd],
            );
          }
        }
        break;
      }
      case "invoice.paid": {
        const inv = event.data.object;
        const subscriptionId = inv.subscription;
        const priceId = inv.lines?.data?.[0]?.price?.id;
        const plan =
          getCheckoutPlanByPriceId(priceId) || getCheckoutPlan("pro-monthly");
        let userId = null;
        const [rows] = await pool.query(
          "SELECT id, user_id FROM subscriptions WHERE stripe_subscription_id=? LIMIT 1",
          [subscriptionId],
        );
        const sub = rows[0];
        if (sub?.user_id) {
          userId = sub.user_id;
          const periodEnd = inv.lines?.data?.[0]?.period?.end
            ? new Date(inv.lines.data[0].period.end * 1000)
            : null;
          await pool.query(
            "UPDATE subscriptions SET status=?, current_period_end=? WHERE id=?",
            ["active", periodEnd, sub.id],
          );
        }
        if (!userId && inv.customer) {
          const customer = await stripe.customers.retrieve(inv.customer);
          userId = customer.metadata?.userId || null;
        }
        if (!userId) break;
        if (plan?.key === "concurrency-addon") {
          await pool.query(
            "UPDATE users SET concurrency_enabled = 1 WHERE id=?",
            [userId],
          );
        } else {
          const creditsToAdd = plan?.credits ?? 0;
          if (creditsToAdd > 0) {
            await pool.query(
              "INSERT INTO credits (user_id, balance) VALUES (?, ?) ON DUPLICATE KEY UPDATE balance = balance + VALUES(balance)",
              [userId, creditsToAdd],
            );
          }
        }
        break;
      }
      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        const planKey = subscription.metadata?.priceKey;
        let userId = subscription.metadata?.userId || null;
        if (!userId && subscription.customer) {
          const customer = await stripe.customers.retrieve(
            subscription.customer,
          );
          userId = customer.metadata?.userId || null;
        }
        if (planKey === "concurrency-addon") {
          if (userId) {
            await pool.query(
              "UPDATE users SET concurrency_enabled = 0 WHERE id=?",
              [userId],
            );
          }
        } else {
          await pool.query(
            "UPDATE subscriptions SET status=? WHERE stripe_subscription_id=?",
            ["canceled", subscription.id],
          );
        }
        break;
      }
      default:
        break;
    }
  } catch (e) {
    return new Response(`Handler error: ${e.message}`, { status: 500 });
  }

  return new Response("ok", { status: 200 });
}
